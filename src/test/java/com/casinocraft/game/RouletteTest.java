package com.casinocraft.game;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.casinocraft.game.roulette.BallPath;
import com.casinocraft.game.roulette.RouletteBet;
import com.casinocraft.game.roulette.RouletteWheel;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class RouletteTest {
	@Test
	void wheelContainsEveryNumberOnceInAlternatingColors() {
		assertEquals(37, IntStream.range(0, RouletteWheel.POCKETS).map(RouletteWheel::numberAt).distinct().count());
		assertEquals(18, IntStream.rangeClosed(0, 36).filter(RouletteWheel::isRed).count());
		assertEquals(18, IntStream.rangeClosed(0, 36).filter(RouletteWheel::isBlack).count());
		for (int pocket = 1; pocket < 36; pocket++) {
			assertNotEquals(RouletteWheel.isRed(RouletteWheel.numberAt(pocket)), RouletteWheel.isRed(RouletteWheel.numberAt(pocket + 1)));
		}
		for (int number = 0; number <= 36; number++) {
			assertEquals(number, RouletteWheel.numberAt(RouletteWheel.pocketOf(number)));
		}
	}

	/** On a single-zero wheel every bet returns exactly 36/37 of its stake in the long run. */
	@Test
	void everyBetHasTheEuropeanHouseEdge() {
		for (int spot = 0; spot < RouletteBet.COUNT; spot++) {
			long returned = 0;
			for (int number = 0; number < RouletteWheel.POCKETS; number++) {
				returned += RouletteBet.payout(spot, 10, number);
			}
			assertEquals(360, returned, "spot " + spot);
		}
	}

	@Test
	void outsideBetsCoverTheRightNumbers() {
		assertTrue(RouletteBet.wins(RouletteBet.RED, 1));
		assertTrue(RouletteBet.wins(RouletteBet.BLACK, 17));
		assertTrue(RouletteBet.wins(RouletteBet.ODD, 17));
		assertTrue(RouletteBet.wins(RouletteBet.LOW, 18));
		assertTrue(RouletteBet.wins(RouletteBet.HIGH, 19));
		assertTrue(RouletteBet.wins(RouletteBet.DOZEN_1 + 2, 25));
		assertTrue(RouletteBet.wins(RouletteBet.COLUMN_1 + 2, 36));
		assertFalse(RouletteBet.wins(RouletteBet.EVEN, 0));
		assertFalse(RouletteBet.wins(RouletteBet.LOW, 0));
	}

	@Test
	void payoutsAddUpOverSeveralBets() {
		long[] stakes = new long[RouletteBet.COUNT];
		stakes[17] = 5;
		stakes[RouletteBet.BLACK] = 10;
		stakes[RouletteBet.DOZEN_1] = 20;
		assertEquals(5 * 36 + 10 * 2, RouletteBet.payout(stakes, 17));
		assertEquals(0, RouletteBet.payout(stakes, 0));
	}

	@Test
	void ballAlwaysEndsInTheDrawnPocketAndNeverTeleports() {
		for (int number = 0; number < RouletteWheel.POCKETS; number++) {
			for (long seed = 0; seed < 40; seed++) {
				BallPath path = new BallPath(number, seed);
				BallPath.Sample previous = path.sample(0);
				for (int tick = 1; tick <= BallPath.DURATION; tick++) {
					BallPath.Sample sample = path.sample(tick);
					assertTrue(Math.abs(sample.angle() - previous.angle()) < 1.1, "angle jumped at tick " + tick);
					assertTrue(Math.abs(sample.radius() - previous.radius()) < 0.06, "radius jumped at tick " + tick);
					assertTrue(sample.height() >= -1.0E-9 && sample.height() < 0.2, "height " + sample.height());
					previous = sample;
				}
				assertEquals(RouletteWheel.pocketOf(number) * RouletteWheel.POCKET_ANGLE, previous.angle(), 1.0E-9);
				assertEquals(BallPath.POCKET_RADIUS, previous.radius(), 1.0E-9);
				assertEquals(0, previous.height(), 1.0E-9);
			}
		}
	}

	@Test
	void ballStrikesTheWheelSeveralTimes() {
		long strikes = IntStream.rangeClosed(1, BallPath.DURATION).filter(tick -> BallPath.impact(tick - 1, tick) > 0).count();
		assertTrue(strikes >= 5 && strikes <= 8, "strikes: " + strikes);
	}
}
