package dev.ashlar.theme;

import dev.ashlar.config.AshlarConfig;

/** Accent colours, taken from the materials players already associate with them. */
public enum Accent {
	GRASS(0x8FBF5A),
	COPPER(0xE0815C),
	GOLD(0xF0C14B),
	EMERALD(0x3CCB73),
	DIAMOND(0x62D9D2),
	LAPIS(0x6C8FF0),
	AMETHYST(0xB08CEE),
	REDSTONE(0xEA5B47),
	QUARTZ(0xE8E2DA),
	CUSTOM(0x000000);

	private final int rgb;

	Accent(int rgb) {
		this.rgb = rgb;
	}

	public int color() {
		return 0xFF000000 | (this == CUSTOM ? AshlarConfig.CUSTOM_ACCENT.get() : this.rgb);
	}
}
