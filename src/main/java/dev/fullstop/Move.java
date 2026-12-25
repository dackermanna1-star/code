package dev.fullstop;

/** The whole arsenal is punctuation. Order is the wire format: append only. */
public enum Move {
	/** Hold to charge, release to end the discussion. */
	PERIOD("period", 16),
	/** Hold for a flurry, release for three delayed detonations... */
	ELLIPSIS("ellipsis", 70),
	/** Cross the battlefield; everything you passed falls a beat later. */
	EM_DASH("em_dash", 14),
	/** A brief pause, for everyone but you. */
	COMMA("comma", 260),
	/** Up, then very much down. */
	EXCLAMATION("exclamation", 60),
	/** Nothing comes after this. */
	END_OF_STORY("end_of_story", 420);

	public static final Move[] ALL = values();

	public final String id;
	public final int cooldown;

	Move(String id, int cooldown) {
		this.id = id;
		this.cooldown = cooldown;
	}

	public static Move byOrdinal(int i) {
		return i >= 0 && i < ALL.length ? ALL[i] : null;
	}
}
