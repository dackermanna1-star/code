package net.alicemod.character;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import org.jspecify.annotations.Nullable;

/**
 * Every emotional state Alice can show. The enum is shared by client and server; the actual face
 * for each emotion lives in {@code assets/alice/alice/expressions.json}, so adding a new expression
 * means adding one constant here and one entry there.
 *
 * <p>{@code valence} (unpleasant to pleasant) and {@code arousal} (calm to activated) place the
 * emotion on the usual circumplex. The emotion engine uses that to keep transitions believable.
 */
public enum Emotion {
	NEUTRAL(0.1f, 0.0f, 0xC9CDD2),
	HAPPY(0.8f, 0.4f, 0xF6C667),
	EXCITED(0.9f, 0.9f, 0xFF9F5A),
	CURIOUS(0.4f, 0.45f, 0x7FC8D8),
	CONFUSED(-0.1f, 0.3f, 0xB7A6D9),
	SURPRISED(0.2f, 0.85f, 0xF2E27A),
	SHOCKED(-0.4f, 1.0f, 0xE8E4F0),
	SAD(-0.7f, -0.4f, 0x7C9CCB),
	DISAPPOINTED(-0.5f, -0.3f, 0x8E9BB3),
	ANGRY(-0.8f, 0.8f, 0xE0574F),
	ANNOYED(-0.45f, 0.35f, 0xD98A5F),
	FRUSTRATED(-0.6f, 0.55f, 0xD9705F),
	EMBARRASSED(0.05f, 0.5f, 0xF29CA8),
	SHY(0.25f, 0.2f, 0xF3B4BE),
	NERVOUS(-0.35f, 0.6f, 0xA9C3A0),
	SCARED(-0.75f, 0.95f, 0x9FB4D9),
	WORRIED(-0.45f, 0.45f, 0x9AAFC0),
	TIRED(-0.15f, -0.6f, 0x9A93A8),
	SLEEPY(0.1f, -0.9f, 0x8C86B0),
	LAUGHING(1.0f, 0.8f, 0xFFD166),
	SMIRKING(0.5f, 0.25f, 0xE9A15B),
	THINKING(0.1f, 0.1f, 0x9EC1CF),
	SUSPICIOUS(-0.3f, 0.3f, 0xB0A36F),
	IMPRESSED(0.7f, 0.6f, 0x8FD6A4),
	RELIEVED(0.6f, -0.2f, 0xA8D8B9);

	private static final Emotion[] VALUES = values();
	private static final Map<String, Emotion> BY_NAME = new HashMap<>();

	static {
		for (Emotion emotion : VALUES) {
			BY_NAME.put(emotion.id(), emotion);
		}
	}

	private final float valence;
	private final float arousal;
	private final int color;

	Emotion(float valence, float arousal, int color) {
		this.valence = valence;
		this.arousal = arousal;
		this.color = color;
	}

	public String id() {
		return this.name().toLowerCase(Locale.ROOT);
	}

	public float valence() {
		return this.valence;
	}

	public float arousal() {
		return this.arousal;
	}

	/** Accent colour used by the status dot in the interface. */
	public int color() {
		return this.color;
	}

	/** Distance on the valence/arousal plane, 0 (same feeling) to roughly 2.7 (opposites). */
	public float distanceTo(Emotion other) {
		float dv = this.valence - other.valence;
		float da = this.arousal - other.arousal;
		return (float) Math.sqrt(dv * dv + da * da);
	}

	public String translationKey() {
		return "alice.emotion." + this.id();
	}

	public static Emotion byIndex(int index) {
		return index >= 0 && index < VALUES.length ? VALUES[index] : NEUTRAL;
	}

	public static @Nullable Emotion byName(String name) {
		return BY_NAME.get(name.toLowerCase(Locale.ROOT));
	}
}
