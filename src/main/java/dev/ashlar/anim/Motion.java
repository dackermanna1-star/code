package dev.ashlar.anim;

import dev.ashlar.config.AshlarConfig;

/** Shared motion settings and easing curves. */
public final class Motion {
	private Motion() {
	}

	public static boolean reduced() {
		return AshlarConfig.REDUCED_MOTION.on();
	}

	/** Scales a duration by the user's animation speed. */
	public static float scaled(float milliseconds) {
		return milliseconds / AshlarConfig.ANIMATION_SPEED.fraction();
	}

	public static float easeOut(float t) {
		float inverse = 1.0F - t;
		return 1.0F - inverse * inverse * inverse;
	}

	/** Eases 0→1→0 once per {@code period} milliseconds; constant 1 with reduced motion. */
	public static float pulse(float period) {
		if (reduced()) {
			return 1.0F;
		}

		double phase = (System.nanoTime() / 1_000_000L) % (long) period / period;
		return (float) (0.5 - 0.5 * Math.cos(phase * Math.PI * 2.0));
	}
}
