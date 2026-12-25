package com.casinocraft.currency;

import com.mojang.serialization.Codec;
import com.mojang.serialization.codecs.RecordCodecBuilder;

/** Money and gems that belong to a player but still have to be handed over as items. */
public record Winnings(long coins, int emeralds, int diamonds) {
	public static final Winnings NONE = new Winnings(0, 0, 0);
	public static final Codec<Winnings> CODEC = RecordCodecBuilder.create(instance -> instance.group(
		Codec.LONG.optionalFieldOf("coins", 0L).forGetter(Winnings::coins),
		Codec.INT.optionalFieldOf("emeralds", 0).forGetter(Winnings::emeralds),
		Codec.INT.optionalFieldOf("diamonds", 0).forGetter(Winnings::diamonds)
	).apply(instance, Winnings::new));

	public static Winnings ofCoins(long coins) {
		return new Winnings(coins, 0, 0);
	}

	public Winnings plus(Winnings other) {
		return new Winnings(this.coins + other.coins, this.emeralds + other.emeralds, this.diamonds + other.diamonds);
	}

	public boolean isEmpty() {
		return this.coins <= 0 && this.emeralds <= 0 && this.diamonds <= 0;
	}
}
