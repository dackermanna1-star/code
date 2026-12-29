package dev.ashlar.hud;

import dev.ashlar.anim.Motion;

/**
 * The animated state of one bar.
 *
 * <p>The true value is always visible at once: after a loss the bar jumps to the new value and only
 * a pale trail lingers; after a gain the new part appears at once in a lighter tone and then
 * settles.
 */
final class Gauge {
	private static final float TRAIL_HOLD = 350.0F;
	private static final float TRAIL_HALF_LIFE = 110.0F;
	private static final float GAIN_HALF_LIFE = 140.0F;
	private static final float FLASH_TIME = 420.0F;

	private float value = Float.NaN;
	private float settled;
	private float trail;
	private long lastFrame;
	private long lastLoss;
	private long lastChange;

	void update(float next) {
		this.update(next, System.nanoTime());
	}

	void update(float next, long now) {
		float elapsed = Math.min((now - this.lastFrame) / 1_000_000.0F, 100.0F);
		this.lastFrame = now;

		if (Float.isNaN(this.value)) {
			this.value = this.settled = this.trail = next;
			this.lastLoss = this.lastChange = now - 60_000_000_000L;
			return;
		}

		if (next < this.value) {
			this.trail = Math.max(this.trail, this.value);
			this.lastLoss = now;
			this.lastChange = now;
		} else if (next > this.value) {
			this.lastChange = now;
		}

		this.value = next;
		this.settled = Math.min(this.settled, next);

		if (Motion.reduced()) {
			this.settled = next;
			this.trail = next;
			return;
		}

		this.settled = glide(this.settled, next, elapsed, GAIN_HALF_LIFE);

		if (this.trail < next) {
			this.trail = next;
		} else if ((now - this.lastLoss) / 1_000_000.0F > Motion.scaled(TRAIL_HOLD)) {
			this.trail = glide(this.trail, next, elapsed, TRAIL_HALF_LIFE);
		}
	}

	/** Forgets history, e.g. after respawning, so that no change is animated. */
	void reset() {
		this.value = Float.NaN;
	}

	private static float glide(float from, float to, float elapsed, float halfLife) {
		float next = to + (from - to) * (float) Math.pow(0.5, elapsed / Motion.scaled(halfLife));
		return Math.abs(next - to) < 0.01F ? to : next;
	}

	float value() {
		return this.value;
	}

	/** End of the part drawn in the normal colour. */
	float settled() {
		return this.settled;
	}

	/** End of the trail left by a recent loss; never below the value. */
	float trail() {
		return this.trail;
	}

	/** 1 right after a loss, fading to 0. */
	float lossFlash(long now) {
		return Motion.reduced() ? 0.0F : Math.max(0.0F, 1.0F - (now - this.lastLoss) / 1_000_000.0F / Motion.scaled(FLASH_TIME));
	}

	/** Milliseconds since the value last changed. */
	float quietFor(long now) {
		return (now - this.lastChange) / 1_000_000.0F;
	}
}
