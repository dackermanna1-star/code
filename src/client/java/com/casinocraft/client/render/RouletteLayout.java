package com.casinocraft.client.render;

import com.casinocraft.game.roulette.RouletteBet;

/** Where every bet spot is printed on the felt. Shared by the renderer and by the interface, which picks spots with the mouse. */
public final class RouletteLayout {
	/** The layout in the table's frame: pixels from the left edge and the front of the machine. */
	public static final double LEFT = 31;
	public static final double WIDTH = 14;
	public static final double FRONT = 2.5;
	public static final double DEPTH = 27;
	/** Height of the printed surface above the floor. */
	public static final double HEIGHT = 13.06;

	private static final double NUMBERS_X = 4.75;
	private static final double COLUMN_WIDTH = 3;
	private static final double ROWS_Y = 2.2;
	private static final double ROW_HEIGHT = 1.88;

	/** Rectangle on the felt: {@code x} to the right and {@code z} away from the player, in machine pixels. */
	public record Spot(double x0, double z0, double x1, double z1) {
		public double centerX() {
			return (this.x0 + this.x1) / 2;
		}

		public double centerZ() {
			return (this.z0 + this.z1) / 2;
		}

		boolean contains(double x, double z) {
			return x >= this.x0 && x < this.x1 && z >= this.z0 && z < this.z1;
		}
	}

	private static final Spot[] SPOTS = new Spot[RouletteBet.COUNT];

	static {
		put(0, NUMBERS_X, 0.3, NUMBERS_X + 3 * COLUMN_WIDTH, ROWS_Y);
		for (int number = 1; number <= 36; number++) {
			int row = (number - 1) / 3;
			double x = NUMBERS_X + (number - 1) % 3 * COLUMN_WIDTH;
			double y = ROWS_Y + row * ROW_HEIGHT;
			put(number, x, y, x + COLUMN_WIDTH, y + ROW_HEIGHT);
		}
		for (int i = 0; i < 3; i++) {
			put(RouletteBet.DOZEN_1 + i, 2.55, ROWS_Y + i * 4 * ROW_HEIGHT, NUMBERS_X, ROWS_Y + (i + 1) * 4 * ROW_HEIGHT);
			double x = NUMBERS_X + i * COLUMN_WIDTH;
			put(RouletteBet.COLUMN_1 + i, x, ROWS_Y + 12 * ROW_HEIGHT, x + COLUMN_WIDTH, ROWS_Y + 12 * ROW_HEIGHT + 1.9);
		}
		for (int i = 0; i < 6; i++) {
			put(RouletteBet.LOW + i, 0.35, ROWS_Y + i * 2 * ROW_HEIGHT, 2.55, ROWS_Y + (i + 1) * 2 * ROW_HEIGHT);
		}
	}

	private RouletteLayout() {
	}

	/** Takes coordinates as printed: from the top left corner of the layout, which is the far left corner on the table. */
	private static void put(int spot, double x0, double y0, double x1, double y1) {
		SPOTS[spot] = new Spot(LEFT + x0, FRONT + DEPTH - y1, LEFT + x1, FRONT + DEPTH - y0);
	}

	public static Spot spot(int spot) {
		return SPOTS[spot];
	}

	/** Bet spot at a point of the table in machine space, or -1. */
	public static int spotAt(double u, double w) {
		for (int spot = 0; spot < SPOTS.length; spot++) {
			if (SPOTS[spot].contains(u, w)) {
				return spot;
			}
		}
		return -1;
	}
}
