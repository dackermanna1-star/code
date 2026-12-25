package net.alicemod.character;

/** What Alice's whole body is doing. Synced so that every client shows the same thing. */
public enum Posture {
	STANDING,
	/** Listening to somebody in a conversation. */
	LISTENING,
	SITTING,
	DOZING,
	/** Alert and slightly crouched, used around danger and in caves. */
	CAUTIOUS;

	private static final Posture[] VALUES = values();

	public static Posture byIndex(int index) {
		return index >= 0 && index < VALUES.length ? VALUES[index] : STANDING;
	}

	public boolean isSeated() {
		return this == SITTING || this == DOZING;
	}
}
