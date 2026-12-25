package com.casinocraft.ledger;

import com.casinocraft.config.CasinoConfig;
import java.util.Locale;

/** The two progressive jackpots. Every machine of a kind on the server is linked to the same pool. */
public enum Jackpot {
	SLOTS,
	COIN_PUSHER;

	public String id() {
		return this.name().toLowerCase(Locale.ROOT);
	}

	long seed() {
		CasinoConfig config = CasinoConfig.get();
		return this == SLOTS ? config.slots.jackpotSeed : config.coinPusher.jackpotSeed;
	}

	double contribution() {
		CasinoConfig config = CasinoConfig.get();
		return this == SLOTS ? config.slots.jackpotContribution : config.coinPusher.jackpotContribution;
	}
}
