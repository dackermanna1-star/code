package net.alicemod.memory;

import java.util.Locale;
import org.jspecify.annotations.Nullable;

/** What a memory is about. {@code shared} memories count as something lived through together. */
public enum MemoryKind {
	FIRST_MEETING(1.0f, true),
	GIFT(0.6f, true),
	PLACE(0.55f, true),
	STRUCTURE(0.7f, true),
	DIMENSION(0.9f, true),
	BATTLE(0.6f, true),
	BOSS(1.0f, true),
	RESCUE(0.95f, true),
	PLAYER_DEATH(0.85f, true),
	RARE_FIND(0.75f, true),
	BUILD(0.55f, true),
	TAMED(0.7f, true),
	NIGHT(0.4f, true),
	STORM(0.35f, true),
	JOURNEY(0.6f, true),
	HURT_BY_PLAYER(0.9f, false),
	CONVERSATION(0.45f, false),
	MILESTONE(0.95f, false),
	OBSERVATION(0.3f, false),
	REUNION(0.4f, false);

	public final float importance;
	public final boolean shared;

	MemoryKind(float importance, boolean shared) {
		this.importance = importance;
		this.shared = shared;
	}

	public String id() {
		return this.name().toLowerCase(Locale.ROOT);
	}

	public static @Nullable MemoryKind byName(String name) {
		for (MemoryKind kind : values()) {
			if (kind.name().equalsIgnoreCase(name)) {
				return kind;
			}
		}
		return null;
	}
}
