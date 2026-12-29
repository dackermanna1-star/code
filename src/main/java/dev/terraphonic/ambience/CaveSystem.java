package dev.terraphonic.ambience;

import dev.terraphonic.sound.Bed;
import dev.terraphonic.sound.EmitterPool;
import dev.terraphonic.sound.Mixer;
import dev.terraphonic.sound.SoundFamily;
import net.minecraft.util.Mth;

import java.util.concurrent.ThreadLocalRandom;

import static dev.terraphonic.sound.SoundFamily.*;

/** The underground breathing: air tone, drafts along passages, and stone that shifts somewhere out of sight. */
public final class CaveSystem implements SoundscapeSystem {
	private final Mixer mixer;
	private final Bed drone;
	private final EmitterPool drafts;
	private int nextSmall = 200;
	private int nextLarge = 900;

	public CaveSystem(Mixer mixer) {
		this.mixer = mixer;
		drone = new Bed(mixer, CAVE_DRONE, 7);
		drafts = new EmitterPool(mixer, 4);
	}

	@Override
	public void tick(Surroundings world) {
		boolean nether = world.habitat == Habitat.NETHER;
		float inside = nether ? 0 : world.underground * (world.submerged ? 0.4f : 1);
		// Big chambers hum lower and louder than crawlways, but the silence between the drips matters more.
		float size = Mth.clamp((float) Math.cbrt(world.room.volume()) / 26, 0, 1);
		float breath = 0.85f + 0.25f * WindModel.noise(world.tick / 260.0, 21);
		drone.set(inside * (0.14f + 0.24f * size) * breath, 1, 1.08f - 0.2f * size + (world.localHabitat == Habitat.DEEP_DARK ? -0.06f : 0));

		if (world.tick % 10 == 7) {
			float reach = world.room.longest();
			if (inside > 0.2f && reach > 9) {
				double d = Math.min(18, reach * 0.8);
				float draft = inside * Mth.clamp(0.14f + world.room.tunnel() * 0.5f, 0, 0.6f) * breath;
				drafts.offer(0, CAVE_DRAFT, world.ear.x + world.room.longestX() * d, world.ear.y + world.room.longestY() * d, world.ear.z + world.room.longestZ() * d, draft, 1.05f - 0.15f * size);
			}
			drafts.commit(1);
		}
		if (inside < 0.3f) {
			return;
		}
		ThreadLocalRandom random = ThreadLocalRandom.current();
		float density = Math.max(0.1f, world.config.soundDensity);
		if (--nextSmall <= 0) {
			nextSmall = (int) (exponential(random, 340) / density) + 60;
			somewhere(world, random, 6, 26, CAVE_PEBBLES, 0.35f + random.nextFloat() * 0.45f);
		}
		if (--nextLarge <= 0) {
			nextLarge = (int) (exponential(random, 1500) / density) + 400;
			float roll = random.nextFloat();
			if (roll < 0.4f) {
				somewhere(world, random, 14, 40, CAVE_ROCKSHIFT, 0.45f + random.nextFloat() * 0.45f);
			} else if (roll < 0.7f) {
				far(world, random, CAVE_RUMBLE, 0.4f + random.nextFloat() * 0.4f);
			} else {
				far(world, random, CAVE_MOAN, (0.35f + random.nextFloat() * 0.4f) * (0.5f + 0.5f * size));
			}
		}
	}

	/** Somewhere sound could really come from: a cell the air connects to us. */
	private void somewhere(Surroundings world, ThreadLocalRandom random, double min, double max, SoundFamily family, float gain) {
		int cell = world.field.randomCell(random, min, max);
		if (cell >= 0) {
			mixer.shot(family, family.category.source, world.field.cellX(cell) + 0.5, world.field.cellY(cell) + 0.3, world.field.cellZ(cell) + 0.5,
					gain, Mixer.spread(0.12f), 0, Mixer.Priority.TEXTURE);
		}
	}

	/** Through the rock itself, from no particular place. */
	private void far(Surroundings world, ThreadLocalRandom random, SoundFamily family, float gain) {
		double angle = random.nextDouble() * Math.PI * 2;
		double distance = 14 + random.nextDouble() * 14;
		mixer.shot(family, family.category.source, world.ear.x + Math.cos(angle) * distance, world.ear.y - 4 + random.nextDouble() * 10, world.ear.z + Math.sin(angle) * distance,
				gain, Mixer.spread(0.1f), 0, Mixer.Priority.NORMAL);
	}

	static double exponential(ThreadLocalRandom random, double mean) {
		return Math.min(mean * 4, -Math.log(1 - random.nextDouble()) * mean);
	}

	@Override
	public void reset() {
		drone.release();
		drafts.releaseAll();
		nextSmall = 200;
		nextLarge = 900;
	}
}
