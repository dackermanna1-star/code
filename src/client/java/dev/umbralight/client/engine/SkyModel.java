package dev.umbralight.client.engine;

import net.minecraft.util.ARGB;
import net.minecraft.util.Mth;
import org.joml.Vector3f;

import dev.umbralight.client.config.UmbraConfig;

/**
 * Turns the time of day, moon phase, weather and dimension into linear light energies, and simulates how the eye adapts
 * to them.
 *
 * <p>Energies are relative: 1.0 lights a white surface to roughly mid brightness at neutral exposure. The real gap
 * between sunlight and moonlight is about 400000 to 1, which no display can show, so it is compressed to about 600 to 1.
 */
public final class SkyModel {
	/** Direction towards whichever of the sun and moon currently casts light. */
	public final Vector3f keyDirection = new Vector3f(0.0F, 1.0F, 0.0F);
	public final Vector3f keyColor = new Vector3f();
	public final Vector3f skyAmbient = new Vector3f();
	public final Vector3f baseAmbient = new Vector3f();
	public float exposure = 1.0F;
	public float nightVision;
	public float darkness;
	/** Multiplier for vanilla's fog and cloud colours. 1 by day. */
	public float atmosphere = 1.0F;
	/** Multiplier for vanilla-lit land beyond the loaded chunks. */
	public float distantLight = 1.0F;
	/** Fraction of the haze colour that remains where the sky is not visible. */
	public float darkHaze;
	/** Multiplier for the fog colour while the camera is under water. */
	public float waterLight = 1.0F;
	/** Sun, moon and sky light around the camera. */
	public float daylight;

	private final Vector3f sun = new Vector3f();
	private boolean adapted;

	public void reset() {
		this.adapted = false;
	}

	/**
	 * @param frameSeconds time since the last frame, for eye adaptation
	 * @param artificialLight light that held lamps cast around the camera
	 */
	void update(SkyConditions now, float frameSeconds, float artificialLight, UmbraConfig config) {
		this.keyColor.zero();
		this.skyAmbient.zero();
		this.atmosphere = 1.0F;
		this.distantLight = 1.0F;
		switch (now.sky()) {
			case CELESTIAL -> {
				this.updateCelestial(now, config);
				this.darkHaze = 0.0F;
			}
			case GLOW -> {
				this.skyAmbient.set(ARGB.vector3fFromRGB24(now.skyColor())).mul(0.12F * now.skyFactor());
				this.darkHaze = 0.35F;
			}
			// Smoke and embers in the Nether are lit from below by lava, so its haze keeps its own glow.
			case NONE -> this.darkHaze = 0.8F;
		}
		this.updateBaseAmbient(now, config);
		this.nightVision = now.nightVision();
		this.darkness = now.darkness();
		this.updateExposure(now, frameSeconds, artificialLight, config);
	}

	/** Same convention as vanilla's sky renderer, with the path of sun and moon tilted towards the south. */
	private static void celestialDirection(float angleDegrees, float tiltDegrees, Vector3f out) {
		float angle = angleDegrees * Mth.DEG_TO_RAD;
		float tilt = tiltDegrees * Mth.DEG_TO_RAD;
		float height = Mth.cos(angle);
		out.set(-Mth.sin(angle), height * Mth.cos(tilt), height * Mth.sin(tilt)).normalize();
	}

