package dev.ashlar.anim;

/** A one-shot 0→1 progress with a fixed duration, e.g. a screen opening. */
public final class Transition {
	private final float duration;
	private long start;

	public Transition(float milliseconds) {
		this.duration = milliseconds;
	}

	public void restart() {
		this.start = System.nanoTime();
	}

	/** Eased progress; always 1 with reduced motion. */
	public float progress() {
		if (Motion.reduced()) {
			return 1.0F;
		}

		float t = (System.nanoTime() - this.start) / 1_000_000.0F / Motion.scaled(this.duration);
		return t >= 1.0F ? 1.0F : Motion.easeOut(Math.max(0.0F, t));
	}

	public boolean running() {
		return this.progress() < 1.0F;
	}
}
