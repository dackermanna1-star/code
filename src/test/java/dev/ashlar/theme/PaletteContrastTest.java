package dev.ashlar.theme;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.ashlar.config.AshlarConfig;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

/** Readability is a promise of the settings screen, so every combination it offers is checked. */
class PaletteContrastTest {
	@AfterEach
	void restoreDefaults() {
		AshlarConfig.THEME.reset();
		AshlarConfig.ACCENT.reset();
		AshlarConfig.CUSTOM_ACCENT.reset();
		AshlarConfig.HIGH_CONTRAST.reset();
		Palette.refresh();
	}

	@Test
	void textIsReadableInEveryThemeAndAccent() {
		for (boolean highContrast : new boolean[] {false, true}) {
			AshlarConfig.HIGH_CONTRAST.set(highContrast);

			for (ThemePreset theme : ThemePreset.values()) {
				for (Accent accent : Accent.values()) {
					AshlarConfig.THEME.set(theme);
					AshlarConfig.ACCENT.set(accent);
					Palette.refresh();
					Palette palette = Palette.get();
					String where = theme + "/" + accent + (highContrast ? "/high contrast" : "");
					atLeast(7.0F, palette.text, palette.surface, "text on panels, " + where);
					atLeast(5.0F, palette.text, palette.raisedHover, "text on hovered buttons, " + where);
					atLeast(highContrast ? 7.0F : 4.5F, palette.textMuted, palette.surface, "secondary text, " + where);
					atLeast(4.5F, palette.onAccent, palette.accent, "main button, " + where);
					atLeast(4.5F, palette.accentText, palette.surface, "accented text, " + where);
					atLeast(4.5F, palette.hudText, palette.hudFace, "HUD text, " + where);
				}
			}
		}
	}

	@Test
	void anyCustomAccentStaysReadable() {
		AshlarConfig.ACCENT.set(Accent.CUSTOM);

		for (int rgb : new int[] {0x000000, 0xFFFFFF, 0x808080, 0xFF0000, 0x0000FF, 0xFFFF00, 0x101010}) {
			AshlarConfig.CUSTOM_ACCENT.set(rgb);

			for (ThemePreset theme : ThemePreset.values()) {
				AshlarConfig.THEME.set(theme);
				Palette.refresh();
				Palette palette = Palette.get();
				String where = String.format("#%06x on %s", rgb, theme);
				atLeast(4.5F, palette.onAccent, palette.accent, "main button, " + where);
				atLeast(4.5F, palette.accentText, palette.surface, "accented text, " + where);
			}
		}
	}

	private static void atLeast(float ratio, int foreground, int background, String what) {
		float contrast = Colors.contrast(foreground, background);
		assertTrue(contrast >= ratio - 0.05F, () -> what + ": contrast " + contrast + " is below " + ratio);
	}

	@Test
	void mixingAndFading() {
		assertEquals(0xFF7F7F7F, Colors.mix(0xFF000000, 0xFFFEFEFE, 0.5F));
		assertEquals(0x80123456, Colors.withAlpha(0xFF123456, 0.5F));
		assertEquals(0x40123456, Colors.fade(0x80123456, 0.5F));
	}
}
