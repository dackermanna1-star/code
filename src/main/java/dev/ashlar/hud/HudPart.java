package dev.ashlar.hud;

import java.util.Locale;

import net.minecraft.network.chat.Component;

/** The independently movable parts of the HUD. */
public enum HudPart {
	/** Hotbar, off-hand, experience bar and level. */
	HOTBAR,
	/** Health and armour. */
	HEALTH,
	/** Hunger, air and mount health. */
	HUNGER,
	ITEM_NAME,
	EFFECTS,
	EQUIPMENT,
	SCOREBOARD,
	BOSS_BARS;

	public String id() {
		return this.name().toLowerCase(Locale.ROOT);
	}

	public Component label() {
		return Component.translatable("ashlar.hud." + this.id());
	}
}
