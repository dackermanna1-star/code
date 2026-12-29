package dev.criticality.client.sound;

import dev.criticality.client.CameraShake;
import dev.criticality.client.config.ClientConfig;
import dev.criticality.client.sim.ClientDetonation;
import dev.criticality.client.sim.FireTracker;
import dev.criticality.detonation.ShockFront;
import dev.criticality.profile.SoundSpec;
import dev.criticality.registry.ModSounds;
import java.util.ArrayList;
import java.util.List;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.core.BlockPos;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.phys.Vec3;

/**
 * Arranges the recordings of one detonation for one listener.
 *
 * <p>Nothing is scheduled up front, because the listener may move while the shock front travels. Until it arrives only
 * light and the ground wave are perceptible. At the moment of arrival the rest is laid out from the actual distance:
 * recordings made close by, at medium range and far away are cross-faded, then rumble, echoes and debris follow.
 */
final class DetonationScore {
	/** Seconds by which a cue may be late before it is dropped, for players who join in the middle. */
	private static final float LATENESS = 1.0F;

	private record Cue(float time, SoundEvent event, SoundLayer layer, Vec3 source, float volume, float pitch) {
	}

	private final ClientDetonation detonation;
	private final SoundSpec spec;
	private final RandomSource random = RandomSource.create();
	private final List<Cue> cues = new ArrayList<>();
	private final List<LayeredSound> playing = new ArrayList<>();
	private boolean flashDone;
	private boolean groundDone;
	private boolean arrived;
	private float nextFire;
	private float nextWind;

	DetonationScore(ClientDetonation detonation) {
		this.detonation = detonation;
		spec = detonation.profile.sound();
	}

	void tick(Minecraft minecraft, Vec3 listener) {
		float now = detonation.seconds(1.0F);
		float distance = (float) listener.distanceTo(detonation.info.burstPoint());
		float blastRadius = detonation.size.blastRadius();
		playing.removeIf(s -> s.isStopped() || !minecraft.getSoundManager().isActive(s));

		if (!flashDone) {
			flashDone = true;
			float near = 1.0F - distance / (blastRadius * 1.3F);
			if (now < LATENESS && near > 0.0F && detonation.sight(1.0F) > 0.5F) {
				play(new Cue(now, ModSounds.FLASH, SoundLayer.BLAST, listener.add(0.0, 1.0, 0.0), near, 1.0F));
			}
		}
		float arrival = detonation.shock.arrival(distance);
		float groundArrival = distance / (detonation.info.soundSpeed() * CameraShake.GROUND_WAVE_SPEED);
		if (!groundDone && now >= groundArrival) {
			groundDone = true;
			float reach = (float) Math.sqrt(Math.min(ShockFront.overpressure(distance, blastRadius), 1.0F));
			if (now - groundArrival < LATENESS && arrival - groundArrival > 0.4F && reach > 0.12F) {
				play(new Cue(now, ModSounds.GROUND_WAVE, SoundLayer.RUMBLE, detonation.info.groundZero(), 0.75F * reach, spec.pitch()));
			}
		}
		if (!arrived && now >= arrival) {
			arrived = true;
			compose(minecraft.level, listener, distance, arrival);
		}
		for (int i = cues.size() - 1; i >= 0; i--) {
			Cue cue = cues.get(i);
			if (now >= cue.time) {
				cues.remove(i);
				if (now - cue.time < LATENESS) {
					play(cue);
				}
			}
		}
		if (arrived && now > arrival + 3.0F) {
			ambience(listener, now, distance);
		}
	}

