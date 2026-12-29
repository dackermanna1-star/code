package dev.upheaval.core.physics;

import java.util.Arrays;

/**
 * Body-versus-body collisions and radial impulses. Larger fragments are treated as spheres and paired through a hashed
 * uniform grid; anything below the size threshold is ignored because nobody can see pebbles missing each other.
 */
public final class DebrisInteractions {
    private static final int BUCKETS = 2048;

    private final BodyPool pool;
    private final float cell;
    private final float contactScale;
    private final int[] heads = new int[BUCKETS];
    private final int[] next;

    /**
     * @param cell grid spacing; must be at least the largest contact distance between two bodies
     * @param contactScale fraction of the bounding radius used as collision radius. The circumscribed sphere
     *     overestimates a box; 0.72 is close to the mean of its inner and outer radius
     */
    public DebrisInteractions(BodyPool pool, float cell, float contactScale) {
        this.pool = pool;
        this.cell = cell;
        this.contactScale = contactScale;
        this.next = new int[pool.capacity];
    }

    /**
     * @param minRadius bodies smaller than this do not take part
     * @param maxRadius bodies larger than this do not take part; a sphere is too poor a fit for a whole tree
     * @param maxPairs hard cap on resolved contacts, bounding the worst case of a dense pile
     * @return number of contacts resolved
     */
    public int collide(float minRadius, float maxRadius, int maxPairs) {
        BodyPool p = this.pool;
        Arrays.fill(this.heads, -1);
        for (int i = 0; i < p.count; i++) {
            if (p.radius[i] >= minRadius && p.radius[i] <= maxRadius) {
                int b = bucket(this.cell(p.x[i]), this.cell(p.y[i]), this.cell(p.z[i]));
                this.next[i] = this.heads[b];
                this.heads[b] = i;
            }
        }
        int pairs = 0;
        for (int i = 0; i < p.count && pairs < maxPairs; i++) {
            if (p.radius[i] < minRadius || p.radius[i] > maxRadius || p.has(i, BodyPool.ASLEEP)) {
                continue;
            }
            int cx = this.cell(p.x[i]);
            int cy = this.cell(p.y[i]);
            int cz = this.cell(p.z[i]);
            for (int dx = -1; dx <= 1; dx++) {
                for (int dy = -1; dy <= 1; dy++) {
                    for (int dz = -1; dz <= 1; dz++) {
                        for (int j = this.heads[bucket(cx + dx, cy + dy, cz + dz)]; j >= 0; j = this.next[j]) {
                            // Two awake bodies would otherwise be resolved twice.
                            if (j == i || j < i && !p.has(j, BodyPool.ASLEEP)) {
                                continue;
                            }
                            if (this.resolve(i, j)) {
                                pairs++;
                            }
                        }
                    }
                }
            }
        }
        return pairs;
    }

    private boolean resolve(int a, int b) {
        BodyPool p = this.pool;
        float dx = (float) (p.x[b] - p.x[a]);
        float dy = (float) (p.y[b] - p.y[a]);
        float dz = (float) (p.z[b] - p.z[a]);
        float reach = (p.radius[a] + p.radius[b]) * this.contactScale;
        float d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= reach * reach || d2 < 1e-6f) {
            return false;
        }
        float d = (float) Math.sqrt(d2);
        float nx = dx / d;
        float ny = dy / d;
        float nz = dz / d;
        float ima = p.invMass[a];
        float imb = p.invMass[b];
        float total = ima + imb;
        float overlap = (reach - d) * 0.35f / total;
        p.x[a] -= nx * overlap * ima;
        p.y[a] -= ny * overlap * ima;
        p.z[a] -= nz * overlap * ima;
        float vn = (p.vx[b] - p.vx[a]) * nx + (p.vy[b] - p.vy[a]) * ny + (p.vz[b] - p.vz[a]) * nz;
        boolean asleep = p.has(b, BodyPool.ASLEEP);
        // A light touch must not wake a settled pile, or piles never come to rest.
        if (asleep && vn * vn * (imb / total) < 0.6f) {
            float j = Math.max(-vn, 0f);
            p.vx[a] -= nx * j;
            p.vy[a] -= ny * j;
            p.vz[a] -= nz * j;
            return true;
        }
        p.x[b] += nx * overlap * imb;
        p.y[b] += ny * overlap * imb;
        p.z[b] += nz * overlap * imb;
        p.wake(b);
        if (vn < 0f) {
            float e = Math.min(p.restitution[a], p.restitution[b]);
            float j = -(1f + e) * vn / total;
            p.vx[a] -= nx * j * ima;
            p.vy[a] -= ny * j * ima;
            p.vz[a] -= nz * j * ima;
            p.vx[b] += nx * j * imb;
            p.vy[b] += ny * j * imb;
            p.vz[b] += nz * j * imb;
            // Glancing hits exchange spin.
            float s = 0.5f * j * Math.min(ima, imb);
            p.wx[a] += ny * s;
            p.wz[a] -= nx * s;
            p.wx[b] -= ny * s;
            p.wz[b] += nx * s;
        }
        return true;
    }

    /**
     * Pushes every body near a blast outwards. {@code impulse} is momentum per square metre at one metre distance, so
     * light fragments are hurled away while boulders merely shift.
     */
    public int blast(double cx, double cy, double cz, float range, float impulse) {
        BodyPool p = this.pool;
        int moved = 0;
        for (int i = 0; i < p.count; i++) {
            float dx = (float) (p.x[i] - cx);
            float dy = (float) (p.y[i] - cy);
            float dz = (float) (p.z[i] - cz);
            float d2 = dx * dx + dy * dy + dz * dz;
            if (d2 > range * range) {
                continue;
            }
            float d = (float) Math.sqrt(d2) + 0.3f;
            float r = p.radius[i];
            float falloff = 1f - (d - 0.3f) / range;
            float dv = Math.min(impulse * 3.1f * r * r * falloff / (d * p.mass[i]), 26f);
            if (dv < 0.4f) {
                continue;
            }
            p.wake(i);
            p.vx[i] += dx / d * dv;
            p.vy[i] += (dy / d + 0.45f) * dv;
            p.vz[i] += dz / d * dv;
            float spin = dv * 0.6f / Math.max(r, 0.1f);
            p.wx[i] += dz / d * spin;
            p.wy[i] += (((i * 7919) & 15) / 7.5f - 1f) * spin * 0.5f;
            p.wz[i] -= dx / d * spin;
            moved++;
        }
        return moved;
    }

    private int cell(double v) {
        return (int) Math.floor(v / this.cell);
    }

    private static int bucket(int x, int y, int z) {
        return (x * 73856093 ^ y * 19349663 ^ z * 83492791) & BUCKETS - 1;
    }
}
