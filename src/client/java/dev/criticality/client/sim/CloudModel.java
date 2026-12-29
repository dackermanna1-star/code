package dev.criticality.client.sim;

import dev.criticality.detonation.ShockFront;
import dev.criticality.profile.CloudLook;
import dev.criticality.profile.DetonationProfile;
import dev.criticality.profile.DetonationProfile.ResolvedScale;
import dev.criticality.profile.FireLook;

/**
 * Evolves a detonation through its stages: double flash, fireball growth, lift-off, vortex ring formation, rise and
 * spread, and finally erosion by wind shear.
 *
 * <p>The model is a closed-form function of time rather than a stepped simulation. That makes it independent of frame
 * rate, lets players who join late see the correct stage immediately, and costs a few hundred floating point operations
 * per frame no matter how large the cloud is. All turbulence is added on the GPU.
 */
public final class CloudModel {
	/** Seconds after the detonation at which the second, longer light pulse peaks for a 1 second fireball. */
	private static final float SECOND_PULSE = 0.42F;

	private CloudModel() {
	}

	/** Conditions at the burst point which shape the cloud but are not part of the device. */
	public static final class Environment {
		/** Height of the burst above local ground, in blocks. */
		public float burstHeight;
		/** Prevailing wind in blocks per second at cap height. */
		public float windX, windZ;
		/** 0..1, how much loose soil the ground offers. */
		public float dustiness = 1.0F;
		/** Colour of the ground at ground zero. */
		public float groundR = 0.5F, groundG = 0.42F, groundB = 0.33F;
		/** 1 over open water: the skirt and stem turn into white spray. */
		public float water;
		/** 0..1 humidity: rain and oceans make condensation effects stronger. */
		public float humidity = 0.5F;
		/** Per detonation random value in 0..1. */
		public float seed;
		public boolean mushroomCloud = true;
	}

