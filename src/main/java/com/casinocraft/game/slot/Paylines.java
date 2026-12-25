package com.casinocraft.game.slot;

/** The nine paylines. Each entry lists the row (0 = top, 2 = bottom) crossed on every reel. */
public final class Paylines {
	private static final int[][] LINES = {
		{1, 1, 1, 1, 1},
		{0, 0, 0, 0, 0},
		{2, 2, 2, 2, 2},
		{0, 1, 2, 1, 0},
		{2, 1, 0, 1, 2},
		{0, 0, 1, 2, 2},
		{2, 2, 1, 0, 0},
		{1, 0, 0, 0, 1},
		{1, 2, 2, 2, 1},
	};

	private static final int[] COLORS = {
		0xFFF7C948, 0xFFFF4D5E, 0xFF3FD0FF, 0xFF5CE65C, 0xFFFF8A3D, 0xFFB86BFF, 0xFFFF6BD0, 0xFF52FFC8, 0xFFFFFFFF
	};

	public static final int COUNT = LINES.length;

	private Paylines() {
	}

	public static int row(int line, int reel) {
		return LINES[line][reel];
	}

	/** Display colour (ARGB) of a payline. */
	public static int color(int line) {
		return COLORS[line];
	}
}
