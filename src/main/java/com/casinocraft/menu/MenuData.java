package com.casinocraft.menu;

/**
 * Indices of the values a machine shares with the player who has its menu open. They travel as one {@code long} array,
 * so amounts are never truncated the way vanilla's 16-bit container data would.
 */
public final class MenuData {
	public static final int CREDIT = 0;
	public static final int LAST_WIN = 1;
	public static final int WAGERED = 2;
	public static final int WON = 3;
	public static final int BIGGEST_WIN = 4;
	public static final int JACKPOTS = 5;
	private static final int SHARED = 6;

	public static final int SLOT_LINE_BET = SHARED;
	public static final int SLOT_LINES = SHARED + 1;

	public static final int ROULETTE_TOTAL_BET = SHARED;
	public static final int ROULETTE_READY = SHARED + 1;
	public static final int ROULETTE_CAN_REBET = SHARED + 2;

	public static final int PUSHER_TRAY = SHARED;
	public static final int PUSHER_EMERALDS = SHARED + 1;
	public static final int PUSHER_DIAMONDS = SHARED + 2;

	public static final int SIZE = SHARED + 3;

	private MenuData() {
	}
}
