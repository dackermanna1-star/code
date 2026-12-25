package dev.arcadecraft.sim;

/** Operator-selected machine difficulty. */
public enum Difficulty {
	EASY("easy", 0.8F, 0.75F),
	NORMAL("normal", 1.0F, 1.0F),
	HARD("hard", 1.25F, 1.3F),
	EXPERT("expert", 1.5F, 1.6F);

	private static final Difficulty[] VALUES = values();

	private final String id;
	private final float speed;
	private final float ticketFactor;

	Difficulty(String id, float speed, float ticketFactor) {
		this.id = id;
		this.speed = speed;
		this.ticketFactor = ticketFactor;
	}

	public String id() {
		return id;
	}

	/** Multiplier applied to game pace. */
	public float speed() {
		return speed;
	}

	/** Harder machines pay out more tickets for the same score. */
	public float ticketFactor() {
		return ticketFactor;
	}

	public static Difficulty byIndex(int index) {
		return VALUES[Math.clamp(index, 0, VALUES.length - 1)];
	}

	public static Difficulty byId(String id) {
		for (Difficulty value : VALUES) {
			if (value.id.equalsIgnoreCase(id)) {
				return value;
			}
		}
		return NORMAL;
	}
}
