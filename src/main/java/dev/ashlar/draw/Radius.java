package dev.ashlar.draw;

import dev.ashlar.config.AshlarConfig;

/**
 * Corner sizes by role. Corners are cut in whole GUI pixels, which keeps surfaces on
 * Minecraft's pixel grid instead of introducing anti-aliased curves.
 */
public enum Radius {
	PANEL(0, 2, 4),
	CONTROL(0, 1, 2),
	SMALL(0, 1, 1),
	NONE(0, 0, 0);

	/** Horizontal inset of each corner row, outermost row first. */
	private static final int[][] INSETS = {{}, {1}, {2, 1}, {3, 1, 1}, {4, 2, 1, 1}};

	private final int[] byStyle;

	Radius(int square, int notched, int rounded) {
		this.byStyle = new int[] {square, notched, rounded};
	}

	int[] insets() {
		return INSETS[this.byStyle[AshlarConfig.CORNERS.get().ordinal()]];
	}

	/** Inset of the outermost row, i.e. how far straight edges must stay away from the corner. */
	public int size() {
		int[] insets = this.insets();
		return insets.length == 0 ? 0 : insets[0];
	}
}
