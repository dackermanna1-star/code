package dev.terraphonic.ambience;

import dev.terraphonic.acoustics.BlockTraits;
import dev.terraphonic.acoustics.SectionSnapshot;
import dev.terraphonic.sound.EmitterPool;
import dev.terraphonic.sound.Mixer;
import dev.terraphonic.sound.SoundFamily;
import net.minecraft.util.Mth;

import java.util.concurrent.ThreadLocalRandom;

import static dev.terraphonic.sound.SoundFamily.*;

/** Torches, hearths, wildfires and lava. */
public final class FireSystem implements SoundscapeSystem {
	private final Mixer mixer;
	private final EmitterPool voices;

	public FireSystem(Mixer mixer) {
		this.mixer = mixer;
		voices = new EmitterPool(mixer, 1.2f);
	}

	@Override
	public void tick(Surroundings world) {
		if (world.tick % 5 != 1) {
			return;
		}
		ThreadLocalRandom random = ThreadLocalRandom.current();
		float muffle = world.submerged ? 0.2f : 1;
		world.sections(2, 1, (section, x, y, z) -> {
			each(section, BlockTraits.FEATURE_TORCH, x, y, z, FIRE_TORCH, 0.8f * muffle);
			each(section, BlockTraits.FEATURE_CAMPFIRE, x, y, z, FIRE_CAMPFIRE, 0.9f * muffle);
			each(section, BlockTraits.FEATURE_FURNACE, x, y, z, FIRE_FURNACE, 0.85f * muffle);
			int fire = section.count(BlockTraits.FEATURE_FIRE);
			if (fire >= 6) {
				short[] s = section.samples(BlockTraits.FEATURE_FIRE);
				voices.offer(BlockPosKey.of(x, y, z), FIRE_LARGE, x + WindSystem.centre(s, 0), y + WindSystem.centre(s, 8), z + WindSystem.centre(s, 4),
						Mth.clamp(0.4f + fire / 40f, 0, 1) * muffle, 1.05f - Math.min(0.15f, fire / 300f));
			} else {
				each(section, BlockTraits.FEATURE_FIRE, x, y, z, FIRE_CAMPFIRE, 0.7f * muffle);
			}
			int lava = section.count(BlockTraits.FEATURE_LAVA);
			if (lava > 0) {
				short[] s = section.samples(BlockTraits.FEATURE_LAVA);
				float size = Mth.clamp(lava / 90f, 0, 1);
				voices.offer(BlockPosKey.of(x, y, z), LAVA_RUMBLE, x + WindSystem.centre(s, 0), y + WindSystem.centre(s, 8), z + WindSystem.centre(s, 4),
						0.3f + 0.7f * (float) Math.sqrt(size), 1.08f - 0.16f * size);
				if (random.nextFloat() < (0.03f + 0.12f * size) * world.config.soundDensity) {
					short at = s[random.nextInt(s.length)];
					mixer.shot(LAVA_BUBBLE, LAVA_BUBBLE.category.source, x + (at & 15) + 0.5, y + (at >> 8 & 15) + 0.9, z + (at >> 4 & 15) + 0.5,
							0.35f + random.nextFloat() * 0.5f, 0.75f + random.nextFloat() * 0.4f, random.nextInt(5), Mixer.Priority.TEXTURE);
				}
			}
		});
		voices.commit(Math.max(3, world.config.environmentalDetail.loops / 6));
	}

	private void each(SectionSnapshot section, int feature, int x, int y, int z, SoundFamily family, float gain) {
		for (short s : section.samples(feature)) {
			int bx = x + (s & 15);
			int by = y + (s >> 8 & 15);
			int bz = z + (s >> 4 & 15);
			voices.offer(BlockPosKey.of(bx, by, bz), family, bx + 0.5, by + 0.6, bz + 0.5, gain);
		}
	}

	@Override
	public void reset() {
		voices.releaseAll();
	}
}
