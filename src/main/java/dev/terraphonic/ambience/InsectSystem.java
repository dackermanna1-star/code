package dev.terraphonic.ambience;

import dev.terraphonic.acoustics.BlockTraits;
import dev.terraphonic.acoustics.SectionSnapshot;
import dev.terraphonic.sound.EmitterPool;
import dev.terraphonic.sound.Mixer;
import net.minecraft.util.Mth;

import java.util.HashMap;
import java.util.Map;

import static dev.terraphonic.sound.SoundFamily.*;

/**
 * Crickets, grasshoppers, cicadas and frogs. They live in the vegetation that is actually there,
 * keep to their hours, chirp faster in the warmth and fall silent when something walks up to them.
 */
public final class InsectSystem implements SoundscapeSystem {
	private static final float[] CRICKETS = {0, 1, 3, 0.85f, 4.8f, 0.45f, 6, 0.08f, 7, 0, 17, 0, 19, 0.5f, 20.5f, 1};
	private static final float[] GRASSHOPPERS = {8, 0, 10, 0.7f, 13, 1, 16.5f, 0.8f, 18.5f, 0};
	private static final float[] CICADAS = {8, 0, 11, 0.8f, 14, 1, 18, 0.8f, 19.8f, 0};
	private static final float[] FROGS = {0, 1, 4.5f, 0.6f, 6.5f, 0.1f, 12, 0.02f, 17.5f, 0.15f, 20, 1};

	private final EmitterPool voices;
	/** Spots recently disturbed, with the tick at which their residents dare to start again. */
	private final Map<Long, Long> hushed = new HashMap<>();

	public InsectSystem(Mixer mixer) {
		voices = new EmitterPool(mixer, 3);
	}

	/** A loud event nearby silences everything for a while. */
	public void startle(double x, double y, double z, double radius, long until, Surroundings world) {
		world.sections(3, 1, (section, sx, sy, sz) -> {
			if (Mth.square(sx + 8 - x) + Mth.square(sz + 8 - z) < radius * radius) {
				hushed.merge(BlockPosKey.of(sx, sy, sz), until + (sx * 31L + sz * 17L & 127), Math::max);
			}
		});
	}

