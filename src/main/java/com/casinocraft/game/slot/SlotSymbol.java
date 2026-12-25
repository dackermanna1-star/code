package com.casinocraft.game.slot;

/**
 * The symbols printed on the reels.
 *
 * <p>{@code pays} is the multiplier applied to the <em>line bet</em> for 2, 3, 4 and 5 matching symbols counted from
 * the leftmost reel. {@link #CROWN} is a scatter: it ignores paylines and pays on the <em>total bet</em>.
 */
public enum SlotSymbol {
	CHERRY(2, 5, 15, 50),
	LEMON(0, 5, 20, 60),
	ORANGE(0, 8, 25, 80),
	PLUM(0, 10, 30, 100),
	BELL(0, 25, 75, 250),
	BAR(0, 35, 125, 500),
	SEVEN(0, 60, 250, 1000),
	DIAMOND(0, 100, 500, 2500),
	/** Substitutes for every symbol except {@link #CROWN}. */
	WILD(0, 100, 500, 2500),
	/** Scatter. Five in view win the progressive jackpot. */
	CROWN(0, 5, 50, 0);

	private static final SlotSymbol[] VALUES = values();

	private final int[] pays;

	SlotSymbol(int two, int three, int four, int five) {
		this.pays = new int[] {0, 0, two, three, four, five};
	}

	public int pay(int count) {
		return this.pays[count];
	}

	public static SlotSymbol byIndex(int index) {
		return VALUES[index];
	}

	public static int count() {
		return VALUES.length;
	}
}
