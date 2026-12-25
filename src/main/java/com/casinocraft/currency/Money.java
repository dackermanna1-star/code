package com.casinocraft.currency;

import java.util.Locale;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;

/** Formatting helpers for amounts of casino coins. */
public final class Money {
	private Money() {
	}

	public static String format(long amount) {
		return String.format(Locale.ROOT, "$%,d", amount);
	}

	public static MutableComponent text(long amount) {
		return Component.literal(format(amount)).withStyle(ChatFormatting.GOLD);
	}
}