	public static void evaluate(DetonationProfile profile, ResolvedScale size, ShockFront shock, Environment env, float age, CloudState out) {
		CloudLook look = profile.cloud();
		FireLook fire = profile.fire();
		float t = Math.max(age, 0.0F);
		out.age = t;
		out.seed = env.seed;

		float fireballR = size.fireballRadius();
		float tf = size.fireballSeconds();

		// --- Fireball: fast self-similar growth, then a slow swell while it cools and starts to lift. ---
		float growth = (float) Math.pow(Math.min(t / tf, 1.0F), 0.42);
		float swell = 1.0F + 0.12F * smooth(tf, tf * 6.0F, t);
		float ball = Math.max(fireballR * growth * swell, 0.05F);

		// --- Buoyant rise. The ball hangs for a moment, accelerates, then decelerates towards its ceiling. ---
		float liftOff = tf * 0.9F;
		float tau = size.riseSeconds();
		float x = Math.max(t - liftOff, 0.0F) / tau;
		float s = 1.0F - (float) Math.exp(-Math.pow(x, 1.25));
		float riseRate = x <= 0.0F ? 0.0F : (float) (1.25 * Math.pow(x, 0.25) * Math.exp(-Math.pow(x, 1.25))) / tau;

		float topRadius = size.capRadius();
		float ceiling = Math.max(size.cloudHeight() - topRadius * 0.40F * look.flattening(), size.cloudHeight() * 0.55F);
		float start = Math.max(env.burstHeight, ball * 0.35F);
		float target = env.mushroomCloud ? ceiling : start + fireballR * 1.6F;
		float capY = lerp(start, Math.max(target, start), s);
		float climb = (target - start) * riseRate;

		// --- Sphere to vortex ring. The major radius opens while total width keeps growing by entrainment. ---
		float finalWidth = env.mushroomCloud ? topRadius : fireballR * 1.5F;
		// A stabilised cloud keeps creeping outwards at its ceiling.
		float spread = 1.0F + 0.16F * smooth(tau * 1.5F, size.totalSeconds(), t);
		float width = lerp(ball, Math.max(finalWidth, ball), (float) Math.pow(s, 0.85)) * spread;
		float ringness = smooth(0.04F, 0.55F, s);
		float ratio = look.ringRatio() * ringness;
		out.ringRadius = width * ratio;
		out.tubeRadius = Math.max(width - out.ringRadius, 0.05F);
		float settle = smooth(0.45F, 1.0F, s);
		out.squash = lerp(1.0F, look.flattening(), settle);
		out.domeRise = out.tubeRadius * lerp(1.0F, look.domeRise(), ringness) * lerp(1.0F, look.flattening() * 1.05F, settle);

		out.billow = out.tubeRadius * lerp(0.04F, look.billow(), smooth(0.6F, 9.0F, t / tf)) * lerp(1.0F, 1.12F, ringness);

		// Wind shear carries the top away; the drift grows with height and time.
		float drift = Math.max(t - tau * 0.4F, 0.0F) * s;
		out.capX = env.windX * drift;
		out.capY = capY;
		out.capZ = env.windZ * drift;

		// --- Gas motion. ---
		// Billow size follows the height of the cloud, which pins the noise to the rising gas (it is self-similar about
		// ground zero) and reproduces the inverse cascade: fine turbulence early, huge rolls later.
		float finalWave = Math.max(topRadius * (1.0F - look.ringRatio()) * 2.9F * look.billowScale(), 6.0F);
		float anchor = fireballR * 1.5F;
		out.noiseWavelength = finalWave * (capY + anchor) / (Math.max(target, start) + anchor);
		// Billows deeper than wide would tear the surface into flakes. The noise has four cells per wavelength.
		out.billow = Math.min(out.billow, out.noiseWavelength * 0.25F * 0.7F);
		out.flowPeriod = 3.5F + tau * 0.16F;
		// More displacement than this would visibly smear the billows into rings.
		float maxShear = out.noiseWavelength * 0.62F / out.flowPeriod;
		float rollRate = (climb * 1.15F + out.tubeRadius * 0.045F * (1.0F - 0.75F * smooth(tau * 2.0F, size.lingerSeconds(), t))) * look.roll();
		out.roll = Math.min(rollRate, maxShear);
		out.updraught = Math.min(climb * 0.9F + topRadius * 0.02F * (1.0F - 0.8F * smooth(tau * 2.5F, size.lingerSeconds(), t)), maxShear);

		// --- Stem. High air bursts only grow one once ground dust is sucked up, surface bursts are born with it. ---
		float contact = smooth(fireballR * 2.6F, fireballR * 0.6F, env.burstHeight);
		float stemOn = env.mushroomCloud ? smooth(lerp(0.10F, 0.01F, contact), lerp(0.34F, 0.10F, contact), s) : 0.0F;
		float dissolve = smooth(size.lingerSeconds(), size.totalSeconds(), t);
		out.stemRadius = width * look.stemRatio() * lerp(0.75F, 1.0F, stemOn) * (1.0F + 0.2F * dissolve);
		out.stemFlare = out.stemRadius * lerp(0.9F, 2.2F, stemOn);
		out.stemCollar = out.stemRadius * 1.5F;
		out.stemDensity = look.stemDensity() * stemOn * (1.0F - 0.55F * smooth(size.lingerSeconds() * 0.75F, size.totalSeconds() * 0.9F, t));

		// --- Dust skirt thrown out by the reflected wave and then dragged back inwards by the updraught. ---
		float ts = tau * 0.55F;
		float skirtTime = Math.max(t - tf * 0.35F, 0.0F);
		float skirtReach = Math.max(fireballR * 3.0F, topRadius * 0.85F) * (0.8F + 0.2F * look.skirt());
		out.skirtRadius = Math.max(skirtReach * (1.0F - (float) Math.exp(-skirtTime / ts)), 0.5F);
		out.skirtHeight = Math.max(fireballR * 0.80F * (float) Math.pow(1.0F - Math.exp(-skirtTime / (ts * 0.6F)), 0.7), 0.5F);
		float soil = Math.min(env.dustiness * (0.45F + 0.55F * contact) + env.water * 0.6F, 1.0F);
		out.skirtDensity = Math.min(look.skirt(), 2.0F) * 0.95F * soil * smooth(0.0F, tf * 0.6F, skirtTime)
				* (1.0F - smooth(size.lingerSeconds() * 0.35F, size.lingerSeconds() * 1.05F, t));
		if (out.skirtDensity < 0.01F) {
			out.skirtDensity = 0.0F;
		}

		// --- Blast front along the ground. ---
		out.frontRadius = shock.radius(t);
		float frontLife = out.frontRadius / (size.blastRadius() * 1.35F);
		float frontFade = 1.0F - smooth(0.35F, 1.0F, frontLife);
		out.frontThickness = Math.max(fireballR * 0.22F + out.frontRadius * 0.07F, 1.0F);
		out.frontHeight = Math.max(fireballR * 0.16F * (0.4F + frontFade) + 1.0F, 1.0F);
		out.frontDust = frontFade * soil * 0.55F * smooth(0.0F, 0.12F, t);
		if (out.frontDust < 0.01F) {
			out.frontDust = 0.0F;
		}
		out.frontRefraction = (float) Math.exp(-out.frontRadius / (size.blastRadius() * 1.6F)) * smooth(0.02F, 0.15F, t) * profile.blast().distortion();

		// --- Condensation in the rarefaction behind the front, only visible for a moment. ---
		float wilson = look.condensation() * (0.35F + 0.9F * env.humidity);
		float wilsonAge = t / (tf * 3.2F);
		out.wilsonRadius = Math.max(Math.min(out.frontRadius * 0.86F, size.blastRadius() * 1.15F), 1.0F);
		out.wilsonThickness = Math.max(out.wilsonRadius * 0.09F, 1.0F);
		out.wilsonDensity = wilson * bump(wilsonAge, 0.12F, 0.38F, 0.95F) * 0.55F;
		out.pileusDensity = look.pileus() * bump(s, 0.18F, 0.45F, 0.97F) * 1.4F;
		out.ringsDensity = look.rings() * bump(s, 0.30F, 0.6F, 0.995F) * (0.5F + 0.7F * env.humidity);
		out.ringsHeight = capY * 0.66F;
		out.ringsRadius = width * lerp(0.2F, 0.52F, s);
		out.ringsThickness = Math.max(out.tubeRadius * 0.11F, 0.5F);

		// --- Heat. ---
		float cool = tf * 2.7F * fire.cooling();
		out.temperature = fire.temperature() / (1.0F + t / cool) * (1.0F - smooth(tau * 1.6F * fire.cooling(), tau * 3.4F * fire.cooling(), t));
		int tint = fire.tint();
		out.fireR = channel(tint, 16);
		out.fireG = channel(tint, 8);
		out.fireB = channel(tint, 0);

		// --- Light. The first pulse is shorter than a frame, the shock front then hides the fireball, then it shines. ---
		float p = t / tf;
		float first = (float) Math.exp(-p * p * 260.0F);
		float second = p <= 0.0F ? 0.0F : (float) Math.exp(-Math.pow(Math.log(Math.max(p, 1.0e-4F) / SECOND_PULSE), 2.0) * 1.1);
		float plateau = (float) Math.exp(-t / (tf * 1.6F * fire.cooling())) * (1.0F - fire.pulseDip() * (float) Math.exp(-Math.pow((p - 0.11F) / 0.07F, 2.0)));
		out.flash = fire.flash() * (first + second * 0.9F + 0.25F * plateau * smooth(0.0F, 0.05F, p));

		float shine = out.flash * 22.0F + incandescentPower(out.temperature) * 2.4F;
		glowColour(out, Math.max(out.temperature, 0.2F), shine);
		out.glowRadius = Math.max(ball * 1.4F, out.tubeRadius);
		out.glowX = out.capX;
		out.glowY = capY;
		out.glowZ = out.capZ;

		// --- Material. ---
		int smoke = look.smoke();
		// Nitrogen oxides give the young cloud its rusty tone, which washes out as it cools.
		float rust = (1.0F - smooth(tau * 0.5F, tau * 3.0F, t)) * 0.6F;
		out.smokeR = channel(smoke, 16) * lerp(1.0F, 0.98F, rust);
		out.smokeG = channel(smoke, 8) * lerp(1.0F, 0.80F, rust);
		out.smokeB = channel(smoke, 0) * lerp(1.0F, 0.62F, rust);
		int dust = look.dust();
		out.dustR = lerp(lerp(channel(dust, 16), env.groundR, 0.45F), 0.86F, env.water);
		out.dustG = lerp(lerp(channel(dust, 8), env.groundG, 0.45F), 0.89F, env.water);
		out.dustB = lerp(lerp(channel(dust, 0), env.groundB, 0.45F), 0.92F, env.water);

		out.erosion = dissolve;
		float opacityFade = 1.0F - smooth(0.55F, 1.0F, dissolve);
		out.extinction = 7.5F / Math.max(out.tubeRadius, 1.0F) * lerp(1.0F, 0.22F, dissolve);
		out.opacity = opacityFade;
		if (!env.mushroomCloud) {
			// Without the cloud only the flash, fireball and dust remain, then the smoke clears quickly.
			out.opacity *= 1.0F - smooth(tau * 0.8F, tau * 1.6F, t);
		}

		// --- Ground. ---
		out.scorchRadius = size.blastRadius() * 0.55F;
		out.craterRadius = size.craterRadius() * smooth(fireballR * 1.8F, 0.0F, env.burstHeight);
		out.groundHeat = (float) Math.exp(-t / (size.lingerSeconds() * 0.32F)) * smooth(0.0F, tf, t) * smooth(fireballR * 2.6F, fireballR * 0.5F, env.burstHeight);

		// --- Bounds. ---
		float capReach = width * 1.12F + out.billow + (float) Math.hypot(out.capX, out.capZ);
		float r = capReach;
		if (out.skirtDensity > 0.0F) {
			r = Math.max(r, out.skirtRadius * 1.1F + out.skirtHeight * 1.5F);
		}
		if (out.frontDust > 0.0F) {
			r = Math.max(r, out.frontRadius + out.frontThickness * 1.5F);
		}
		if (out.wilsonDensity > 0.0F) {
			r = Math.max(r, out.wilsonRadius * 1.1F);
		}
		out.boundRadius = r;
		out.boundTop = capY + Math.max(out.domeRise * 1.45F, out.tubeRadius * out.squash) + out.billow * 1.3F;
		if (out.wilsonDensity > 0.0F) {
			out.boundTop = Math.max(out.boundTop, out.wilsonRadius * 1.1F + capY * 0.5F);
		}
		out.boundBottom = -Math.max(6.0F, fireballR * 0.25F);
	}

