package dev.arcadecraft.sim;

/**
 * One frame of player input packed into an int: eight buttons plus two 12-bit analog axes
 * (used for the mallet cursor and basketball aim).
 */
public final class SimInput {
	public static final int LEFT = 1;
	public static final int RIGHT = 1 << 1;
	public static final int UP = 1 << 2;
	public static final int DOWN = 1 << 3;
	public static final int A = 1 << 4;
	public static final int B = 1 << 5;

	public static final int AXIS_MAX = 4095;
	private static final int BUTTON_MASK = 0xFF;

	private SimInput() {
	}

	/** Packs buttons with two axes given in {@code [0, 1]}. */
	public static int pack(int buttons, float x, float y) {
		return (buttons & BUTTON_MASK) | (quantize(x) << 8) | (quantize(y) << 20);
	}

	private static int quantize(float value) {
		if (!(value > 0)) {
			return 0;
		}
		return Math.min(AXIS_MAX, Math.round(value * AXIS_MAX));
	}

	public static int buttons(int input) {
		return input & BUTTON_MASK;
	}

	public static boolean held(int input, int button) {
		return (input & button) != 0;
	}

	public static float axisX(int input) {
		return ((input >>> 8) & AXIS_MAX) / (float) AXIS_MAX;
	}

	public static float axisY(int input) {
		return ((input >>> 20) & AXIS_MAX) / (float) AXIS_MAX;
	}
}
