package com.casinocraft.block.entity;

import com.casinocraft.game.pusher.BodyKind;
import java.util.UUID;

/** Opens the hooks that decide a game's result, so tests do not depend on luck. */
public final class TestAccess {
	private TestAccess() {
	}

	/** Starts a spin with a known result. The bet is not charged. */
	public static void spin(SlotMachineBlockEntity machine, UUID player, int[] stops, int lines, long lineBet) {
		machine.startSpin(player, stops, lines, lineBet);
	}

	public static void spin(RouletteBlockEntity table, int number) {
		table.startSpin(number);
	}

	public static void queuePrize(CoinPusherBlockEntity machine, BodyKind prize) {
		machine.queuePrize(prize);
	}

	/** Lets a prize fall into the tray of the last player. */
	public static void collect(CoinPusherBlockEntity machine, BodyKind kind) {
		machine.collect(kind);
	}

	public static void setCredit(MachineBlockEntity machine, UUID player, long credit) {
		machine.account(player).credit = credit;
		machine.sync();
	}
}
