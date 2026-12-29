package dev.ashlar.skin;

import dev.ashlar.draw.Canvas;

/** Draws a themed replacement for a stand-alone GUI texture such as a container background. */
@FunctionalInterface
public interface TexturePainter {
	/** @return false to let the game draw its own texture after all */
	boolean paint(Canvas canvas, int x, int y, float u, float v, int width, int height);

	/** Convenience for textures that are always one plain area. */
	static TexturePainter area(SpritePainter painter) {
		return (canvas, x, y, u, v, width, height) -> {
			painter.paint(canvas, x, y, width, height);
			return true;
		};
	}
}
