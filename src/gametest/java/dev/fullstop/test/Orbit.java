package dev.fullstop.test;

/** Where the gallery camera hangs, relative to the player's facing. Off while {@code distance} is zero. */
public final class Orbit {
	public static float yaw, pitch, distance, height = 1.1F;

	private Orbit() {
	}

	static void set(float yaw, float pitch, float distance, float height) {
		Orbit.yaw = yaw;
		Orbit.pitch = pitch;
		Orbit.distance = distance;
		Orbit.height = height;
	}

	static void off() {
		distance = 0;
	}
}
