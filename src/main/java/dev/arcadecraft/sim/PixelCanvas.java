package dev.arcadecraft.sim;

import java.util.Arrays;

/** Software ARGB framebuffer. Arcade screens draw into one of these and upload it as a texture. */
public final class PixelCanvas {
	private final int width;
	private final int height;
	private final int[] pixels;

	public PixelCanvas(int width, int height) {
		this.width = width;
		this.height = height;
		this.pixels = new int[width * height];
	}

	public int width() {
		return width;
	}

	public int height() {
		return height;
	}

	/** Backing ARGB pixels in row-major order. */
	public int[] pixels() {
		return pixels;
	}

	public void clear(int color) {
		Arrays.fill(pixels, color);
	}

	public void pixel(int x, int y, int color) {
		if (x >= 0 && y >= 0 && x < width && y < height) {
			pixels[y * width + x] = color;
		}
	}

	public int get(int x, int y) {
		return x >= 0 && y >= 0 && x < width && y < height ? pixels[y * width + x] : 0;
	}

	public void fill(int x, int y, int w, int h, int color) {
		int x0 = Math.max(0, x);
		int x1 = Math.min(width, x + w);
		int y1 = Math.min(height, y + h);
		for (int row = Math.max(0, y); row < y1; row++) {
			if (x0 < x1) {
				Arrays.fill(pixels, row * width + x0, row * width + x1, color);
			}
		}
	}

	public void outline(int x, int y, int w, int h, int color) {
		fill(x, y, w, 1, color);
		fill(x, y + h - 1, w, 1, color);
		fill(x, y, 1, h, color);
		fill(x + w - 1, y, 1, h, color);
	}

	/** Vertical gradient over the whole canvas width. */
	public void gradient(int y, int h, int top, int bottom) {
		for (int row = 0; row < h; row++) {
			fill(0, y + row, width, 1, mix(top, bottom, h <= 1 ? 0 : row / (float) (h - 1)));
		}
	}

	public void disc(int cx, int cy, int radius, int color) {
		for (int dy = -radius; dy <= radius; dy++) {
			for (int dx = -radius; dx <= radius; dx++) {
				if (dx * dx + dy * dy <= radius * radius + radius / 2) {
					pixel(cx + dx, cy + dy, color);
				}
			}
		}
	}

	public void sprite(Sprite sprite, int x, int y) {
		sprite(sprite, x, y, 0, 1);
	}

	/** Draws a sprite scaled by an integer factor; a non-zero tint replaces every opaque pixel. */
	public void sprite(Sprite sprite, int x, int y, int tint, int scale) {
		for (int sy = 0; sy < sprite.height; sy++) {
			for (int sx = 0; sx < sprite.width; sx++) {
				int color = sprite.pixels[sy * sprite.width + sx];
				if (color != 0) {
					if (scale == 1) {
						pixel(x + sx, y + sy, tint != 0 ? tint : color);
					} else {
						fill(x + sx * scale, y + sy * scale, scale, scale, tint != 0 ? tint : color);
					}
				}
			}
		}
	}

	public static int textWidth(String text, int scale) {
		return text.isEmpty() ? 0 : (text.length() * (PixelFont.WIDTH + 1) - 1) * scale;
	}

	public void text(String text, int x, int y, int color) {
		text(text, x, y, color, 1);
	}

	public void text(String text, int x, int y, int color, int scale) {
		int cursor = x;
		for (int i = 0; i < text.length(); i++) {
			for (int column = 0; column < PixelFont.WIDTH; column++) {
				int bits = PixelFont.column(text.charAt(i), column);
				for (int row = 0; row < PixelFont.HEIGHT; row++) {
					if ((bits >> row & 1) != 0) {
						fill(cursor + column * scale, y + row * scale, scale, scale, color);
					}
				}
			}
			cursor += (PixelFont.WIDTH + 1) * scale;
		}
	}

	public void textCentered(String text, int centerX, int y, int color, int scale) {
		text(text, centerX - textWidth(text, scale) / 2, y, color, scale);
	}

	/** Centered text with a one-pixel drop shadow, for titles over busy backgrounds. */
	public void title(String text, int centerX, int y, int color, int shadow, int scale) {
		textCentered(text, centerX + scale, y + scale, shadow, scale);
		textCentered(text, centerX, y, color, scale);
	}

	public void textRight(String text, int right, int y, int color) {
		text(text, right - textWidth(text, 1), y, color, 1);
	}

	/** Darkens every pixel; used behind overlays. */
	public void dim(float keep) {
		for (int i = 0; i < pixels.length; i++) {
			pixels[i] = mix(0xFF000000, pixels[i], keep);
		}
	}

	public static int mix(int from, int to, float t) {
		int r = lerp(from >> 16 & 255, to >> 16 & 255, t);
		int g = lerp(from >> 8 & 255, to >> 8 & 255, t);
		int b = lerp(from & 255, to & 255, t);
		return 0xFF000000 | r << 16 | g << 8 | b;
	}

	private static int lerp(int from, int to, float t) {
		return Math.clamp(Math.round(from + (to - from) * t), 0, 255);
	}

	/** Fully saturated colour wheel used for attract-mode text. {@code hue} wraps at 1. */
	public static int rainbow(float hue) {
		float h = (hue - (float) StrictMath.floor(hue)) * 6;
		int sector = (int) h;
		int up = Math.round((h - sector) * 255);
		int down = 255 - up;
		return switch (sector) {
			case 0 -> 0xFFFF0000 | up << 8;
			case 1 -> 0xFF00FF00 | down << 16;
			case 2 -> 0xFF00FF00 | up;
			case 3 -> 0xFF0000FF | down << 8;
			case 4 -> 0xFF0000FF | up << 16;
			default -> 0xFFFF0000 | down;
		};
	}
}
