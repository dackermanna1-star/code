package dev.ashlar.theme;

import dev.ashlar.config.AshlarConfig;

/**
 * The resolved design tokens everything draws with.
 *
 * <p>Tokens are computed once whenever a setting changes, never per frame. Light always falls from
 * above, as it does on Minecraft's own blocks: raised faces carry a lit top edge and a shaded
 * bottom edge, sunken wells the reverse.
 */
public final class Palette {
	private static Palette current = new Palette(ThemePreset.DEEPSLATE, Accent.GRASS.color(), 0.92F, 0.62F, false);

	public final boolean light;

	/** Veil between the world or panorama and a menu. */
	public final int backdrop;
	/** Panels. */
	public final int surface;
	/** Controls lying on a panel. */
	public final int raised;
	public final int raisedHover;
	/** Slots, text fields, tracks. */
	public final int sunken;
	public final int sunkenHover;
	/** Lit top edge of a raised face. */
	public final int edgeLit;
	/** Shaded bottom edge of a raised face. */
	public final int edgeShade;
	/** Shadow cast into a sunken well. */
	public final int wellShade;
	/** Thin line separating areas inside one panel. */
	public final int joint;
	/** Base colour of the stepped drop shadow. */
	public final int shadow;

	public final int text;
	public final int textMuted;
	public final int textFaint;

	public final int accent;
	/** The accent, adjusted until it is legible as text on a panel. */
	public final int accentText;
	/** Text on an accent-coloured face. */
	public final int onAccent;
	public final int accentSoft;

	public final int danger;
	public final int warning;
	public final int positive;

	/** HUD faces are always dark: they sit on the world, not on a panel. */
	public final int hudFace;
	public final int hudFaceSelected;
	public final int hudTrack;
	public final int hudEdge;
	public final int hudText;
	public final int hudTextMuted;

	private Palette(ThemePreset theme, int accent, float opacity, float hudOpacity, boolean highContrast) {
		this.light = theme.isLight();
		float solid = highContrast ? 1.0F : opacity;

		int surfaceRgb = highContrast ? (this.light ? 0xFFFFFF : 0x08080A) : theme.surface;
		int raisedRgb = highContrast ? (this.light ? 0xE4DED6 : 0x26272C) : theme.raised;
		int sunkenRgb = highContrast ? (this.light ? 0xC4BBAE : 0x000000) : theme.sunken;
		int textRgb = highContrast ? (this.light ? 0x000000 : 0xFFFFFF) : theme.text;

		this.backdrop = Colors.withAlpha(theme.backdrop, highContrast ? 0.88F : this.light ? 0.62F : 0.58F);
		this.surface = Colors.withAlpha(surfaceRgb, solid);
		this.raised = Colors.withAlpha(raisedRgb, Math.min(1.0F, solid + 0.04F));
		this.raisedHover = Colors.shade(this.raised, this.light ? -0.06F : 0.10F);
		this.sunken = Colors.withAlpha(sunkenRgb, Math.min(1.0F, solid + 0.04F));
		this.sunkenHover = Colors.mix(this.sunken, this.raised, 0.45F);
		this.edgeLit = highContrast ? Colors.withAlpha(textRgb, 0.55F) : this.light ? 0xA0FFFFFF : 0x1CFFFFFF;
		this.edgeShade = highContrast ? Colors.withAlpha(textRgb, 0.55F) : this.light ? 0x2A3A2E20 : 0x48000000;
		this.wellShade = this.light ? 0x26302414 : 0x50000000;
		this.joint = Colors.withAlpha(textRgb, highContrast ? 0.45F : 0.10F);
		this.shadow = 0xFF000000;

		this.text = 0xFF000000 | textRgb;
		this.textMuted = 0xFF000000 | Colors.mix(textRgb, surfaceRgb, highContrast ? 0.12F : 0.34F);
		this.textFaint = 0xFF000000 | Colors.mix(textRgb, surfaceRgb, highContrast ? 0.35F : 0.58F);

		this.accent = accent;
		this.accentText = Colors.readable(accent, surfaceRgb, highContrast ? 7.0F : 4.5F);
		this.onAccent = Colors.contrast(accent, 0x16181A) >= Colors.contrast(accent, 0xFFFFFF) ? 0xFF16181A : 0xFFFFFFFF;
		this.accentSoft = Colors.withAlpha(accent, highContrast ? 0.45F : 0.22F);

		this.danger = Colors.readable(0xFFE5614F, surfaceRgb, 4.5F);
		this.warning = Colors.readable(0xFFF0B84B, surfaceRgb, 4.5F);
		this.positive = Colors.readable(0xFF7CC35B, surfaceRgb, 4.5F);

		int hudRgb = this.light || highContrast ? 0x111214 : theme.sunken;
		float hud = highContrast ? Math.max(0.85F, hudOpacity) : hudOpacity;
		this.hudFace = Colors.withAlpha(hudRgb, hud);
		this.hudFaceSelected = Colors.withAlpha(this.light ? 0x3A3B40 : theme.raised, Math.min(1.0F, hud + 0.24F));
		this.hudTrack = Colors.withAlpha(hudRgb, Math.max(0.55F, hud));
		this.hudEdge = highContrast ? 0x90FFFFFF : 0x1EFFFFFF;
		this.hudText = 0xFFF6F5F1;
		this.hudTextMuted = highContrast ? 0xFFE4E3DF : 0xFFC3C2BC;
	}

	public static Palette get() {
		return current;
	}

	/** Recomputes the tokens from the current settings. */
	public static void refresh() {
		current = new Palette(AshlarConfig.THEME.get(), AshlarConfig.ACCENT.get().color(), AshlarConfig.SURFACE_OPACITY.fraction(),
				AshlarConfig.HUD_OPACITY.fraction(), AshlarConfig.HIGH_CONTRAST.on());
	}
}