	private void compose(ClientLevel level, Vec3 listener, float distance, float at) {
		Vec3 burst = detonation.info.burstPoint();
		float blastRadius = detonation.size.blastRadius();
		float q = distance / blastRadius;
		// Walls, earth and water swallow the high frequencies first, which is what distance does as well.
		boolean sheltered = level.getBrightness(LightLayer.SKY, BlockPos.containing(listener)) == 0
				|| Minecraft.getInstance().player != null && Minecraft.getInstance().player.isUnderWater();
		float heard = sheltered ? q + 0.8F : q;
		float cover = sheltered ? 0.7F : 1.0F;
		float loud = cover / (1.0F + 0.22F * q * q * 0.5F + 0.12F * q);
		float pitch = spec.pitch() * (1.0F - 0.06F * Math.min(q * 0.5F, 1.5F));

		float near = 1.0F - smooth(0.7F, 1.4F, heard);
		float mid = smooth(0.6F, 1.3F, heard) * (1.0F - smooth(2.2F, 4.0F, heard));
		float far = smooth(2.0F, 3.8F, heard);
		switch (spec.scale()) {
			case TACTICAL -> {
				cue(at, ModSounds.BLAST_TACTICAL, SoundLayer.BLAST, burst, 0.95F * loud * Math.max(near, mid), pitch);
				cue(at, ModSounds.BLAST_FAR, SoundLayer.BLAST, burst, 0.7F * loud * Math.max(far, mid * 0.5F), pitch * 1.15F);
			}
			case KILOTON -> {
				cue(at, ModSounds.BLAST_NEAR, SoundLayer.BLAST, burst, 0.95F * loud * near, pitch);
				cue(at, ModSounds.BLAST_MID, SoundLayer.BLAST, burst, 0.9F * loud * mid, pitch);
				cue(at, ModSounds.BLAST_FAR, SoundLayer.BLAST, burst, loud * far, pitch);
			}
			case MEGATON -> {
				cue(at, ModSounds.BLAST_NEAR, SoundLayer.BLAST, burst, 0.55F * loud * near, pitch * 0.85F);
				cue(at, ModSounds.BLAST_MEGATON, SoundLayer.BLAST, burst, loud * Math.max(near, mid), pitch);
				cue(at, ModSounds.BLAST_MID, SoundLayer.BLAST, burst, 0.6F * loud * mid, pitch * 0.9F);
				cue(at, ModSounds.BLAST_FAR, SoundLayer.BLAST, burst, loud * far, pitch * 0.92F);
			}
		}
		cue(at, ModSounds.SUB_BASS, SoundLayer.BLAST, burst, 0.6F * loud * (1.0F - smooth(2.5F, 6.0F, q)), pitch);

		float pressure = Math.min(ShockFront.overpressure(distance, blastRadius), 1.2F);
		if (q < 2.4F) {
			cue(at, ModSounds.SHOCK_ARRIVAL, SoundLayer.SHOCK, burst, Math.min(0.25F + 0.65F * pressure, 0.9F) * cover, vary(1.0F, 0.05F));
			cue(at + 0.05F, ModSounds.SHOCK_WIND, SoundLayer.SHOCK, burst, Math.min(0.2F + 0.7F * pressure, 0.85F) * cover, vary(1.0F, 0.08F));
			// The rarefaction behind the front pulls the air back.
			cue(at + 1.4F + detonation.size.fireballSeconds() * 0.4F, ModSounds.SUCTION, SoundLayer.SHOCK, detonation.info.groundZero(), Math.min(0.55F * pressure, 0.6F) * cover, vary(0.95F, 0.06F));
		}
		if (pressure > 0.55F && ClientConfig.get().tinnitus) {
			cue(at + 0.15F, ModSounds.TINNITUS, SoundLayer.SHOCK, listener.add(0.0, 1.0, 0.0), Math.min(pressure * 0.6F, 0.6F), 1.0F);
		}

		// Overlapping takes of a long recording at slightly different speeds: a continuous roll without a loop point.
		float rumbleEnd = at + 8.0F + detonation.size.riseSeconds() * 0.8F * spec.rumble();
		float level0 = 0.8F * spec.rumble() * loud;
		int takes = 0;
		for (float t = at + 0.9F; t < rumbleEnd && takes < 8; t += 13.0F + random.nextFloat() * 3.0F, takes++) {
			cue(t, ModSounds.RUMBLE, SoundLayer.RUMBLE, burst.add(jitter(200.0), 0.0, jitter(200.0)), Math.min(level0, 1.0F) * (1.0F - (t - at) / (rumbleEnd - at + 6.0F)), vary(spec.pitch(), 0.10F));
		}
		// Reflections come from other directions, later and duller each time.
		for (int i = 0; i < spec.echoes(); i++) {
			double angle = random.nextDouble() * Math.PI * 2.0;
			float delay = 1.6F + i * 2.1F + random.nextFloat() * 1.2F + q * 0.6F;
			cue(at + delay, ModSounds.ECHO, SoundLayer.RUMBLE, listener.add(Math.cos(angle) * 100.0, 0.0, Math.sin(angle) * 100.0),
					0.62F * loud * (float) Math.pow(0.74, i), vary(spec.pitch() * (1.0F - 0.03F * i), 0.06F));
		}
		if (q < 1.25F) {
			float amount = (1.0F - q / 1.25F) * cover;
			int falls = 3 + Math.round(4.0F * amount);
			for (int i = 0; i < falls; i++) {
				cue(at + 1.1F + i * 1.5F + random.nextFloat() * 1.3F, ModSounds.DEBRIS, SoundLayer.DEBRIS, listener.add(jitter(14.0), 0.0, jitter(14.0)),
						Math.min(0.35F + amount * 0.7F, 1.0F) * (1.0F - 0.09F * i), vary(1.0F, 0.12F));
			}
		}
	}

