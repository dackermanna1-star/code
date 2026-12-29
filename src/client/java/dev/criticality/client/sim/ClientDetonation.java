package dev.criticality.client.sim;

import dev.criticality.client.config.ClientConfig;
import dev.criticality.detonation.DetonationInfo;
import dev.criticality.detonation.ShockFront;
import dev.criticality.detonation.SightLine;
import dev.criticality.profile.DetonationProfile;
import dev.criticality.profile.DetonationProfile.ResolvedScale;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.world.phys.Vec3;

/** A detonation as one client experiences it. Lives on the client thread; owns native memory, so it must be closed. */
public final class ClientDetonation implements AutoCloseable {
	/** Flash that still gets around corners and through windows when the fireball itself is hidden. */
	private static final float HIDDEN_FLASH = 0.10F;

	public final DetonationInfo info;
	public final DetonationProfile profile;
	public final ResolvedScale size;
	public final ShockFront shock;
	public final CloudModel.Environment environment = new CloudModel.Environment();
	public final CloudState state = new CloudState();
	public final GroundScan ground;
	public final FireTracker fires = new FireTracker();

	private double ticks;
	private double lastTicks;
	private float sight;
	private float lastSight;
	private float sightTarget;

	public ClientDetonation(ClientLevel level, DetonationInfo info, DetonationProfile profile, Vec3 camera) {
		this.info = info;
		this.profile = profile;
		size = profile.resolve(info.scale());
		shock = ShockFront.of(size.fireballRadius(), info.soundSpeed());
		environment.burstHeight = info.burstHeight();
		environment.windX = info.windX();
		environment.windZ = info.windZ();
		environment.dustiness = info.site().dustiness();
		int color = info.site().groundColor();
		environment.groundR = (color >> 16 & 0xFF) / 255.0F;
		environment.groundG = (color >> 8 & 0xFF) / 255.0F;
		environment.groundB = (color & 0xFF) / 255.0F;
		environment.water = info.site().water();
		environment.humidity = info.site().humidity();
		environment.seed = info.seed();
		float extent = Math.clamp(Math.max(size.capRadius() * 1.15F, size.fireballRadius() * 4.6F), 48.0F, 448.0F);
		ground = new GroundScan(info.groundZero().x, info.groundZero().y, info.groundZero().z, extent);
		ground.scanAll(level);
		// The packet needs a moment to arrive. A fresh detonation still starts with its first frame of light.
		ticks = Math.max(level.getGameTime() - info.startTick(), 0L);
		if (ticks < 15.0) {
			ticks = 0.0;
		}
		lastTicks = ticks;
		sight = lastSight = sightTarget = isVisibleFrom(level, camera) ? 1.0F : HIDDEN_FLASH;
	}

	public void tick(ClientLevel level, Vec3 camera, int fireLimit) {
		lastTicks = ticks;
		lastSight = sight;
		if (!level.tickRateManager().runsNormally()) {
			return;
		}
		ticks += 1.0;
		// Game time is resynchronised once a second. Large corrections are jumps, small ones are slewed invisibly.
		double error = level.getGameTime() - info.startTick() - ticks;
		if (Math.abs(error) > 40.0) {
			ticks += error;
			lastTicks = ticks;
		} else {
			ticks += error * 0.04;
		}
		if (level.getGameTime() % 4L == 0L) {
			sightTarget = isVisibleFrom(level, camera) ? 1.0F : HIDDEN_FLASH;
		}
		sight += (sightTarget - sight) * 0.4F;
		ground.tick(level);
		if (seconds(1.0F) > size.fireballSeconds()) {
			fires.tick(level, info.groundZero().x, info.groundZero().z, size.blastRadius() * 0.95F, fireLimit);
		}
	}

	private boolean isVisibleFrom(ClientLevel level, Vec3 camera) {
		Vec3 burst = info.burstPoint();
		float r = size.fireballRadius();
		// The fireball is large: seeing its crown is as good as seeing its centre.
		return SightLine.isClear(level, camera, burst.add(0.0, r * 0.8, 0.0)) || SightLine.isClear(level, camera, burst.add(0.0, r * 2.5, 0.0));
	}

	public float seconds(float partialTick) {
		return (float) ((lastTicks + (ticks - lastTicks) * partialTick) / 20.0);
	}

	public float sight(float partialTick) {
		return lastSight + (sight - lastSight) * partialTick;
	}

	public boolean isOver() {
		return seconds(1.0F) > size.totalSeconds();
	}

	/** Evaluates the cloud for this frame. */
	public CloudState evaluate(float partialTick, ClientConfig config) {
		environment.mushroomCloud = config.mushroomClouds;
		CloudModel.evaluate(profile, size, shock, environment, seconds(partialTick), state);
		state.extinction *= config.smokeDensity;
		if (config.reducedFlashing) {
			softenFlash(state);
		}
		return state;
	}

	/** One slow, dim swell in place of the double pulse. */
	private void softenFlash(CloudState s) {
		float t = s.age;
		float swell = CloudModel.smooth(0.0F, 0.9F, t) * (1.0F - CloudModel.smooth(1.2F, 4.0F, t));
		s.flash = Math.min(s.flash, 0.10F) * swell;
		float limit = 5.0F * CloudModel.smooth(0.0F, 1.0F, t);
		float peak = Math.max(s.glowR, Math.max(s.glowG, s.glowB));
		if (peak > limit) {
			float k = limit / Math.max(peak, 1.0e-3F);
			s.glowR *= k;
			s.glowG *= k;
			s.glowB *= k;
		}
	}

	/** Seconds since the shock front passed a point, negative while it is still on its way. */
	public float sinceShock(Vec3 at, float partialTick) {
		return seconds(partialTick) - shock.arrival((float) at.distanceTo(info.burstPoint()));
	}

	/** 0..1 density of the fallout at a point. */
	public float ash(Vec3 at, float partialTick) {
		float t = seconds(partialTick);
		float tau = size.riseSeconds();
		float time = CloudModel.smooth(tau * 0.7F, tau * 1.8F, t) * (1.0F - CloudModel.smooth(size.lingerSeconds() * 1.1F, size.totalSeconds(), t));
		if (time <= 0.0F) {
			return 0.0F;
		}
		// Falls below the cap, displaced downwind.
		double dx = at.x - info.groundZero().x - state.capX * 0.7;
		double dz = at.z - info.groundZero().z - state.capZ * 0.7;
		float reach = size.capRadius() * 1.5F + size.fireballRadius();
		float d = (float) Math.sqrt(dx * dx + dz * dz) / reach;
		return time * (1.0F - CloudModel.smooth(0.55F, 1.25F, d)) * (0.35F + 0.65F * environment.dustiness);
	}

	@Override
	public void close() {
		ground.close();
	}
}
