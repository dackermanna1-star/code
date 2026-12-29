package dev.terraphonic.ambience;

import dev.terraphonic.acoustics.BlockTraits.Theme;
import dev.terraphonic.sound.Mixer;
import dev.terraphonic.sound.SoundFamily;
import net.minecraft.util.Mth;

import java.util.concurrent.ThreadLocalRandom;

import static dev.terraphonic.sound.SoundFamily.*;

/**
 * Buildings and ruins have voices too. The mix of materials around the listener says whether this is
 * a mine, a vault or a cottage, and timber works harder when the wind leans on it.
 */
public final class StructureSystem implements SoundscapeSystem {
	private final Mixer mixer;
	private int next = 300;
	private float timber;
	private float metal;
	private float chain;
	private float masonry;
	private float abandoned;

	public StructureSystem(Mixer mixer) {
		this.mixer = mixer;
	}

	@Override
	public void tick(Surroundings world) {
		if (world.tick % 20 == 13) {
			survey(world);
		}
		float enclosed = Mth.clamp(world.room.enclosure() * 1.4f - 0.3f, 0, 1);
		if (world.submerged || enclosed < 0.2f || --next > 0) {
			return;
		}
		ThreadLocalRandom random = ThreadLocalRandom.current();
		float storm = world.underground > 0.5f ? 0 : Mth.clamp(world.wind.at(world.ear.x, world.ear.z) * 1.5f - 0.3f, 0, 1);
		float old = Math.max(abandoned, world.underground * 0.6f);
		float forTimber = timber * (0.25f * old + storm);
		float forMetal = metal * (0.35f + 0.65f * old);
		float forChain = chain * (0.3f + 0.7f * Math.max(old, storm));
		float forStone = masonry * old * 0.5f;
		float total = forTimber + forMetal + forChain + forStone;
		float density = Math.max(0.1f, world.config.soundDensity);
		next = (int) (CaveSystem.exponential(random, 520) / density / (0.4f + Math.min(1.4f, total))) + 50;
		if (total < 0.06f) {
			return;
		}
		float roll = random.nextFloat() * total;
		SoundFamily family = (roll -= forTimber) < 0 ? STRUCTURE_WOOD_CREAK : (roll -= forMetal) < 0 ? STRUCTURE_METAL : (roll -= forChain) < 0 ? STRUCTURE_CHAIN : CAVE_PEBBLES;
		double angle = random.nextDouble() * Math.PI * 2;
		double distance = 3 + random.nextDouble() * 9;
		mixer.shot(family, family.category.source, world.ear.x + Math.cos(angle) * distance, world.ear.y + random.nextDouble() * 3, world.ear.z + Math.sin(angle) * distance,
				0.3f + random.nextFloat() * 0.35f + 0.25f * storm, Mixer.spread(0.12f), 0, Mixer.Priority.TEXTURE);
	}

	private void survey(Surroundings world) {
		int[] n = new int[Theme.values().length];
		world.sections(1, 1, (section, x, y, z) -> {
			for (Theme theme : Theme.values()) {
				n[theme.ordinal()] += section.theme(theme);
			}
		});
		timber = Mth.clamp(n[Theme.TIMBER.ordinal()] / 90f, 0, 1);
		metal = Mth.clamp(n[Theme.METALWORK.ordinal()] / 120f, 0, 1);
		chain = Mth.clamp(n[Theme.CHAINS.ordinal()] / 10f, 0, 1);
		masonry = Mth.clamp((n[Theme.MASONRY.ordinal()] + n[Theme.DEEPSLATE_WORKS.ordinal()] + n[Theme.NETHER_WORKS.ordinal()]) / 220f, 0, 1);
		abandoned = Mth.clamp((n[Theme.COBWEB.ordinal()] * 3 + n[Theme.RAIL.ordinal()] + n[Theme.SCULK.ordinal()] * 0.3f) / 24f, 0, 1);
	}

	@Override
	public void reset() {
		next = 300;
	}
}
