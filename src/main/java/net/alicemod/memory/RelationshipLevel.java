package net.alicemod.memory;

import java.util.Locale;

/** How close Alice feels to one player. */
public enum RelationshipLevel {
	STRANGER(0.0f, 0, 0),
	ACQUAINTANCE(5.0f, 0, 1),
	FRIEND(18.0f, 3, 4),
	CLOSE_FRIEND(40.0f, 8, 12),
	TRUSTED_COMPANION(64.0f, 15, 24);

	private static final RelationshipLevel[] VALUES = values();

	/** Points alone are not enough: a level also needs days spent together and things lived through. */
	public final float score;
	public final int days;
	public final int sharedExperiences;

	RelationshipLevel(float score, int days, int sharedExperiences) {
		this.score = score;
		this.days = days;
		this.sharedExperiences = sharedExperiences;
	}

	public String id() {
		return this.name().toLowerCase(Locale.ROOT);
	}

	public String translationKey() {
		return "alice.relationship." + this.id();
	}

	public boolean atLeast(RelationshipLevel other) {
		return this.ordinal() >= other.ordinal();
	}

	public static RelationshipLevel byIndex(int index) {
		return VALUES[Math.clamp(index, 0, VALUES.length - 1)];
	}
}