	private void updateCelestial(SkyConditions now, UmbraConfig config) {
		celestialDirection(now.sunAngle(), config.sunPathTilt, this.sun);
		float elevation = this.sun.y;
		float rain = now.rain();
		float moonBrightness = now.moonBrightness();
		// The sky keeps glowing after sunset. By about 13 degrees below the horizon it is night.
		float day = smoothstep(-0.22F, 0.16F, elevation);
		float dayEnergy = day * day * day;
		float night = 1.0F - smoothstep(-0.20F, -0.04F, elevation);
		float overcast = rain * 0.94F;

		if (elevation > -0.03F) {
			// Path length through the atmosphere removes blue first, which gives low sun its warm colour.
			float airMass = 1.0F / (Math.max(elevation, 0.0F) + 0.07F);
			float strength = 2.8F * smoothstep(-0.015F, 0.16F, elevation) * (1.0F - overcast);
			this.keyDirection.set(this.sun);
			this.keyColor.set(
				(float) Math.exp(-0.022F * airMass), (float) Math.exp(-0.068F * airMass), (float) Math.exp(-0.150F * airMass)
			).mul(strength);
		} else {
			celestialDirection(now.moonAngle(), config.sunPathTilt, this.keyDirection);
			float strength = 0.0095F * moonBrightness * smoothstep(0.03F, 0.22F, this.keyDirection.y) * (1.0F - overcast) * config.moonlight;
			this.keyColor.set(0.66F, 0.80F, 1.0F).mul(strength);
		}

		// Dome colour: blue by day, violet-grey at dusk.
		float dusk = 1.0F - smoothstep(0.0F, 0.30F, Math.abs(elevation - 0.02F));
		this.skyAmbient.set(
			Mth.lerp(dusk, 0.40F, 0.44F), Mth.lerp(dusk, 0.49F, 0.40F), Mth.lerp(dusk, 0.63F, 0.52F)
		).mul(0.92F * dayEnergy * (1.0F - 0.30F * rain) * (1.0F - 0.45F * now.thunder()));
		float stars = 0.00055F * (1.0F - 0.75F * rain);
		float moonGlow = 0.0016F * moonBrightness * (1.0F - 0.70F * rain);
		float nightEnergy = (stars + moonGlow) * night * config.moonlight;
		this.skyAmbient.add(0.55F * nightEnergy, 0.72F * nightEnergy, 1.0F * nightEnergy);

		float flash = 0.55F * now.flash();
		this.skyAmbient.add(0.72F * flash, 0.82F * flash, 1.05F * flash);

		float nightAtmosphere = (0.30F + 0.45F * moonBrightness) * Math.min(config.moonlight, 1.6F);
		this.atmosphere = Mth.lerp(day, nightAtmosphere, 1.0F);
		this.distantLight = Mth.lerp(day, Math.min(nightAtmosphere, 1.0F) * (0.70F - 0.45F * rain), 1.0F);
		this.distantLight = Math.min(1.0F, this.distantLight + now.flash() + now.nightVision());
	}

	private void updateBaseAmbient(SkyConditions now, UmbraConfig config) {
		float floor = 0.00012F * config.minimumLight;
		this.baseAmbient.set(0.80F * floor, 0.92F * floor, 1.15F * floor);
		float ambient = now.ambientLight();
		if (ambient > 0.0F) {
			Vector3f tint = ARGB.vector3fFromRGB24(now.fogColor());
			float peak = Math.max(tint.x, Math.max(tint.y, tint.z));
			if (peak > 0.01F) {
				tint.div(peak);
			} else {
				tint.set(0.8F, 0.75F, 1.0F);
			}
			tint.lerp(new Vector3f(1.0F, 0.95F, 0.95F), 0.55F).mul(ambient * 0.13F * config.minimumLight);
			this.baseAmbient.add(tint);
		}
	}

	private void updateExposure(SkyConditions now, float frameSeconds, float artificialLight, UmbraConfig config) {
		float skyLevel = now.skyLevel();
		float openness = skyLevel * skyLevel * skyLevel;
		this.daylight = openness * luminance(this.skyAmbient) + smoothstep(0.85F, 1.0F, skyLevel) * luminance(this.keyColor) * 0.6F;
		float scene = luminance(this.baseAmbient) + this.daylight
			+ (float) Math.pow(now.blockLevel(), 4.0) * 0.9F + artificialLight + this.nightVision * 0.4F;
		this.waterLight = Mth.clamp((float) Math.pow(scene, 1.0 / 2.2), 0.02F, 1.0F);

		float brightness = Mth.lerp(now.brightness(), 0.80F, 1.20F);
		float target = 1.0F;
		if (config.eyeAdaptation) {
			target = Mth.clamp((float) Math.pow(0.35F / (scene + 0.02F), 0.28), 0.85F, 2.1F);
		}
		target *= brightness * config.exposure;
		if (!this.adapted) {
			this.exposure = target;
			this.adapted = true;
			return;
		}
		// Eyes get used to brightness within a second but need several to adapt to the dark.
		float seconds = target > this.exposure ? 4.5F : 0.8F;
		this.exposure += (target - this.exposure) * (1.0F - (float) Math.exp(-frameSeconds / seconds));
	}

	private static float luminance(Vector3f color) {
		return color.x * 0.2126F + color.y * 0.7152F + color.z * 0.0722F;
	}

	static float smoothstep(float from, float to, float value) {
		float t = Mth.clamp((value - from) / (to - from), 0.0F, 1.0F);
		return t * t * (3.0F - 2.0F * t);
	}
}
