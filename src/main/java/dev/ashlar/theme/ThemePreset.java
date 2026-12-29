package dev.ashlar.theme;

/**
 * The built-in themes. Each one is named after, and sampled from, a Minecraft building material.
 *
 * <p>A theme only states raw materials; {@link Palette} derives every other token from them.
 */
public enum ThemePreset {
	/** Cool dark grey, the default. */
	DEEPSLATE(0x101114, 0x24252A, 0x35373E, 0x17181B, 0xF1F0EC),
	/** The light theme. */
	QUARTZ(0xCFC8BE, 0xEDE7DF, 0xFBF8F3, 0xCDC4B8, 0x2A2622),
	/** Warm dark wood. */
	SPRUCE(0x150E09, 0x2E221A, 0x443327, 0x1D150F, 0xF4EADB),
	/** Deep sea green. */
	PRISMARINE(0x0A1516, 0x182C2E, 0x264245, 0x0F1D1F, 0xE6F3EE),
	/** Near black, strongest separation. */
	OBSIDIAN(0x000000, 0x0E0C14, 0x231F2E, 0x05040A, 0xFFFFFF);

	final int backdrop;
	final int surface;
	final int raised;
	final int sunken;
	final int text;

	ThemePreset(int backdrop, int surface, int raised, int sunken, int text) {
		this.backdrop = backdrop;
		this.surface = surface;
		this.raised = raised;
		this.sunken = sunken;
		this.text = text;
	}

	public boolean isLight() {
		return this == QUARTZ;
	}

	/** Swatch colour for theme pickers. */
	public int swatch() {
		return 0xFF000000 | this.surface;
	}
}
