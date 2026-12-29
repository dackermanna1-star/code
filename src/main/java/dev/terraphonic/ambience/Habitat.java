package dev.terraphonic.ambience;

import net.minecraft.core.Holder;
import net.minecraft.tags.BiomeTags;
import net.minecraft.world.level.biome.Biome;

/**
 * Coarse ecological classification of a biome. Tags come first so that modded biomes work; names are
 * only a fallback for the many biomes that share too few tags to be told apart.
 */
public enum Habitat {
	FOREST(0.55f), TAIGA(0.6f), JUNGLE(0.4f), SWAMP(0.5f), PLAINS(1), SAVANNA(0.95f), DESERT(1.05f), MOUNTAIN(1.3f), SNOW(1.15f),
	BEACH(1.1f), OCEAN(1.25f), RIVER(0.8f), MUSHROOM(0.7f), CAVE(0), LUSH_CAVE(0), DEEP_DARK(0), NETHER(0), END(0);

	/** How freely wind blows here relative to open plains. */
	public final float windExposure;

	Habitat(float windExposure) {
		this.windExposure = windExposure;
	}

	public boolean isUnderground() {
		return this == CAVE || this == LUSH_CAVE || this == DEEP_DARK;
	}

	public boolean hasWeather() {
		return this != NETHER && this != END;
	}

	public static Habitat of(Holder<Biome> biome) {
		String name = biome.unwrapKey().map(key -> key.identifier().getPath()).orElse("");
		if (biome.is(BiomeTags.IS_NETHER)) {
			return NETHER;
		}
		if (biome.is(BiomeTags.IS_END)) {
			return END;
		}
		if (name.contains("deep_dark")) {
			return DEEP_DARK;
		}
		if (name.contains("lush")) {
			return LUSH_CAVE;
		}
		if (name.contains("cave") || name.contains("cavern")) {
			return CAVE;
		}
		if (name.contains("swamp") || name.contains("marsh") || name.contains("bog") || name.contains("bayou") || name.contains("wetland")) {
			return SWAMP;
		}
		if (name.contains("mushroom")) {
			return MUSHROOM;
		}
		if (biome.is(BiomeTags.IS_OCEAN)) {
			return OCEAN;
		}
		if (biome.is(BiomeTags.IS_BEACH) || name.contains("shore") || name.contains("coast")) {
			return BEACH;
		}
		if (biome.is(BiomeTags.IS_RIVER)) {
			return RIVER;
		}
		if (biome.is(BiomeTags.IS_JUNGLE) || name.contains("rainforest")) {
			return JUNGLE;
		}
		if (name.contains("peak") || name.contains("windswept") || name.contains("slope") || name.contains("mountain") || name.contains("cliff")) {
			return MOUNTAIN;
		}
		if (biome.is(BiomeTags.IS_TAIGA) || name.contains("grove") && !name.contains("cherry") || name.contains("spruce") || name.contains("pine")) {
			return TAIGA;
		}
		if (biome.value().getBaseTemperature() < 0.1f || name.contains("snow") || name.contains("ice")) {
			return SNOW;
		}
		if (biome.is(BiomeTags.IS_SAVANNA)) {
			return SAVANNA;
		}
		if (biome.is(BiomeTags.IS_BADLANDS) || name.contains("desert") || name.contains("dune")) {
			return DESERT;
		}
		if (biome.is(BiomeTags.IS_FOREST) || name.contains("forest") || name.contains("wood") || name.contains("cherry")) {
			return FOREST;
		}
		if (biome.is(BiomeTags.IS_MOUNTAIN)) {
			return name.contains("meadow") ? PLAINS : MOUNTAIN;
		}
		return PLAINS;
	}
}
