package dev.upheaval.client.sim;

/**
 * Coarse density grid of the dust in the air, rebuilt every tick in a hashed table. Lets a puff find out how much dust
 * lies between it and the sun, which is what gives a cloud a bright side and a dark side.
 */
public final class DustField {
    private static final int SIZE = 4096;
    private static final double CELL = 2.0;

    private final long[] keys = new long[SIZE];
    private final int[] stamps = new int[SIZE];
    private final float[] density = new float[SIZE];
    private int stamp;

    public void begin() {
        this.stamp++;
    }

    public void add(double x, double y, double z, float amount) {
        long k = key(x, y, z);
        int s = slot(k);
        for (int probe = 0; probe < 8; probe++) {
            if (this.stamps[s] != this.stamp) {
                this.stamps[s] = this.stamp;
                this.keys[s] = k;
                this.density[s] = amount;
                return;
            }
            if (this.keys[s] == k) {
                this.density[s] += amount;
                return;
            }
            s = s + 1 & SIZE - 1;
        }
    }

    public float at(double x, double y, double z) {
        long k = key(x, y, z);
        int s = slot(k);
        for (int probe = 0; probe < 8; probe++) {
            if (this.stamps[s] != this.stamp) {
                return 0f;
            }
            if (this.keys[s] == k) {
                return this.density[s];
            }
            s = s + 1 & SIZE - 1;
        }
        return 0f;
    }

    /** Dust encountered over a few steps from a point towards a light. */
    public float towards(double x, double y, double z, float dx, float dy, float dz) {
        float sum = 0f;
        for (int i = 1; i <= 4; i++) {
            double t = i * CELL * 0.9;
            sum += this.at(x + dx * t, y + dy * t, z + dz * t);
        }
        return sum;
    }

    private static long key(double x, double y, double z) {
        return (long) Math.floor(x / CELL) * 73856093L ^ (long) Math.floor(y / CELL) * 19349663L << 1 ^ (long) Math.floor(z / CELL) * 83492791L << 2;
    }

    private static int slot(long k) {
        return (int) (k * 0x9E3779B97F4A7C15L >>> 52);
    }
}