	/** Radiant power of the fireball relative to orange flame, matching the shader's incandescence curve. */
	private static float incandescentPower(float t) {
		return t < 0.15F ? 0.0F : Math.min((float) Math.exp(2.2 - 2.9 / t), 9.0F);
	}

	private static void glowColour(CloudState out, float t, float power) {
		float r = (float) Math.exp(-3.0 / t);
		float g = (float) Math.exp(-4.05 / t);
		float b = (float) Math.exp(-5.9 / t);
		float peak = Math.max(r, 1.0e-6F);
		out.glowR = power * out.fireR;
		out.glowG = power * g / peak * out.fireG;
		out.glowB = power * b / peak * out.fireB;
	}

	/** Rises from {@code a} to {@code b}, then falls to zero at {@code c}. */
	private static float bump(float x, float a, float b, float c) {
		return smooth(a, b, x) * (1.0F - smooth(b, c, x));
	}

	private static float channel(int rgb, int shift) {
		return (rgb >> shift & 0xFF) / 255.0F;
	}

	static float lerp(float a, float b, float t) {
		return a + (b - a) * t;
	}

	/** Smoothstep which also accepts reversed edges. */
	static float smooth(float a, float b, float x) {
		float k = Math.clamp((x - a) / (b - a), 0.0F, 1.0F);
		return k * k * (3.0F - 2.0F * k);
	}
}
