package com.casinocraft.game.slot;

import java.util.List;

/**
 * Everything a finished spin paid.
 *
 * @param lineWins winning paylines
 * @param crowns   number of scatter crowns in view
 * @param payout   coins won, excluding the progressive jackpot
 * @param jackpot  whether the progressive jackpot was hit
 */
public record SlotOutcome(List<LineWin> lineWins, int crowns, long payout, boolean jackpot) {
	/**
	 * @param line   payline index
	 * @param symbol paying symbol
	 * @param count  consecutive symbols from the left
	 * @param payout coins won on this line
	 */
	public record LineWin(int line, SlotSymbol symbol, int count, long payout) {
	}

	public boolean isWin() {
		return this.payout > 0 || this.jackpot;
	}
}
