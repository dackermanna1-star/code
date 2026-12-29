package dev.upheaval.core;

/** Small, allocation-free xorshift generator. Not thread safe; each system owns its own. */
public final class FastRandom {
    private long state;

    public FastRandom(long seed) {
        this.setSeed(seed);
    }

    public void setSeed(long seed) {
        long s = seed * 0x9E3779B97F4A7C15L ^ 0xD1B54A32D192ED03L;
        this.state = s == 0 ? 0x2545F4914F6CDD1DL : s;
    }

    public long nextLong() {
        long s = this.state;
        s ^= s << 13;
        s ^= s >>> 7;
        s ^= s << 17;
        this.state = s;
        return s * 0x2545F4914F6CDD1DL;
    }

    /** Uniform in [0, 1). */
    public float next() {
        return (this.nextLong() >>> 40) * 0x1.0p-24f;
    }

    public float range(float min, float max) {
        return min + (max - min) * this.next();
    }

    /** Uniform in [-1, 1). */
    public float signed() {
        return this.next() * 2f - 1f;
    }

    public int nextInt(int bound) {
        return bound <= 1 ? 0 : (int) (this.next() * bound);
    }

    public boolean chance(float probability) {
        return this.next() < probability;
    }

    /** Triangular approximation of a unit gaussian; bounded, which keeps launch speeds sane. */
    public float gauss() {
        return (this.next() + this.next() + this.next() + this.next() - 2f) * 1.73f;
    }

    /** Rounds up or down at random so that fractional spawn counts average out correctly. */
    public int round(float value) {
        int base = (int) Math.floor(value);
        return base + (this.next() < value - base ? 1 : 0);
    }

    /** Stable per-position noise in [0, 1). */
    public static float hash(int x, int y, int z, long seed) {
        long h = seed ^ x * 0x9E3779B97F4A7C15L ^ y * 0xC2B2AE3D27D4EB4FL ^ z * 0x165667B19E3779F9L;
        h ^= h >>> 32;
        h *= 0xD6E8FEB86659FD93L;
        h ^= h >>> 32;
        h *= 0xD6E8FEB86659FD93L;
        h ^= h >>> 32;
        return (h >>> 40) * 0x1.0p-24f;
    }
}
