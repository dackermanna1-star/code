package dev.arcadecraft.client.game;

/** Short floating text next to a machine. Position is in machine space pixels, times are in milliseconds. */
public record Popup(String text, int color, float x, float y, float z, long born) {
	public static final int LIFETIME = 1000;

	/** Progress from 0 (just appeared) to 1 (gone). */
	public float age(long now) {
		return (now - born) / (float) LIFETIME;
	}
}
