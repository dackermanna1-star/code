package dev.upheaval.client.sim;

import dev.upheaval.core.FastRandom;
import net.minecraft.client.multiplayer.ClientLevel;

/**
 * Air movement: a slowly turning wind that picks up in bad weather, plus divergence-free turbulence. The turbulence is
 * the curl of a tileable noise volume baked at start-up, so sampling it is a single array read.
 */
public final class Wind {
    private static final int N = 24;
    private static final float[] CURL = bake();

    public float x;
    public float z;
    private float time;

    public void tick(ClientLevel level) {
        this.time += 0.05f;
        float a = 0.9f * (float) Math.sin(this.time * 0.011) + 2.1f * (float) Math.sin(this.time * 0.0043 + 1.3);
        float gust = 0.75f + 0.25f * (float) Math.sin(this.time * 0.31) + 0.2f * (float) Math.sin(this.time * 0.83 + 0.7);
        float strength = (0.55f + 1.5f * level.getRainLevel(1f) + 1.8f * level.getThunderLevel(1f)) * gust;
        this.x = (float) Math.cos(a) * strength;
        this.z = (float) Math.sin(a) * strength;
    }

    /** Index into {@link #turbulence} for a position; the field drifts upwards and downwind over time. */
    public int sample(double px, double py, double pz, float frequency) {
        int ix = Math.floorMod((int) Math.floor((px - this.time * this.x * 0.5) * frequency), N);
        int iy = Math.floorMod((int) Math.floor((py - this.time * 0.35) * frequency), N);
        int iz = Math.floorMod((int) Math.floor((pz - this.time * this.z * 0.5) * frequency), N);
        return ((iy * N + iz) * N + ix) * 3;
    }

    public static float turbulence(int index) {
        return CURL[index];
    }

    private static float[] bake() {
        FastRandom r = new FastRandom(77);
        float[][] p = new float[3][];
        for (int c = 0; c < 3; c++) {
            p[c] = new float[N * N * N];
            for (int cells = 3; cells <= 12; cells *= 2) {
                float[] lattice = new float[cells * cells * cells];
                for (int i = 0; i < lattice.length; i++) {
                    lattice[i] = r.signed();
                }
                float amp = 3f / cells;
                for (int i = 0; i < p[c].length; i++) {
                    p[c][i] += amp * trilinear(lattice, cells, i % N, i / N / N, i / N % N);
                }
            }
        }
        float[] out = new float[N * N * N * 3];
        float peak = 0f;
        for (int y = 0; y < N; y++) {
            for (int z = 0; z < N; z++) {
                for (int x = 0; x < N; x++) {
                    int o = ((y * N + z) * N + x) * 3;
                    out[o] = d(p[2], x, y, z, 1) - d(p[1], x, y, z, 2);
                    out[o + 1] = d(p[0], x, y, z, 2) - d(p[2], x, y, z, 0);
                    out[o + 2] = d(p[1], x, y, z, 0) - d(p[0], x, y, z, 1);
                    peak = Math.max(peak, Math.max(Math.abs(out[o]), Math.max(Math.abs(out[o + 1]), Math.abs(out[o + 2]))));
                }
            }
        }
        for (int i = 0; i < out.length; i++) {
            out[i] /= peak;
        }
        return out;
    }

    private static float d(float[] f, int x, int y, int z, int axis) {
        int x1 = axis == 0 ? (x + 1) % N : x;
        int y1 = axis == 1 ? (y + 1) % N : y;
        int z1 = axis == 2 ? (z + 1) % N : z;
        int x0 = axis == 0 ? (x + N - 1) % N : x;
        int y0 = axis == 1 ? (y + N - 1) % N : y;
        int z0 = axis == 2 ? (z + N - 1) % N : z;
        return f[(y1 * N + z1) * N + x1] - f[(y0 * N + z0) * N + x0];
    }

    private static float trilinear(float[] l, int cells, int x, int y, int z) {
        float fx = (float) x * cells / N;
        float fy = (float) y * cells / N;
        float fz = (float) z * cells / N;
        int ix = (int) fx;
        int iy = (int) fy;
        int iz = (int) fz;
        fx = ease(fx - ix);
        fy = ease(fy - iy);
        fz = ease(fz - iz);
        float s = 0f;
        for (int k = 0; k < 8; k++) {
            int ax = (ix + (k & 1)) % cells;
            int ay = (iy + (k >> 1 & 1)) % cells;
            int az = (iz + (k >> 2)) % cells;
            float w = ((k & 1) == 0 ? 1 - fx : fx) * ((k >> 1 & 1) == 0 ? 1 - fy : fy) * (k >> 2 == 0 ? 1 - fz : fz);
            s += w * l[(ay * cells + az) * cells + ax];
        }
        return s;
    }

    private static float ease(float t) {
        return t * t * (3 - 2 * t);
    }
}
