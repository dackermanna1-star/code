package com.casinocraft.game.slot;

import static com.casinocraft.game.slot.SlotSymbol.BAR;
import static com.casinocraft.game.slot.SlotSymbol.BELL;
import static com.casinocraft.game.slot.SlotSymbol.CHERRY;
import static com.casinocraft.game.slot.SlotSymbol.CROWN;
import static com.casinocraft.game.slot.SlotSymbol.DIAMOND;
import static com.casinocraft.game.slot.SlotSymbol.LEMON;
import static com.casinocraft.game.slot.SlotSymbol.ORANGE;
import static com.casinocraft.game.slot.SlotSymbol.PLUM;
import static com.casinocraft.game.slot.SlotSymbol.SEVEN;
import static com.casinocraft.game.slot.SlotSymbol.WILD;

/**
 * The five physical reel strips. A spin picks one stop per reel, each with equal probability, exactly like a mechanical
 * machine: the odds are fully determined by how often a symbol is printed on a strip.
 */
public final class SlotReels {
	public static final int REELS = 5;
	public static final int ROWS = 3;
	public static final int STOPS = 24;

	private static final SlotSymbol[][] STRIPS = {
		{CHERRY, LEMON, SEVEN, ORANGE, PLUM, CHERRY, BELL, LEMON, CROWN, ORANGE, BAR, CHERRY,
			PLUM, LEMON, WILD, ORANGE, BELL, CHERRY, SEVEN, LEMON, PLUM, DIAMOND, ORANGE, BAR},
		{LEMON, CHERRY, BAR, PLUM, ORANGE, LEMON, WILD, CHERRY, BELL, ORANGE, SEVEN, LEMON,
			PLUM, CROWN, CHERRY, BAR, ORANGE, LEMON, BELL, PLUM, CHERRY, DIAMOND, ORANGE, PLUM},
		{ORANGE, PLUM, LEMON, BELL, CHERRY, ORANGE, CROWN, PLUM, LEMON, SEVEN, CHERRY, BAR,
			ORANGE, LEMON, PLUM, WILD, CHERRY, BELL, LEMON, ORANGE, DIAMOND, PLUM, CHERRY, BAR},
		{PLUM, ORANGE, BELL, LEMON, CHERRY, WILD, PLUM, BAR, ORANGE, LEMON, CROWN, CHERRY,
			PLUM, SEVEN, ORANGE, LEMON, BELL, CHERRY, PLUM, DIAMOND, LEMON, ORANGE, BAR, CHERRY},
		{BELL, LEMON, PLUM, CHERRY, ORANGE, BAR, LEMON, CROWN, PLUM, CHERRY, SEVEN, ORANGE,
			LEMON, BELL, PLUM, CHERRY, WILD, ORANGE, LEMON, DIAMOND, PLUM, CHERRY, BAR, ORANGE},
	};

	private SlotReels() {
	}

	/** Symbol printed at {@code stop} of {@code reel}; any integer stop is accepted and wrapped around the strip. */
	public static SlotSymbol symbolAt(int reel, int stop) {
		return STRIPS[reel][Math.floorMod(stop, STOPS)];
	}

	/** Symbol visible in {@code row} (0 = top) when {@code reel} rests with {@code stop} on its centre row. */
	public static SlotSymbol visible(int reel, int stop, int row) {
		return symbolAt(reel, stop + row - 1);
	}

	public static int count(int reel, SlotSymbol symbol) {
		int count = 0;
		for (SlotSymbol candidate : STRIPS[reel]) {
			if (candidate == symbol) {
				count++;
			}
		}
		return count;
	}
}