	/** Fire and wind as long takes that fade in and out over each other, steered by what is actually burning. */
	private void ambience(Vec3 listener, float now, float distance) {
		float remaining = detonation.size.totalSeconds() - now;
		if (remaining < 6.0F) {
			return;
		}
		if (now >= nextFire) {
			nextFire = now + 7.5F + random.nextFloat() * 2.5F;
			double x = 0.0;
			double y = 0.0;
			double z = 0.0;
			float weight = 0.0F;
			for (FireTracker.Fire f : detonation.fires.fires()) {
				Vec3 at = Vec3.atCenterOf(f.pos);
				float w = f.strength / (1.0F + (float) at.distanceToSqr(listener) / 900.0F);
				x += at.x * w;
				y += at.y * w;
				z += at.z * w;
				weight += w;
			}
			float volume = Math.min(weight * 0.9F, 1.0F) * spec.aftermath();
			if (volume > 0.03F) {
				play(new Cue(now, ModSounds.FIRE_BED, SoundLayer.AMBIENCE, new Vec3(x / weight, y / weight, z / weight), Math.min(volume, 1.0F), vary(1.0F, 0.10F)));
			}
		}
		if (now >= nextWind) {
			nextWind = now + 9.0F + random.nextFloat() * 3.0F;
			float inside = 1.0F - smooth(0.8F, 2.2F, distance / detonation.size.blastRadius());
			float life = 1.0F - smooth(detonation.size.lingerSeconds() * 0.6F, detonation.size.totalSeconds(), now);
			float volume = 0.8F * inside * life * spec.aftermath();
			if (volume > 0.03F) {
				double angle = random.nextDouble() * Math.PI * 2.0;
				play(new Cue(now, ModSounds.WIND_BED, SoundLayer.AMBIENCE, listener.add(Math.cos(angle) * 30.0, 0.0, Math.sin(angle) * 30.0), Math.min(volume, 1.0F), vary(0.95F, 0.12F)));
			}
		}
	}

	private void cue(float time, SoundEvent event, SoundLayer layer, Vec3 source, float volume, float pitch) {
		if (volume > 0.01F) {
			cues.add(new Cue(time, event, layer, source, Math.min(volume, 1.0F), pitch));
		}
	}

	private void play(Cue cue) {
		if (cue.layer.volume(ClientConfig.get()) <= 0.0F) {
			return;
		}
		LayeredSound sound = new LayeredSound(cue.event, cue.layer, cue.source, cue.volume, cue.pitch, random);
		Minecraft.getInstance().getSoundManager().play(sound);
		playing.add(sound);
	}

	void fadeOut() {
		cues.clear();
		playing.forEach(LayeredSound::fadeOut);
	}

	private float vary(float value, float by) {
		return value * (1.0F + (random.nextFloat() * 2.0F - 1.0F) * by);
	}

	private double jitter(double range) {
		return (random.nextDouble() * 2.0 - 1.0) * range;
	}

	private static float smooth(float a, float b, float x) {
		float k = Math.clamp((x - a) / (b - a), 0.0F, 1.0F);
		return k * k * (3.0F - 2.0F * k);
	}
}