	@Override
	public void tick(Surroundings world) {
		if (world.tick % 10 != 6) {
			return;
		}
		Habitat habitat = world.habitat;
		if (world.submerged || world.underground > 0.6f || !habitat.hasWeather() || world.temperature < 0.25f || habitat == Habitat.SNOW || habitat == Habitat.MUSHROOM) {
			voices.commit(0);
			return;
		}
		hushed.values().removeIf(until -> until < world.tick);
		float warmth = Mth.clamp((world.temperature - 0.2f) / 0.6f, 0, 1);
		float calm = (1 - 0.75f * world.rain) * (1 - 0.6f * Mth.clamp(world.wind.mean() * 1.4f - 0.3f, 0, 1));
		// Dolbear's law in spirit: warmer nights chirp faster and higher.
		float tempo = 0.93f + 0.12f * Mth.clamp(world.temperature / 1.2f, 0, 1);
		float crickets = Surroundings.curve(world.hour, CRICKETS) * warmth * calm * world.config.soundDensity;
		float hoppers = Surroundings.curve(world.hour, GRASSHOPPERS) * warmth * calm * world.config.soundDensity;
		float cicadas = Surroundings.curve(world.hour, CICADAS) * Mth.clamp((world.temperature - 0.75f) / 0.3f, 0, 1) * calm;
		float frogs = Surroundings.curve(world.hour, FROGS) * warmth * (0.6f + 0.6f * world.wetness);
		boolean grassy = habitat == Habitat.PLAINS || habitat == Habitat.SAVANNA || habitat == Habitat.FOREST || habitat == Habitat.SWAMP || habitat == Habitat.JUNGLE || habitat == Habitat.TAIGA || habitat == Habitat.RIVER;
		float forFrogs = habitat == Habitat.SWAMP ? 1 : habitat == Habitat.JUNGLE || habitat == Habitat.RIVER ? 0.6f : habitat == Habitat.FOREST || habitat == Habitat.PLAINS ? 0.35f : 0;

		world.sections(2, 1, (section, x, y, z) -> {
			long key = BlockPosKey.of(x, y, z);
			if (hushed.containsKey(key)) {
				return;
			}
			int grass = section.count(BlockTraits.FEATURE_GRASS);
			if (grassy && grass > 3) {
				float cover = Mth.clamp(grass / 28f, 0.35f, 1);
				short[] s = section.samples(BlockTraits.FEATURE_GRASS);
				double cx = x + WindSystem.centre(s, 0);
				double cy = y + WindSystem.centre(s, 8);
				double cz = z + WindSystem.centre(s, 4);
				voices.offer(key, INSECT_CRICKETS, cx, cy, cz, crickets * cover * 0.8f, tempo);
				voices.offer(key, INSECT_GRASSHOPPERS, cx, cy, cz, hoppers * cover * 0.55f, tempo);
				soloist(world, s, x, y, z, crickets, tempo);
			}
			int leaves = section.count(BlockTraits.FEATURE_BROADLEAF);
			if (leaves > 60 && cicadas > 0.02f) {
				short[] s = section.samples(BlockTraits.FEATURE_BROADLEAF);
				voices.offer(key, INSECT_CICADAS, x + WindSystem.centre(s, 0), y + WindSystem.centre(s, 8), z + WindSystem.centre(s, 4), cicadas * 0.8f, 0.97f + 0.05f * world.temperature / 2);
			}
			water(world, section, x, y, z, key, frogs * forFrogs);
		});
		voices.commit(Math.max(2, world.config.environmentalDetail.loops / 6));
	}

	/** One cricket close enough to point at. It stops when you try. */
	private void soloist(Surroundings world, short[] samples, int x, int y, int z, float level, float tempo) {
		if (level < 0.15f) {
			return;
		}
		short s = samples[Math.floorMod(x * 7 + z * 13, samples.length)];
		double cx = x + (s & 15) + 0.5;
		double cy = y + (s >> 8 & 15) + 0.2;
		double cz = z + (s >> 4 & 15) + 0.5;
		long key = BlockPosKey.of((int) cx, (int) cy, (int) cz) ^ 0x5A5A;
		if (hushed.containsKey(key)) {
			return;
		}
		if (world.config.wildlifeReacts && world.distanceTo(cx, cy, cz) < 4.5) {
			hushed.put(key, world.tick + 160 + Math.floorMod(key, 240));
			return;
		}
		voices.offer(key, INSECT_CRICKET_SOLO, cx, cy, cz, level * 0.75f, tempo * (0.96f + Math.floorMod(key, 9) * 0.01f));
	}

	private void water(Surroundings world, SectionSnapshot section, int x, int y, int z, long key, float frogs) {
		int still = section.count(BlockTraits.FEATURE_WATER_STILL);
		if (still < 6) {
			return;
		}
		short[] s = section.samples(BlockTraits.FEATURE_WATER_STILL);
		double cx = x + WindSystem.centre(s, 0);
		double cy = y + WindSystem.centre(s, 8);
		double cz = z + WindSystem.centre(s, 4);
		if (frogs > 0.03f && !(world.config.wildlifeReacts && world.distanceTo(cx, cy, cz) < 5)) {
			voices.offer(key, FROG_CHORUS, cx, cy, cz, frogs * 0.85f, 0.97f + 0.06f * world.temperature / 2);
		}
		if (world.habitat == Habitat.SWAMP && world.night < 0.2f && world.rain < 0.1f) {
			voices.offer(key, INSECT_FLIES, cx, cy + 1, cz, 0.6f);
		}
	}

	@Override
	public void reset() {
		voices.releaseAll();
		hushed.clear();
	}
}
