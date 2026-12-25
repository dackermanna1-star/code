package dev.arcadecraft.sim;

import java.util.Map;

/** Pixel-art sprite authored as text rows; each character indexes the shared arcade palette. */
public final class Sprite {
	private static final Map<Character, Integer> PALETTE = Map.ofEntries(
			Map.entry('w', 0xFFFFFFFF), Map.entry('k', 0xFF101018), Map.entry('s', 0xFFB8C0CC),
			Map.entry('S', 0xFF6C7484), Map.entry('D', 0xFF3A4050), Map.entry('r', 0xFFFF4A4A),
			Map.entry('R', 0xFFA82038), Map.entry('g', 0xFF5BE05B), Map.entry('G', 0xFF2A8C3C),
			Map.entry('b', 0xFF4AA8FF), Map.entry('B', 0xFF2450B8), Map.entry('y', 0xFFFFE04A),
			Map.entry('Y', 0xFFD89820), Map.entry('o', 0xFFFF9030), Map.entry('O', 0xFFB85018),
			Map.entry('p', 0xFFE070FF), Map.entry('P', 0xFF7A30B8), Map.entry('c', 0xFF50F0F0),
			Map.entry('C', 0xFF1C8C98), Map.entry('n', 0xFFA06C40), Map.entry('N', 0xFF5C3A20),
			Map.entry('t', 0xFFF0C8A0), Map.entry('m', 0xFFFF7AB8));

	final int width;
	final int height;
	final int[] pixels;

	private Sprite(int width, int height, int[] pixels) {
		this.width = width;
		this.height = height;
		this.pixels = pixels;
	}

	public static Sprite of(String... rows) {
		int width = rows[0].length();
		int[] pixels = new int[width * rows.length];
		for (int y = 0; y < rows.length; y++) {
			if (rows[y].length() != width) {
				throw new IllegalArgumentException("Uneven sprite row: '" + rows[y] + "'");
			}
			for (int x = 0; x < width; x++) {
				char c = rows[y].charAt(x);
				if (c != '.' && c != ' ') {
					Integer color = PALETTE.get(c);
					if (color == null) {
						throw new IllegalArgumentException("Unknown palette entry '" + c + "'");
					}
					pixels[y * width + x] = color;
				}
			}
		}
		return new Sprite(width, rows.length, pixels);
	}

	public int width() {
		return width;
	}

	public int height() {
		return height;
	}
}
