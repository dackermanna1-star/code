package dev.terraphonic.ambience;

import dev.terraphonic.acoustics.BlockTraits;
import dev.terraphonic.sound.Bed;
import dev.terraphonic.sound.EmitterPool;
import dev.terraphonic.sound.Mixer;
import net.minecraft.util.Mth;

import static dev.terraphonic.sound.SoundFamily.*;

/** Open-air wind, foliage that rustles where it stands, and howling where the air is squeezed. */
public final class WindSystem implements SoundscapeSystem {
	private final EmitterPool foliage;
	private final Bed open;
	private final Bed storm;
	private final Bed blizzard;
	private final Bed desert;

	public WindSystem(Mixer mixer) {
		foliage = new EmitterPool(mixer, 2.5f);
		open = new Bed(mixer, WIND_OPEN, 4);
		storm = new Bed(mixer, WIND_STORM, 5);
		blizzard = new Bed(mixer, WIND_BLIZZARD, 5);
		desert = new Bed(mixer, WIND_DESERT, 5);
	}

	@Override
	public void tick(Surroundings world) {
		float here = world.wind.at(world.ear.x, world.ear.z);
		float hush = world.submerged ? 0.15f : 1;
		float out = world.outdoors * hush;
		float bright = world.outdoorsBright;
		// Among trees the canopy takes the wind; on a bare ridge it is all around the head.
		float shelter = 1 - 0.45f * Mth.clamp(world.room.enclosure() * 1.5f, 0, 1);
		float pitch = 0.94f + 0.12f * here;

		boolean dry = world.habitat == Habitat.DESERT;
		boolean snow = world.snowing && world.rain > 0.05f;
		float driving = Mth.clamp((here - 0.42f) / 0.4f, 0, 1);
		open.set(out * shelter * Mth.clamp(here * 1.15f, 0, 1) * (1 - 0.5f * driving) * (dry ? 0.35f : 1), bright, pitch);
		desert.set(dry ? out * shelter * Mth.clamp(here * 1.3f, 0, 1) : 0, bright, pitch);
		storm.set(snow ? 0 : out * driving * 0.75f, bright, pitch);
		blizzard.set(snow ? out * world.rain * Mth.clamp(0.25f + 0.85f * here, 0, 0.9f) : 0, bright, pitch);

		if (world.tick % 8 != 0) {
			return;
		}
		if (!world.submerged && world.habitat.hasWeather()) {
			world.sections(2, 2, (section, x, y, z) -> {
				int broad = section.count(BlockTraits.FEATURE_BROADLEAF);
				int needles = section.count(BlockTraits.FEATURE_CONIFER);
				if (broad + needles > 24) {
					boolean conifer = needles > broad;
					short[] samples = section.samples(conifer ? BlockTraits.FEATURE_CONIFER : BlockTraits.FEATURE_BROADLEAF);
					double cx = x + centre(samples, 0);
					double cy = y + centre(samples, 8);
					double cz = z + centre(samples, 4);
					float gust = world.wind.at(cx, cz);
					float mass = Mth.clamp((broad + needles) / 420f, 0.25f, 1);
					long key = BlockPosKey.of(x, y, z);
					if (conifer) {
						foliage.offer(key, WIND_CONIFER, cx, cy, cz, mass * Mth.clamp(gust * 1.5f, 0.05f, 1), 0.95f + 0.1f * gust);
					} else {
						float strong = Mth.clamp((gust - 0.35f) / 0.35f, 0, 1);
						foliage.offer(key, WIND_LEAVES_SOFT, cx, cy, cz, mass * Mth.clamp(gust * 1.9f, 0.05f, 1) * (1 - 0.7f * strong), 0.96f + 0.1f * gust);
						foliage.offer(key, WIND_LEAVES_STRONG, cx, cy, cz, mass * strong * 0.9f, 0.95f + 0.1f * gust);
					}
				}
				int grass = section.count(BlockTraits.FEATURE_GRASS);
				if (grass > 14) {
					short[] samples = section.samples(BlockTraits.FEATURE_GRASS);
					double cx = x + centre(samples, 0);
					double cz = z + centre(samples, 4);
					foliage.offer(BlockPosKey.of(x, y, z), WIND_GRASS, cx, y + centre(samples, 8), cz,
							Mth.clamp(grass / 60f, 0.3f, 1) * Mth.clamp(world.wind.at(cx, cz) * 1.6f, 0, 0.9f));
				}
			});
			howl(world);
		}
		foliage.commit(Math.max(2, world.config.environmentalDetail.loops / 4));
	}

	/** Air forced through a gap sings: doorways, cave mouths, narrow passages, exposed summits. */
	private void howl(Surroundings world) {
		float mean = world.wind.mean();
		double way = world.field.outdoorDistance;
		if (way > 1.5 && way < 40) {
			float narrow = Mth.clamp((22 - world.field.portalWidth) / 14f, 0, 1);
			float gust = world.wind.at(world.field.portalX, world.field.portalZ);
			float gain = narrow * Mth.clamp((gust - 0.16f) * 1.8f, 0, 1) * Mth.clamp(1.2f - (float) way / 40, 0, 1);
			foliage.offer(-1, WIND_HOWL, world.field.portalX, world.field.portalY, world.field.portalZ, gain, 0.86f + 0.26f * gust);
		} else if (world.outdoors > 0.8f && world.ear.y > 130 && mean > 0.4f) {
			float gust = world.wind.at(world.ear.x, world.ear.z);
			foliage.offer(-2, WIND_HOWL, world.ear.x - world.wind.directionX() * 9, world.ear.y + 5, world.ear.z - world.wind.directionZ() * 9,
					Mth.clamp((gust - 0.4f) * 1.2f, 0, 0.7f), 0.9f + 0.2f * gust);
		}
	}

	/** Mean of one coordinate over a section's packed samples. */
	static double centre(short[] samples, int shift) {
		int sum = 0;
		for (short s : samples) {
			sum += s >> shift & 15;
		}
		return samples.length == 0 ? 8 : (double) sum / samples.length + 0.5;
	}

	@Override
	public void reset() {
		foliage.releaseAll();
		open.release();
		storm.release();
		blizzard.release();
		desert.release();
	}
}
