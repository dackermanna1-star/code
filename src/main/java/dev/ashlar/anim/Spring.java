package dev.ashlar.anim;

/**
 * A value that glides towards a target.
 *
 * <p>Uses exponential smoothing on real time, so the motion looks identical at 30 and 240 fps,
 * costs a handful of operations, and stops doing any work once settled.
 */
public final class Spring {
	private static final float SETTLED = 0.002F;
	private static final long MAX_STEP = 100_000_000L;

	private final float halfLife;
	private float value;
	private long lastTime;

	/** @param halfLife milliseconds until half of the remaining distance is covered */
	public Spring(float halfLife, float value) {
		this.halfLife = halfLife;
		this.value = value;
	}

	public Spring(float halfLife) {
		this(halfLife, 0.0F);
	}

	/** Advances towards {@code target} by the time passed since the last call and returns the new value. */
	public float towards(float target) {
		long now = System.nanoTime();
		long elapsed = Math.min(now - this.lastTime, MAX_STEP);
		this.lastTime = now;

		if (this.value == target) {
			return target;
		}

		if (Motion.reduced()) {
			this.value = target;
			return target;
		}

		float remaining = (float) Math.pow(0.5, elapsed / 1_000_000.0 / Motion.scaled(this.halfLife));
		this.value = target + (this.value - target) * remaining;

		if (Math.abs(this.value - target) < SETTLED) {
			this.value = target;
		}

		return this.value;
	}

	public void snap(float value) {
		this.value = value;
		this.lastTime = System.nanoTime();
	}

	public float get() {
		return this.value;
	}
}
