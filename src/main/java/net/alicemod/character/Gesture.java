package net.alicemod.character;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import org.jspecify.annotations.Nullable;

/**
 * One-shot body movements. Key frames live in {@code assets/alice/alice/gestures.json}.
 */
public enum Gesture {
	NONE,
	WAVE,
	NOD,
	SHAKE_HEAD,
	SHRUG,
	THINK,
	LAUGH,
	CLAP,
	CELEBRATE,
	POINT,
	FACEPALM,
	HANDS_ON_HIPS,
	CROSS_ARMS,
	COVER_MOUTH,
	HAND_ON_HEART,
	TUCK_HAIR,
	STRETCH,
	YAWN,
	LEAN_IN,
	LOOK_AWAY,
	STARTLE,
	EXPLAIN,
	EXPLAIN_BIG,
	HANDS_TOGETHER,
	RUB_ARM,
	LOOK_UP,
	LOOK_AROUND,
	SHIFT_WEIGHT,
	ADJUST_SLEEVE,
	GIVE,
	RECEIVE,
	SIGH,
	THUMBS_UP,
	SHIVER,
	SHIELD_EYES,
	DANCE;

	private static final Gesture[] VALUES = values();
	private static final Map<String, Gesture> BY_NAME = new HashMap<>();

	static {
		for (Gesture gesture : VALUES) {
			BY_NAME.put(gesture.id(), gesture);
		}
	}

	public String id() {
		return this.name().toLowerCase(Locale.ROOT);
	}

	public static Gesture byIndex(int index) {
		return index >= 0 && index < VALUES.length ? VALUES[index] : NONE;
	}

	public static @Nullable Gesture byName(String name) {
		return BY_NAME.get(name.toLowerCase(Locale.ROOT));
	}
}
