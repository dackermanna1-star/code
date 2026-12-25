package com.casinocraft.game.roulette;

/** Layout of a single-zero (European) wheel. */
public final class RouletteWheel {
	public static final int POCKETS = 37;
	public static final double POCKET_ANGLE = 2 * Math.PI / POCKETS;

	/** Numbers in clockwise order, starting with the zero. */
	private static final int[] ORDER = {
		0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
		5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26
	};

	private static final int[] POCKET_OF_NUMBER = new int[POCKETS];
	private static final long RED_MASK = maskOf(1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36);

	static {
		for (int pocket = 0; pocket < POCKETS; pocket++) {
			POCKET_OF_NUMBER[ORDER[pocket]] = pocket;
		}
	}

	private RouletteWheel() {
	}

	private static long maskOf(int... numbers) {
		long mask = 0;
		for (int number : numbers) {
			mask |= 1L << number;
		}
		return mask;
	}

	public static int numberAt(int pocket) {
		return ORDER[Math.floorMod(pocket, POCKETS)];
	}

	public static int pocketOf(int number) {
		return POCKET_OF_NUMBER[number];
	}

	public static boolean isRed(int number) {
		return (RED_MASK >> number & 1) != 0;
	}

	public static boolean isBlack(int number) {
		return number != 0 && !isRed(number);
	}
}
