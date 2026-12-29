package dev.hearthwild.landscape;

/** Stateless integer hashing. Every random decision in the landscape derives from (seed, position). */
public final class Hash {
	private Hash() {
	}

	public static long mix(long z) {
		z = (z ^ z >>> 30) * 0xBF58476D1CE4E5B9L;
		z = (z ^ z >>> 27) * 0x94D049BB133111EBL;
		return z ^ z >>> 31;
	}

	public static long of(long seed, int x, int z) {
		return mix(seed ^ mix(x * 0x9E3779B97F4A7C15L + z * 0xC2B2AE3D27D4EB4FL + 0x165667B19E3779F9L));
	}

	public static long of(long seed, int x, int y, int z) {
		return mix(of(seed, x, z) + y * 0xD6E8FEB86659FD93L);
	}

	/** Maps a hash to [0, 1). */
	public static double unit(long h) {
		return (mix(h) >>> 11) * 0x1.0p-53;
	}

	public static double unit(long seed, int x, int z) {
		return (of(seed, x, z) >>> 11) * 0x1.0p-53;
	}

	public static double unit(long seed, int x, int y, int z) {
		return (of(seed, x, y, z) >>> 11) * 0x1.0p-53;
	}
}
