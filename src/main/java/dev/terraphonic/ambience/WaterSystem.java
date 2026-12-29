package dev.terraphonic.ambience;

import dev.terraphonic.acoustics.BlockTraits;
import dev.terraphonic.sound.EmitterPool;
import dev.terraphonic.sound.Mixer;
import net.minecraft.core.BlockPos;
import net.minecraft.util.Mth;

import static dev.terraphonic.sound.SoundFamily.*;

/** Brooks, falls, lapping lakes and surf, each placed on the water that makes it. */
public final class WaterSystem implements SoundscapeSystem {
	private final EmitterPool voices;

	public WaterSystem(Mixer mixer) {
		voices = new EmitterPool(mixer, 2);
	}

	@Override
	public void tick(Surroundings world) {
		if (world.tick % 10 != 3) {
			return;
		}
		float muffle = world.submerged ? 0.4f : 1;
		float wind = world.wind.mean();
		world.sections(3, 2, (section, x, y, z) -> {
			long key = BlockPosKey.of(x, y, z);
			int falling = section.count(BlockTraits.FEATURE_WATER_FALLING);
			if (falling > 0) {
				short[] s = section.samples(BlockTraits.FEATURE_WATER_FALLING);
				double cx = x + WindSystem.centre(s, 0);
				double cy = y + lowest(s) + 0.5; // the noise is made where it hits
				double cz = z + WindSystem.centre(s, 4);
				float size = Mth.clamp(falling / 48f, 0, 1);
				if (falling < 8) {
					voices.offer(key, WATER_TRICKLE, cx, cy, cz, (0.55f + falling * 0.05f) * muffle);
				} else {
					voices.offer(key, WATER_WATERFALL, cx, cy, cz, (0.3f + 0.7f * (float) Math.sqrt(size)) * muffle, 1.08f - 0.16f * size);
				}
			}
			int flowing = section.count(BlockTraits.FEATURE_WATER_FLOWING);
			if (flowing > 0) {
				short[] s = section.samples(BlockTraits.FEATURE_WATER_FLOWING);
				double cx = x + WindSystem.centre(s, 0);
				double cy = y + WindSystem.centre(s, 8);
				double cz = z + WindSystem.centre(s, 4);
				if (flowing < 7) {
					voices.offer(key, WATER_TRICKLE, cx, cy, cz, (0.4f + flowing * 0.07f) * muffle, 1.05f);
				} else if (flowing < 60) {
					voices.offer(key, WATER_STREAM, cx, cy, cz, Mth.clamp(0.4f + flowing / 60f, 0, 0.95f) * muffle);
				} else {
					voices.offer(key, WATER_RIVER, cx, cy, cz, 0.8f * muffle);
				}
			}
			int still = section.count(BlockTraits.FEATURE_WATER_STILL);
			if (still >= 12) {
				still(world, section.samples(BlockTraits.FEATURE_WATER_STILL), still, x, y, z, key, wind, muffle);
			}
		});
		voices.commit(Math.max(3, world.config.environmentalDetail.loops / 5));
	}

	private void still(Surroundings world, short[] samples, int count, int x, int y, int z, long key, float wind, float muffle) {
		short pick = samples[(int) Math.floorMod(key * 31, (long) samples.length)];
		double cx = x + (pick & 15) + 0.5;
		double cy = y + (pick >> 8 & 15) + 1;
		double cz = z + (pick >> 4 & 15) + 0.5;
		Habitat habitat = Habitat.of(world.level.getBiome(BlockPos.containing(cx, cy, cz)));
		// A section that is part water, part land contains a shoreline.
		float shore = count > 244 ? 0 : Mth.clamp(count / 60f, 0.2f, 1);
		if (habitat == Habitat.OCEAN || habitat == Habitat.BEACH) {
			if (shore > 0) {
				voices.offer(key, WATER_OCEAN, cx, cy, cz, shore * Mth.clamp(0.5f + wind * 0.8f, 0, 1) * muffle, 1.02f - 0.08f * wind);
			} else {
				voices.offer(key, WATER_LAKE, cx, cy, cz, Mth.clamp(0.3f + wind, 0, 0.9f) * muffle, 0.94f);
			}
		} else if (habitat == Habitat.RIVER) {
			voices.offer(key, WATER_STREAM, cx, cy, cz, 0.5f * muffle, 0.95f);
		} else if (!habitat.isUnderground() && shore > 0) {
			voices.offer(key, WATER_LAKE, cx, cy, cz, shore * Mth.clamp(0.3f + wind * 0.9f, 0, 0.9f) * muffle);
		}
	}

	private static int lowest(short[] samples) {
		int low = 15;
		for (short s : samples) {
			low = Math.min(low, s >> 8 & 15);
		}
		return low;
	}

	@Override
	public void reset() {
		voices.releaseAll();
	}
}
