package com.casinocraft.ledger;

import com.casinocraft.currency.Winnings;
import com.mojang.serialization.Codec;
import com.mojang.serialization.codecs.RecordCodecBuilder;

/**
 * Lifetime statistics of one player plus winnings that are waiting for them.
 *
 * @param pending    winnings owed to the player, for example because a machine was destroyed while they were offline
 * @param wagered    coins bet on any machine
 * @param won        coins paid out by any machine
 * @param biggestWin largest single win
 * @param jackpots   progressive jackpots hit
 */
public record PlayerRecord(Winnings pending, long wagered, long won, long biggestWin, int jackpots) {
	public static final PlayerRecord EMPTY = new PlayerRecord(Winnings.NONE, 0, 0, 0, 0);
	public static final Codec<PlayerRecord> CODEC = RecordCodecBuilder.create(instance -> instance.group(
		Winnings.CODEC.optionalFieldOf("pending", Winnings.NONE).forGetter(PlayerRecord::pending),
		Codec.LONG.optionalFieldOf("wagered", 0L).forGetter(PlayerRecord::wagered),
		Codec.LONG.optionalFieldOf("won", 0L).forGetter(PlayerRecord::won),
		Codec.LONG.optionalFieldOf("biggest_win", 0L).forGetter(PlayerRecord::biggestWin),
		Codec.INT.optionalFieldOf("jackpots", 0).forGetter(PlayerRecord::jackpots)
	).apply(instance, PlayerRecord::new));

	PlayerRecord withPending(Winnings pending) {
		return new PlayerRecord(pending, this.wagered, this.won, this.biggestWin, this.jackpots);
	}

	PlayerRecord withWager(long amount) {
		return new PlayerRecord(this.pending, this.wagered + amount, this.won, this.biggestWin, this.jackpots);
	}

	PlayerRecord withWin(long amount, boolean jackpot) {
		return new PlayerRecord(this.pending, this.wagered, this.won + amount, Math.max(this.biggestWin, amount), this.jackpots + (jackpot ? 1 : 0));
	}
}
