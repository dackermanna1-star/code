package net.alicemod.client.ui;

import java.util.HashMap;
import java.util.Map;
import net.alicemod.AliceMod;
import net.alicemod.client.ClientConfig;
import net.alicemod.client.mixin.FontAccessor;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GlyphSource;
import net.minecraft.client.gui.font.glyphs.EffectGlyph;
import net.minecraft.network.chat.FontDescription;

/**
 * The smooth typeface of the dialogue window. There is one font definition per interface scale, each
 * rasterised at exactly the size it is shown at, so letters stay crisp.
 */
final class UiFont {
	private static final int LARGEST_SCALE = 8;
	private static final Map<String, Font> FONTS = new HashMap<>();

	private UiFont() {
	}

	static Font text() {
		return get("text");
	}

	static Font bold() {
		return get("bold");
	}

	private static Font get(String kind) {
		Minecraft minecraft = Minecraft.getInstance();
		if (ClientConfig.get().minecraftFont) {
			return minecraft.font;
		}
		int scale = Math.clamp(minecraft.getWindow().getGuiScale(), 1, LARGEST_SCALE);
		return FONTS.computeIfAbsent(kind + "_" + scale, name -> new Font(new Provider(((FontAccessor) minecraft.font).alice$provider(), new FontDescription.Resource(AliceMod.id(name)))));
	}

	/** Lends Minecraft's glyphs a different default font, so that ordinary text widgets use it too. */
	private record Provider(Font.Provider minecraft, FontDescription replacement) implements Font.Provider {
		@Override
		public GlyphSource glyphs(FontDescription description) {
			return this.minecraft.glyphs(description.equals(FontDescription.DEFAULT) ? this.replacement : description);
		}

		@Override
		public EffectGlyph effect() {
			return this.minecraft.effect();
		}
	}
}
