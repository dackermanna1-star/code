package com.casinocraft.game;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.casinocraft.game.slot.Paylines;
import com.casinocraft.game.slot.ReelMotion;
import com.casinocraft.game.slot.SlotEvaluator;
import com.casinocraft.game.slot.SlotOutcome;
import com.casinocraft.game.slot.SlotReels;
import com.casinocraft.game.slot.SlotSymbol;
import java.util.HashSet;
import java.util.Set;
import java.util.SplittableRandom;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class SlotTest {
	private static final long SPINS = (long) Math.pow(SlotReels.STOPS, SlotReels.REELS);

	private record Totals(long payout, long hits, long jackpots) {
		Totals plus(Totals other) {
			return new Totals(this.payout + other.payout, this.hits + other.hits, this.jackpots + other.jackpots);
		}
	}

	/** Every line crosses every reel once, so one line has exactly the same odds as nine. */
	private static Totals playEveryPossibleSpin() {
		return IntStream.range(0, SlotReels.STOPS).parallel().mapToObj(first -> {
			int[] stops = new int[SlotReels.REELS];
			stops[0] = first;
			long payout = 0;
			long hits = 0;
			long jackpots = 0;
			for (int rest = 0; rest < SPINS / SlotReels.STOPS; rest++) {
				int digits = rest;
				for (int reel = 1; reel < SlotReels.REELS; reel++) {
					stops[reel] = digits % SlotReels.STOPS;
					digits /= SlotReels.STOPS;
				}
				SlotOutcome outcome = SlotEvaluator.evaluate(stops, 1, 1);
				payout += outcome.payout();
				hits += outcome.isWin() ? 1 : 0;
				jackpots += outcome.jackpot() ? 1 : 0;
			}
			return new Totals(payout, hits, jackpots);
		}).reduce(new Totals(0, 0, 0), Totals::plus);
	}

	@Test
	void returnToPlayerIsThatOfARealMachine() {
		Totals totals = playEveryPossibleSpin();
		double returned = (double) totals.payout() / SPINS;
		assertTrue(returned > 0.90 && returned < 0.94, "return to player was " + returned);
		assertEquals(32768, SPINS / totals.jackpots(), "spins per jackpot");
	}

	private static int findStop(int reel, SlotSymbol symbol) {
		return IntStream.range(0, SlotReels.STOPS).filter(stop -> SlotReels.symbolAt(reel, stop) == symbol).findFirst().orElseThrow();
	}

	private static int[] centerRow(SlotSymbol... symbols) {
		return IntStream.range(0, SlotReels.REELS).map(reel -> findStop(reel, symbols[reel])).toArray();
	}

	@Test
	void fiveSevensOnTheCenterLinePayTheTopRegularPrize() {
		SlotOutcome outcome = SlotEvaluator.evaluate(centerRow(SlotSymbol.SEVEN, SlotSymbol.SEVEN, SlotSymbol.SEVEN, SlotSymbol.SEVEN, SlotSymbol.SEVEN), 1, 5);
		assertEquals(1, outcome.lineWins().size());
		assertEquals(SlotSymbol.SEVEN.pay(5) * 5L, outcome.payout());
		assertFalse(outcome.jackpot());
	}

	@Test
	void wildsReplaceSymbolsButOnlyFromTheLeft() {
		SlotOutcome extended = SlotEvaluator.evaluate(centerRow(SlotSymbol.WILD, SlotSymbol.BELL, SlotSymbol.WILD, SlotSymbol.BELL, SlotSymbol.LEMON), 1, 1);
		assertEquals(SlotSymbol.BELL.pay(4), extended.payout());
		SlotOutcome interrupted = SlotEvaluator.evaluate(centerRow(SlotSymbol.LEMON, SlotSymbol.BELL, SlotSymbol.BELL, SlotSymbol.BELL, SlotSymbol.BELL), 1, 1);
		assertEquals(0, interrupted.payout());
	}

	@Test
	void leadingWildsPayWhateverIsWorthMore() {
		// Four wilds alone are worth more than five cherries.
		SlotOutcome outcome = SlotEvaluator.evaluate(centerRow(SlotSymbol.WILD, SlotSymbol.WILD, SlotSymbol.WILD, SlotSymbol.WILD, SlotSymbol.CHERRY), 1, 1);
		assertEquals(SlotSymbol.WILD, outcome.lineWins().getFirst().symbol());
		assertEquals(SlotSymbol.WILD.pay(4), outcome.payout());
	}

	@Test
	void crownsPayAnywhereOnTheTotalBet() {
		int[] stops = centerRow(SlotSymbol.CROWN, SlotSymbol.CROWN, SlotSymbol.CROWN, SlotSymbol.CROWN, SlotSymbol.CROWN);
		// Move the crowns out of the centre row.
		stops[0]++;
		stops[2]--;
		SlotOutcome outcome = SlotEvaluator.evaluate(stops, Paylines.COUNT, 2);
		assertTrue(outcome.jackpot());
		assertEquals(5, outcome.crowns());
		stops[4] += 5;
		SlotOutcome four = SlotEvaluator.evaluate(stops, Paylines.COUNT, 2);
		assertEquals(4, four.crowns());
		assertTrue(four.payout() >= SlotSymbol.CROWN.pay(4) * 2L * Paylines.COUNT);
	}

	@Test
	void paylinesAreDistinct() {
		Set<String> seen = new HashSet<>();
		for (int line = 0; line < Paylines.COUNT; line++) {
			StringBuilder rows = new StringBuilder();
			for (int reel = 0; reel < SlotReels.REELS; reel++) {
				rows.append(Paylines.row(line, reel));
			}
			assertTrue(seen.add(rows.toString()), "duplicate line " + rows);
		}
	}

	@Test
	void reelsStopOnTheDrawnSymbolWithoutJumping() {
		SplittableRandom random = new SplittableRandom(7);
		for (int spin = 0; spin < 500; spin++) {
			int[] stops = random.ints(SlotReels.REELS, 0, SlotReels.STOPS).toArray();
			for (int reel = 0; reel < SlotReels.REELS; reel++) {
				int from = random.nextInt(SlotReels.STOPS);
				int stopTick = ReelMotion.stopTick(reel, stops);
				double previous = ReelMotion.position(from, stops[reel], stopTick, 0);
				assertEquals(from, previous);
				for (int tick = 1; tick <= stopTick; tick++) {
					double position = ReelMotion.position(from, stops[reel], stopTick, tick);
					boolean wrapped = tick == stopTick;
					double moved = wrapped ? Math.IEEEremainder(previous - position, SlotReels.STOPS) : previous - position;
					assertTrue(moved > -1.0E-9 && moved < 1.3, "moved " + moved + " symbols in tick " + tick);
					previous = position;
				}
				assertEquals(stops[reel], ReelMotion.position(from, stops[reel], stopTick, ReelMotion.duration(stops) + 10));
			}
		}
	}
}
