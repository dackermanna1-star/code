package dev.ashlar.hud;

import java.util.Locale;

import org.jspecify.annotations.Nullable;

/**
 * The point of the screen a moved HUD part is attached to. Parts keep their distance to it, so a
 * layout made in a small window still makes sense in fullscreen or at another GUI scale.
 */
public enum Anchor {
	TOP_LEFT, TOP, TOP_RIGHT,
	LEFT, CENTER, RIGHT,
	BOTTOM_LEFT, BOTTOM, BOTTOM_RIGHT;

	private static final Anchor[] VALUES = values();

	/** 0 = left edge, 0.5 = middle, 1 = right edge. */
	public float horizontal() {
		return this.ordinal() % 3 / 2.0F;
	}

	/** 0 = top edge, 0.5 = middle, 1 = bottom edge. */
	public float vertical() {
		return this.ordinal() / 3 / 2.0F;
	}

	/** The anchor whose third of the screen contains the given point. */
	public static Anchor nearest(float x, float y, float screenWidth, float screenHeight) {
		return VALUES[third(y / screenHeight) * 3 + third(x / screenWidth)];
	}

	private static int third(float fraction) {
		return fraction < 1.0F / 3.0F ? 0 : fraction > 2.0F / 3.0F ? 2 : 1;
	}

	public String id() {
		return this.name().toLowerCase(Locale.ROOT);
	}

	static @Nullable Anchor byId(String id) {
		for (Anchor anchor : VALUES) {
			if (anchor.id().equals(id)) {
				return anchor;
			}
		}

		return null;
	}
}
