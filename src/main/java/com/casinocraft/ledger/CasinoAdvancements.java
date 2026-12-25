package com.casinocraft.ledger;

import com.casinocraft.CasinoCraft;
import net.minecraft.advancements.AdvancementHolder;
import net.minecraft.server.level.ServerPlayer;

/** Grants the mod's advancements, which are triggered by code instead of by vanilla criteria. */
public final class CasinoAdvancements {
	public static final String FIRST_WIN = "first_win";
	public static final String STRAIGHT_UP = "straight_up";
	public static final String TREASURE = "treasure";
	public static final String JACKPOT = "jackpot";

	private CasinoAdvancements() {
	}

	public static void grant(ServerPlayer player, String name) {
		AdvancementHolder advancement = player.level().getServer().getAdvancements().get(CasinoCraft.id(name));
		if (advancement != null) {
			player.getAdvancements().award(advancement, "done");
		}
	}
}
