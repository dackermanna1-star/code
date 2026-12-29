package dev.ashlar.draw;

import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;

/**
 * Makes the game's hard-coded text colours legible on themed surfaces.
 *
 * <p>Vanilla assumes light-grey panels and dark backdrops and writes dark grey or white text
 * accordingly. Instead of patching dozens of screens, text drawn while a tone is active is
 * translated: greys map to the theme's text ramp, meaningful colours are kept and only nudged
 * when their contrast would be too low.
 */
public final class TextTone {
	public enum Mode {
		/** Leave colours alone. */
		OFF,
		/** Text on a themed panel or backdrop. */
		PANEL,
		/** Text on an always-dark surface such as a tooltip or toast. */
		DARK
	}

	// Enchanting table names, designed for a tan background.
	private static final int ENCHANT_NAME = 0x685E4A;
	private static final int ENCHANT_NAME_DISABLED = 0x342F25;
	private static final int ENCHANT_NAME_HOVERED = 0xFFFF80;

	/** Pure yellow, used for the titles of advancement and system pop-ups. */
	private static final int TOAST_TITLE = 0xFFFF00;

	/** Pure green, used for the description of an advancement. */
	private static final int ADVANCEMENT_DESCRIPTION = 0x00FF00;

	private static final float MIN_CONTRAST = 3.6F;

	private static Mode mode = Mode.OFF;
	private static int lastInput;
	private static int lastOutput;

	private TextTone() {
	}

	/** Activates a tone and returns the previous one for {@link #restore}. */
	public static Mode use(Mode next) {
		Mode previous = mode;
		restore(next);
		return previous;
	}

	public static void restore(Mode previous) {
		if (mode != previous) {
			mode = previous;
			lastInput = 0;
			lastOutput = 0;
		}
	}

	public static Mode mode() {
		return mode;
	}

	/** Must be called when the theme changes. */
	public static void forget() {
		lastInput = 0;
		lastOutput = 0;
	}

	/** Runs once per glyph; consecutive glyphs share a colour, so one remembered result is enough. */
	public static int adapt(int argb) {
		if (mode == Mode.OFF) {
			return argb;
		}

		if (argb != lastInput) {
			lastOutput = argb & 0xFF000000 | (mode == Mode.PANEL ? onPanel(argb & 0xFFFFFF) : onDark(argb & 0xFFFFFF)) & 0xFFFFFF;
			lastInput = argb;
		}

		return lastOutput;
	}

	private static int onPanel(int rgb) {
		Palette palette = Palette.get();

		switch (rgb) {
			case ENCHANT_NAME:
				return palette.textMuted;
			case ENCHANT_NAME_DISABLED:
				return palette.textFaint;
			case ENCHANT_NAME_HOVERED:
				return palette.accentText;
			default:
				break;
		}

		if (isThemeColor(rgb, palette)) {
			return rgb;
		}

		if (Colors.isNeutral(rgb)) {
			int value = rgb & 0xFF;
			return value >= 0x70 && value <= 0xB0 ? palette.textMuted : palette.text;
		}

		return ensureContrast(rgb, palette.surface);
	}

	private static int onDark(int rgb) {
		Palette palette = Palette.get();

		if (rgb == TOAST_TITLE) {
			return 0xF5D76E;
		} else if (rgb == ADVANCEMENT_DESCRIPTION) {
			return 0xA9CF86;
		}

		if (Colors.isNeutral(rgb) && (rgb & 0xFF) < 0x70) {
			return (rgb & 0xFF) < 0x20 ? palette.hudText : 0x8E8E8A;
		}

		return ensureContrast(rgb, 0x17181B);
	}

	private static int ensureContrast(int rgb, int background) {
		return Colors.contrast(rgb, background) >= MIN_CONTRAST ? rgb : Colors.readable(rgb, background, MIN_CONTRAST);
	}

	/** Our own components already use palette tokens; those must pass through unchanged. */
	private static boolean isThemeColor(int rgb, Palette palette) {
		return rgb == (palette.textFaint & 0xFFFFFF) || rgb == (palette.textMuted & 0xFFFFFF) || rgb == (palette.text & 0xFFFFFF)
				|| rgb == (palette.onAccent & 0xFFFFFF) || rgb == (palette.accent & 0xFFFFFF);
	}
}
