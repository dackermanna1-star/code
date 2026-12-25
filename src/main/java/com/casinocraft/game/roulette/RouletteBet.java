package com.casinocraft.game.roulette;

/**
 * Every spot on the betting layout, addressed by a compact index so bets can be stored in plain arrays.
 *
 * <ul>
 *   <li>0–36: straight-up numbers</li>
 *   <li>37–39: first, second and third dozen</li>
 *   <li>40–42: columns (1, 4, 7… / 2, 5, 8… / 3, 6, 9…)</li>
 *   <li>43–48: 1–18, even, red, black, odd, 19–36</li>
 * </ul>
 */
public final class RouletteBet {
	public static final int DOZEN_1 = 37;
	public static final int COLUMN_1 = 40;
	public static final int LOW = 43;
	public static final int EVEN = 44;
	public static final int RED = 45;
	public static final int BLACK = 46;
	public static final int ODD = 47;
	public static final int HIGH = 48;
	public static final int COUNT = 49;

	private RouletteBet() {
	}

	public static boolean isValid(int spot) {
		return spot >= 0 && spot < COUNT;
	}

	public static boolean isStraight(int spot) {
		return spot < DOZEN_1;
	}

	/** Winnings per coin staked, excluding the returned stake (35 means "35 to 1"). */
	public static int odds(int spot) {
		if (isStraight(spot)) {
			return 35;
		}
		return spot < LOW ? 2 : 1;
	}

	/** Whether a bet on {@code spot} wins when the ball lands on {@code number}. Zero only wins for itself. */
	public static boolean wins(int spot, int number) {
		if (isStraight(spot)) {
			return spot == number;
		}
		if (number == 0) {
			return false;
		}
		if (spot < COLUMN_1) {
			return (number - 1) / 12 == spot - DOZEN_1;
		}
		if (spot < LOW) {
			return (number - 1) % 3 == spot - COLUMN_1;
		}
		return switch (spot) {
			case LOW -> number <= 18;
			case HIGH -> number >= 19;
			case EVEN -> number % 2 == 0;
			case ODD -> number % 2 == 1;
			case RED -> RouletteWheel.isRed(number);
			case BLACK -> RouletteWheel.isBlack(number);
			default -> throw new IllegalArgumentException("Unknown bet spot " + spot);
		};
	}

	/** Total coins returned for a stake: winnings plus the stake itself, or zero when the bet loses. */
	public static long payout(int spot, long stake, int number) {
		return wins(spot, number) ? stake * (odds(spot) + 1L) : 0;
	}

	/** Total coins returned for a whole set of stakes indexed by spot. */
	public static long payout(long[] stakes, int number) {
		long total = 0;
		for (int spot = 0; spot < COUNT; spot++) {
			if (stakes[spot] > 0) {
				total += payout(spot, stakes[spot], number);
			}
		}
		return total;
	}
}
