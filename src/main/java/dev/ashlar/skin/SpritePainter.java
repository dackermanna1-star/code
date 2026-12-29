package dev.ashlar.skin;

import dev.ashlar.draw.Canvas;

/** Draws a themed replacement for one of the game's GUI sprites, at the place the game asked for. */
@FunctionalInterface
public interface SpritePainter {
	void paint(Canvas canvas, int x, int y, int width, int height);

	/**
	 * Draws part of a sprite, which vanilla uses for progress indicators.
	 *
	 * @param x the left edge of the visible part, not of the whole sprite
	 * @param u the offset of the visible part inside the sprite
	 */
	default void paintPart(Canvas canvas, int spriteWidth, int spriteHeight, int u, int v, int x, int y, int width, int height) {
		this.paint(canvas, x, y, width, height);
	}
}
