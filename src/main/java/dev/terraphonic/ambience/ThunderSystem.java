package dev.terraphonic.ambience;

import dev.terraphonic.sound.Mixer;
import dev.terraphonic.sound.SoundFamily;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.phys.Vec3;

import java.util.concurrent.ThreadLocalRandom;

import static dev.terraphonic.sound.SoundFamily.*;

/** Thunder that arrives after its flash, and storms that keep grumbling beyond the horizon. */
public final class ThunderSystem implements SoundscapeSystem {
	private final Mixer mixer;
	private int untilRoll = 400;

	public ThunderSystem(Mixer mixer) {
		this.mixer = mixer;
	}

	/** Replaces vanilla's instantaneous clap. */
	public void strike(Vec3 at) {
		Vec3 ear = mixer.ear();
		double distance = at.distanceTo(ear);
		int delay = Mixer.travelTicks(distance);
		ThreadLocalRandom random = ThreadLocalRandom.current();
		SoundFamily family = distance < 45 ? THUNDER_NEAR : distance < 130 ? THUNDER_MID : THUNDER_FAR;
		float gain = distance < 45 ? 1 : distance < 130 ? 0.95f : 0.9f;
		mixer.shot(family, SoundSource.WEATHER, at.x, Math.max(at.y, ear.y) + 18, at.z, gain, 0.92f + random.nextFloat() * 0.14f, delay, Mixer.Priority.IMPORTANT);
		if (distance < 130) {
			// The upper part of the channel is further away: its rumble trails the crack.
			double angle = random.nextDouble() * Math.PI * 2;
			mixer.shot(THUNDER_FAR, SoundSource.WEATHER, at.x + Math.cos(angle) * 70, at.y + 90, at.z + Math.sin(angle) * 70,
					0.75f, 0.85f + random.nextFloat() * 0.2f, delay + 12 + random.nextInt(24), Mixer.Priority.IMPORTANT);
		}
	}

	@Override
	public void tick(Surroundings world) {
		if (world.thunder < 0.35f || world.submerged) {
			untilRoll = Math.max(untilRoll, 160);
			return;
		}
		if (--untilRoll > 0) {
			return;
		}
		ThreadLocalRandom random = ThreadLocalRandom.current();
		untilRoll = (int) ((260 + random.nextInt(900)) / Math.max(0.3f, world.config.soundDensity));
		double angle = random.nextDouble() * Math.PI * 2;
		double distance = 150 + random.nextDouble() * 150;
		mixer.shot(THUNDER_FAR, SoundSource.WEATHER, world.ear.x + Math.cos(angle) * distance, world.ear.y + 60, world.ear.z + Math.sin(angle) * distance,
				(0.35f + random.nextFloat() * 0.5f) * world.thunder, 0.8f + random.nextFloat() * 0.25f, 0, Mixer.Priority.NORMAL);
	}

	@Override
	public void reset() {
		untilRoll = 400;
	}
}
