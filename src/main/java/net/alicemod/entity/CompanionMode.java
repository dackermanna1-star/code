package net.alicemod.entity;

/** What the player last asked her to do. */
public enum CompanionMode {
	/** Travels with the player. */
	FOLLOW,
	/** Waits around the place where she was asked to. */
	STAY,
	/** Walks ahead to a place the player wants to find, waiting for them when they fall behind. */
	GUIDE;

	public static CompanionMode byName(String name) {
		for (CompanionMode mode : values()) {
			if (mode.name().equals(name)) {
				return mode;
			}
		}
		return FOLLOW;
	}
}
