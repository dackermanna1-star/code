package dev.criticality.detonation;

/**
 * Position of the blast wave over time. Close in it runs far ahead of sound and decelerates, further out it settles at
 * the speed of sound. The server (damage, destruction) and the client (visuals, sound arrival, camera shake) both use
 * this one definition, so what you see, hear and feel always lines up.
 *
 * @param soundSpeed asymptotic speed in blocks per second
 * @param headStart  distance gained during the supersonic phase, in blocks
 * @param decay      time constant of the supersonic phase, in seconds
 */
public record ShockFront(float soundSpeed, float headStart, float decay) {
	public static ShockFront of(float fireballRadius, float soundSpeed) {
		return new ShockFront(soundSpeed, fireballRadius * 2.6F, 0.25F + fireballRadius * 0.006F);
	}

	/** Radius of the front in blocks, {@code seconds} after the detonation. */
	public float radius(float seconds) {
		if (seconds <= 0.0F) {
			return 0.0F;
		}
		return soundSpeed * seconds + headStart * (1.0F - (float) Math.exp(-seconds / decay));
	}

	/** Seconds until the front reaches {@code distance}. The inverse of {@link #radius}, solved by Newton iteration. */
	public float arrival(float distance) {
		if (distance <= 0.0F) {
			return 0.0F;
		}
		// radius() is concave, so starting left of the root converges monotonically without overshooting.
		float t = Math.max(0.0F, (distance - headStart) / soundSpeed);
		for (int i = 0; i < 12; i++) {
			float error = distance - radius(t);
			if (Math.abs(error) < 0.01F) {
				break;
			}
			float speed = soundSpeed + headStart / decay * (float) Math.exp(-t / decay);
			t += error / speed;
		}
		return Math.max(t, 0.0F);
	}

	/**
	 * Peak overpressure relative to what flattens a stone building: about 1 at half the blast radius, a quarter at the
	 * blast radius, and 0.05 at twice that, where only leaves and windows still suffer.
	 */
	public static float overpressure(float distance, float blastRadius) {
		float x = Math.max(distance / Math.max(blastRadius, 1.0F), 0.01F) * 2.0F;
		return 1.0F / (0.15F * x * x * x + 0.45F * x * x + 0.40F * x);
	}
}
