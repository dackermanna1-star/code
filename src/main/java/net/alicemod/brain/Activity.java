package net.alicemod.brain;

import java.util.Locale;

/** What a player seems to be busy with. */
public enum Activity {
	MINING, BUILDING, FIGHTING, FARMING, WOODCUTTING, FISHING, CRAFTING, EXPLORING;

	public String id() {
		return this.name().toLowerCase(Locale.ROOT);
	}
}
