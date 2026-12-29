package dev.ashlar.draw;

import java.util.Locale;

import dev.ashlar.Ashlar;
import dev.ashlar.config.AshlarConfig;
import dev.ashlar.config.Choices.Typeface;
import net.minecraft.client.Minecraft;
import net.minecraft.network.chat.FontDescription;
import net.minecraft.network.chat.Style;

/**
 * Chooses the interface typeface, and confines it to the interface.
 *
 * <p>Glyph textures are sampled without filtering, so a TrueType font is only sharp when its
 * oversampling equals the GUI scale. The resource pack therefore holds one font per typeface, role
 * and scale, and this class picks the match. See {@code tools/build_fonts.py}.
 *
 * <p>While a {@linkplain #push() scope} is open, text that asks for the default font gets the
 * interface font instead. Signs, books, chat and text with an explicit font are never touched,
 * because their layout (line breaks, page contents, server-side glyph tricks) depends on the
 * original metrics.
 */
public final class UiFont {
	private static final int MAX_SCALE = 10;

	/** Text sizes of the design system. */
	public enum Role {
		BODY,
		SMALL,
		DISPLAY;

		/** Stands for this role in a text style; resolved to the right size when glyphs are looked up. */
		private final FontDescription marker = new FontDescription.Resource(Ashlar.id(this.name().toLowerCase(Locale.ROOT)));
		private final Style style = Style.EMPTY.withFont(this.marker);
		private final FontDescription[] block = this.scales("block");
		private final FontDescription[] smooth = this.scales("smooth");

		private FontDescription[] scales(String typeface) {
			FontDescription[] scales = new FontDescription[MAX_SCALE + 1];

			for (int scale = 1; scale <= MAX_SCALE; scale++) {
				scales[scale] = new FontDescription.Resource(Ashlar.id(typeface + "/" + this.name().toLowerCase(Locale.ROOT) + "_" + scale));
			}

			return scales;
		}
	}

	private static final Role[] ROLES = Role.values();

	private static int depth;
	private static float elementScale = 1.0F;

	private UiFont() {
	}

	public static void push() {
		depth++;
	}

	public static void pop() {
		depth = Math.max(0, depth - 1);
	}

	/** Suspends the scope, e.g. around chat; hand the result to {@link #resume}. */
	public static int suspend() {
		int saved = depth;
		depth = 0;
		return saved;
	}

	public static void resume(int saved) {
		depth = saved;
	}

	/** Tells the font about an extra scale applied through the pose, so that glyphs stay sharp. */
	public static void setElementScale(float scale) {
		elementScale = scale;
	}

	private static boolean replacesGameFont() {
		return !AshlarConfig.TYPEFACE.is(Typeface.MINECRAFT) && !Minecraft.getInstance().options.forceUnicodeFont().get();
	}

	/**
	 * Called for every run of text; has to stay trivial.
	 *
	 * <p>Compares by identity on purpose: text that names the default font explicitly (as servers
	 * do for alignment) keeps it.
	 */
	public static FontDescription redirect(FontDescription requested) {
		if (requested == FontDescription.DEFAULT) {
			return depth > 0 && Minecraft.getInstance().isSameThread() && replacesGameFont() ? sized(Role.BODY) : requested;
		}

		for (Role role : ROLES) {
			if (requested == role.marker) {
				return replacesGameFont() ? sized(role) : FontDescription.DEFAULT;
			}
		}

		return requested;
	}

	private static FontDescription sized(Role role) {
		FontDescription[] scales = AshlarConfig.TYPEFACE.is(Typeface.SMOOTH) ? role.smooth : role.block;
		return scales[bestScale(Minecraft.getInstance().getWindow().getGuiScale() * elementScale)];
	}

	/** A text style for the given role. It stays valid when the GUI scale or typeface changes. */
	public static Style style(Role role) {
		return role.style;
	}

	/** An exact match, or for huge scales the largest font that divides it evenly. */
	static int bestScale(float wanted) {
		int scale = Math.max(1, Math.round(wanted));

		if (scale <= MAX_SCALE) {
			return scale;
		}

		for (int candidate = MAX_SCALE; candidate > MAX_SCALE / 2; candidate--) {
			if (scale % candidate == 0) {
				return candidate;
			}
		}

		return MAX_SCALE;
	}
}
