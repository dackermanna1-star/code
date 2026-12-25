package net.alicemod.client.face;

import net.alicemod.character.Emotion;
import net.minecraft.util.RandomSource;

/**
 * Involuntary blinking. Runs continuously at irregular intervals, now and then blinks twice, slows
 * down with drowsiness and speeds up with nerves, and hides large eye movements.
 */
public final class BlinkController {
	private static final float CLOSE = 0.07f;
	private static final float HOLD = 0.035f;
	private static final float OPEN = 0.13f;

	private final RandomSource random;
	private float untilBlink;
	private float phase = -1.0f;
	private float slowness = 1.0f;
	private int repeats;
	private int blinkCount;
	private int doubleBlinkCount;

	public BlinkController(RandomSource random) {
		this.random = random;
		this.untilBlink = 0.8f + random.nextFloat() * 2.0f;
	}

	/** Returns the lid multiplier: 1 when open, 0 when shut. */
	public float update(float dt, Emotion emotion) {
		if (this.phase < 0.0f) {
			this.untilBlink -= dt;
			if (this.untilBlink > 0.0f) {
				return 1.0f;
			}
			this.start(emotion, this.random.nextFloat() < 0.18f ? 1 : 0);
		}
		this.phase += dt / this.slowness;
		float total = CLOSE + HOLD + OPEN;
		if (this.phase >= total) {
			if (this.repeats > 0) {
				this.repeats--;
				this.phase = 0.0f;
				this.blinkCount++;
				return 1.0f;
			}
			this.phase = -1.0f;
			this.untilBlink = this.nextInterval(emotion);
			return 1.0f;
		}
		if (this.phase < CLOSE) {
			float t = this.phase / CLOSE;
			return 1.0f - t * t;
		}
		if (this.phase < CLOSE + HOLD) {
			return 0.0f;
		}
		float t = (this.phase - CLOSE - HOLD) / OPEN;
		return t * t * (3.0f - 2.0f * t);
	}

	/** Asks for a blink soon, as people do when shifting their gaze or being surprised. */
	public void nudge() {
		if (this.phase < 0.0f) {
			this.untilBlink = Math.min(this.untilBlink, 0.03f);
		}
	}

	private void start(Emotion emotion, int extra) {
		this.phase = 0.0f;
		this.repeats = extra;
		this.blinkCount++;
		this.doubleBlinkCount += extra;
		this.slowness = switch (emotion) {
			case SLEEPY -> 3.4f;
			case TIRED -> 2.2f;
			case RELIEVED, SAD -> 1.5f;
			default -> 0.95f + this.random.nextFloat() * 0.2f;
		};
	}

	private float nextInterval(Emotion emotion) {
		float base = 1.9f + this.random.nextFloat() * 4.2f;
		float rate = switch (emotion) {
			case NERVOUS, EMBARRASSED, SHY -> 0.55f;
			case CONFUSED, SAD -> 0.75f;
			case SLEEPY, TIRED -> 0.7f;
			case SHOCKED, SURPRISED, SCARED -> 1.4f;
			case SUSPICIOUS -> 1.3f;
			default -> 1.0f;
		};
		return base * rate;
	}

	public int blinkCount() {
		return this.blinkCount;
	}

	public int doubleBlinkCount() {
		return this.doubleBlinkCount;
	}
}
