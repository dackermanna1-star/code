package dev.arcadecraft.sim;

/**
 * Small SplitMix64 generator. Every simulation owns one so that the player's client, the server and
 * all spectators produce identical games from the same seed.
 */
public final class ArcadeRandom {
	private long state;

	public ArcadeRandom(long seed) {
		this.state = seed;
	}

	public long nextLong() {
		long z = (state += 0x9E3779B97F4A7C15L);
		z = (z ^ (z >>> 30)) * 0xBF58476D1CE4E5B9L;
		z = (z ^ (z >>> 27)) * 0x94D049BB133111EBL;
		return z ^ (z >>> 31);
	}

	/** Uniform integer in {@code [0, bound)}. */
	public int nextInt(int bound) {
		return (int) ((nextLong() >>> 33) % bound);
	}

	/** Uniform integer in {@code [min, max]}. */
	public int between(int min, int max) {
		return min + nextInt(max - min + 1);
	}

	/** Uniform float in {@code [0, 1)}. */
	public float nextFloat() {
		return (nextLong() >>> 40) / (float) (1L << 24);
	}

	public float range(float min, float max) {
		return min + (max - min) * nextFloat();
	}

	public boolean chance(float probability) {
		return nextFloat() < probability;
	}
}
