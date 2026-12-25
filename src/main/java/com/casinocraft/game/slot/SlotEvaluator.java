package com.casinocraft.game.slot;

import java.util.ArrayList;
import java.util.List;

/** Scores a set of reel stops. Pure and deterministic, so client and server always agree on what a spin paid. */
public final class SlotEvaluator {
	private SlotEvaluator() {
	}

	public static SlotOutcome evaluate(int[] stops, int lines, long lineBet) {
		if (stops.length != SlotReels.REELS) {
			throw new IllegalArgumentException("Expected " + SlotReels.REELS + " stops, got " + stops.length);
		}

		List<SlotOutcome.LineWin> wins = new ArrayList<>();
		long payout = 0;
		SlotSymbol[] symbols = new SlotSymbol[SlotReels.REELS];
		for (int line = 0; line < lines; line++) {
			for (int reel = 0; reel < SlotReels.REELS; reel++) {
				symbols[reel] = SlotReels.visible(reel, stops[reel], Paylines.row(line, reel));
			}

			SlotOutcome.LineWin win = evaluateLine(line, symbols, lineBet);
			if (win != null) {
				wins.add(win);
				payout += win.payout();
			}
		}

		int crowns = countCrowns(stops);
		payout += SlotSymbol.CROWN.pay(crowns) * lineBet * lines;
		return new SlotOutcome(List.copyOf(wins), crowns, payout, crowns == SlotReels.REELS);
	}

	/**
	 * Best win on a single line, or {@code null}. Leading wilds may either pay as wilds or extend the first regular
	 * symbol behind them; whichever is worth more is used.
	 */
	static SlotOutcome.LineWin evaluateLine(int line, SlotSymbol[] symbols, long lineBet) {
		int wilds = 0;
		while (wilds < symbols.length && symbols[wilds] == SlotSymbol.WILD) {
			wilds++;
		}

		SlotSymbol best = SlotSymbol.WILD;
		int bestCount = wilds;
		if (wilds < symbols.length && symbols[wilds] != SlotSymbol.CROWN) {
			SlotSymbol symbol = symbols[wilds];
			int count = wilds;
			while (count < symbols.length && (symbols[count] == symbol || symbols[count] == SlotSymbol.WILD)) {
				count++;
			}

			if (symbol.pay(count) >= SlotSymbol.WILD.pay(wilds)) {
				best = symbol;
				bestCount = count;
			}
		}

		int pay = best.pay(bestCount);
		return pay == 0 ? null : new SlotOutcome.LineWin(line, best, bestCount, pay * lineBet);
	}

	public static int countCrowns(int[] stops) {
		int crowns = 0;
		for (int reel = 0; reel < SlotReels.REELS; reel++) {
			for (int row = 0; row < SlotReels.ROWS; row++) {
				if (SlotReels.visible(reel, stops[reel], row) == SlotSymbol.CROWN) {
					crowns++;
				}
			}
		}
		return crowns;
	}
}
