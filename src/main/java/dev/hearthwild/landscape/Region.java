package dev.hearthwild.landscape;

/** Environments the landscape distinguishes. Each maps one-to-one onto a biome id. */
public enum Region {
	BROADWOOD("broadwood", 0x3F7F3A),
	AMBERWOOD("amberwood", 0xC8742B),
	ASPEN_GROVE("aspen_grove", 0x9DB84A),
	ROLLING_MEADOWS("rolling_meadows", 0x8CBF5A),
	HEATHER_MOOR("heather_moor", 0x8A6D86),
	PINEWOOD("highland_pinewood", 0x4E7A4A),
	CONIFER_FOREST("mossy_conifer_forest", 0x2F5E46),
	FROSTPINE("frostpine_forest", 0x9DB9B4),
	FROZEN_BARRENS("frozen_barrens", 0xE3ECEF),
	REED_MARSH("reed_marsh", 0x6C8A5B),
	CYPRESS_SWAMP("cypress_swamp", 0x4C5E3A),
	OLIVE_COAST("olive_hills", 0xA3A95C),
	BLOSSOM_VALE("blossom_vale", 0xE6A6C0),
	GOLDEN_STEPPE("golden_steppe", 0xC9B35B),
	DUNE_SEA("dune_sea", 0xE8D08D),
	PAINTED_CANYON("painted_canyon", 0xC46A3C),
	RAINFOREST("verdant_rainforest", 0x1F7A32),
	ALPINE_MEADOW("alpine_meadow", 0x88B878),
	CRAGS("stone_crags", 0x8D8D8D),
	GLACIAL_PEAKS("glacial_peaks", 0xF4F8FB),
	BEACH("pale_beach", 0xF0E3B2),
	SHINGLE_SHORE("shingle_shore", 0x9A9A92),
	RIVER("winding_river", 0x3E7FC0),
	FROZEN_RIVER("frozen_river", 0xA9CDE8),
	OCEAN("ocean", 0x2B5C9E),
	DEEP_OCEAN("deep_ocean", 0x1F4580),
	WARM_OCEAN("warm_ocean", 0x2F93B5),
	COLD_OCEAN("cold_ocean", 0x2C5288),
	FROZEN_OCEAN("frozen_ocean", 0x8FB1D6);

	public final String id;
	public final int mapColor;

	Region(String id, int mapColor) {
		this.id = id;
		this.mapColor = mapColor;
	}

	public boolean isOcean() {
		return this.ordinal() >= OCEAN.ordinal();
	}

	public boolean isRiver() {
		return this == RIVER || this == FROZEN_RIVER;
	}

	/** Oceans keep the vanilla biomes so that marine life, kelp and coral continue to work. */
	public boolean isVanilla() {
		return this.isOcean();
	}

	public boolean isFrozen() {
		return this == FROSTPINE || this == FROZEN_BARRENS || this == GLACIAL_PEAKS || this == FROZEN_RIVER || this == FROZEN_OCEAN;
	}

	public boolean isForest() {
		return switch (this) {
			case BROADWOOD, AMBERWOOD, ASPEN_GROVE, PINEWOOD, CONIFER_FOREST, FROSTPINE, CYPRESS_SWAMP, RAINFOREST, BLOSSOM_VALE -> true;
			default -> false;
		};
	}

	public boolean isArid() {
		return this == DUNE_SEA || this == PAINTED_CANYON;
	}
}
