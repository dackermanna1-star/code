package dev.upheaval.client.sim;

import dev.upheaval.config.UpheavalConfig;
import dev.upheaval.core.FastRandom;
import dev.upheaval.core.Matter;
import dev.upheaval.core.ShapeFamily;
import dev.upheaval.core.physics.BodyPool;
import dev.upheaval.core.physics.BodySolver;
import dev.upheaval.core.physics.DebrisInteractions;
import dev.upheaval.core.physics.Hulls;
import dev.upheaval.core.physics.VoxelField;
import dev.upheaval.world.LevelVoxelField;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.client.renderer.texture.TextureAtlasSprite;
import net.minecraft.core.BlockPos;
import net.minecraft.world.phys.Vec3;

/** Visual fragments: purely client-side rigid bodies that never affect gameplay. */
public final class FragmentSystem {
    private static final float DT = 0.05f;
    /** Fragments below this size take the single-point collision path. */
    private static final float DETAIL_SIZE = 0.055f;
    /** Fragments that may break up per tick. */
    private static final int MAX_SPLITS = 24;

    /** Callbacks into the effects layer. */
    public interface Listener {
        void fragmentImpact(int index, double x, double y, double z, float nx, float ny, float nz, float speed);

        void fragmentTrail(int index);
    }

    public final FragmentPool pool;
    private final BodySolver solver;
    private final DebrisInteractions interactions;
    private final FastRandom rng;
    private final BlockPos.MutableBlockPos cursor = new BlockPos.MutableBlockPos();
    private int ticks;
    private int splits;

    public FragmentSystem(int capacity, FastRandom rng) {
        this.pool = new FragmentPool(capacity);
        this.solver = new BodySolver(this.pool);
        this.interactions = new DebrisInteractions(this.pool, 1.25f, 0.72f);
        this.rng = rng;
    }

    /**
     * @param size characteristic half extent in blocks
     * @return index of the new fragment, or -1
     */
    public int spawn(BlockLook look, ShapeFamily family, int tint, double x, double y, double z, float size, float vx, float vy, float vz, int light) {
        if (this.pool.capacity == 0 || this.pool.isFull() && !this.evict()) {
            return -1;
        }
        FastRandom r = this.rng;
        float hx = size * r.range(0.75f, 1.2f);
        float hy = size * r.range(0.6f, 1.05f);
        float hz = size * r.range(0.75f, 1.2f);
        switch (family) {
            case BRICK -> {
                hx = size * r.range(1.0f, 1.5f);
                hy = size * r.range(0.5f, 0.75f);
                hz = size * r.range(0.6f, 0.9f);
            }
            case SPLINTER -> {
                hx = size * r.range(0.16f, 0.32f);
                hy = size * r.range(1.3f, 2.5f);
                hz = size * r.range(0.10f, 0.22f);
            }
            case SHARD, PLATE -> hy = Math.max(size * 0.07f, 0.008f);
            case LEAF -> hy = 0.004f;
            case BLADE -> {
                hx = r.range(0.018f, 0.034f);
                hy = 0.004f;
                hz = size * r.range(1.0f, 1.9f);
            }
            default -> {
            }
        }
        FragmentPool p = this.pool;
        int i = p.add(look.matter, x, y, z, hx, hy, hz, 0.6f, Hulls.forFamily(family));
        if (i < 0) {
            return -1;
        }
        // Uniform random orientation.
        float u1 = r.next();
        float a = r.next() * 6.2832f;
        float b = r.next() * 6.2832f;
        float s1 = (float) Math.sqrt(1f - u1);
        float s2 = (float) Math.sqrt(u1);
        p.setRotation(i, s1 * (float) Math.sin(a), s1 * (float) Math.cos(a), s2 * (float) Math.sin(b), s2 * (float) Math.cos(b));
        p.setVelocity(i, vx, vy, vz);
        float speed = (float) Math.sqrt(vx * vx + vy * vy + vz * vz);
        float spin = Math.min(1.5f + speed * 0.5f / (size + 0.12f) * 0.35f, 18f);
        p.setSpin(i, r.signed() * spin, r.signed() * spin, r.signed() * spin);
        p.set(i, BodyPool.PLATE, family.isPlate());
        p.family[i] = (byte) family.ordinal();
        p.variant[i] = (byte) r.nextInt(16);
        p.generation[i] = 0;
        p.light[i] = light;
        p.trail[i] = 0f;
        p.broken[i] = 0f;
        p.life[i] = UpheavalConfig.client().debrisLifetime * r.range(0.55f, 1.3f) * (0.35f + 0.65f * Math.min(size / 0.18f, 1f));
        this.texture(i, look, family, tint, size);
        return i;
    }

    private void texture(int i, BlockLook look, ShapeFamily family, int tint, float size) {
        FragmentPool p = this.pool;
        boolean top = family == ShapeFamily.LEAF || family == ShapeFamily.BLADE;
        TextureAtlasSprite s = top && look.matter != Matter.PLANT ? look.top : look.sprite;
        float w = s.getU1() - s.getU0();
        float h = s.getV1() - s.getV0();
        float half = Math.min(Math.max(size, 0.04f), 0.47f);
        float hu = half * w;
        float hv = half * h;
        if (family == ShapeFamily.BLADE) {
            // One or two texels wide, which reads as a single stalk.
            hu = w * 0.045f;
            hv = h * 0.3f;
        } else if (family == ShapeFamily.LEAF) {
            hu = w * 0.16f;
            hv = h * 0.16f;
        }
        p.su[i] = hu;
        p.sv[i] = hv;
        p.cu[i] = s.getU0() + hu + this.rng.next() * (w - 2 * hu);
        p.cv[i] = s.getV0() + hv + this.rng.next() * (h - 2 * hv);
        p.tint[i] = top && (look.topTinted || look.tinted) || look.tinted ? tint : -1;
        p.topU[i] = p.cu[i];
        p.topV[i] = p.cv[i];
        p.topTint[i] = p.tint[i];
        if (family == ShapeFamily.CLOD && look.top != look.sprite) {
            TextureAtlasSprite t = look.top;
            float tw = t.getU1() - t.getU0();
            float th = t.getV1() - t.getV0();
            p.topU[i] = t.getU0() + hu + this.rng.next() * Math.max(tw - 2 * hu, 0f);
            p.topV[i] = t.getV0() + hv + this.rng.next() * Math.max(th - 2 * hv, 0f);
            p.topTint[i] = look.topTinted ? tint : -1;
        }
    }

    /** Breaks a fragment into smaller ones of the same material. The original is removed. */
    private void split(int i, float speed) {
        FragmentPool p = this.pool;
        float size = Math.max(p.hx[i], Math.max(p.hy[i], p.hz[i]));
        int pieces = 2 + this.rng.nextInt(3);
        ShapeFamily family = ShapeFamily.values()[p.family[i]];
        Matter m = p.matterOf(i);
        double x = p.x[i];
        double y = p.y[i];
        double z = p.z[i];
        float vx = p.vx[i];
        float vy = p.vy[i];
        float vz = p.vz[i];
        float cu = p.cu[i];
        float cv = p.cv[i];
        float su = p.su[i] * 0.55f;
        float sv = p.sv[i] * 0.55f;
        int tint = p.tint[i];
        int light = p.light[i];
        float life = p.life[i];
        byte generation = (byte) (p.generation[i] + 1);
        p.remove(i);
        for (int k = 0; k < pieces && !p.isFull(); k++) {
            float s = size * this.rng.range(0.3f, 0.62f);
            float hy = family.isPlate() ? Math.max(s * 0.07f, 0.008f) : s * this.rng.range(0.55f, 1f);
            int n = p.add(m, x + this.rng.signed() * size * 0.4, y + this.rng.next() * size * 0.4, z + this.rng.signed() * size * 0.4,
                s * this.rng.range(0.7f, 1.1f), hy, s * this.rng.range(0.7f, 1.1f), 0.6f, Hulls.forFamily(family));
            float kick = 0.5f + speed * 0.22f;
            p.setVelocity(n, vx * 0.7f + this.rng.signed() * kick, Math.abs(vy) * 0.25f + this.rng.next() * kick, vz * 0.7f + this.rng.signed() * kick);
            p.setSpin(n, this.rng.signed() * 12f, this.rng.signed() * 12f, this.rng.signed() * 12f);
            p.set(n, BodyPool.PLATE, family.isPlate());
            p.family[n] = (byte) family.ordinal();
            p.variant[n] = (byte) this.rng.nextInt(16);
            p.generation[n] = generation;
            p.cu[n] = p.topU[n] = cu + this.rng.signed() * su * 0.8f;
            p.cv[n] = p.topV[n] = cv + this.rng.signed() * sv * 0.8f;
            p.su[n] = su;
            p.sv[n] = sv;
            p.tint[n] = p.topTint[n] = tint;
            p.light[n] = light;
            p.life[n] = life * this.rng.range(0.5f, 0.9f);
            p.trail[n] = 0f;
            p.broken[n] = 0f;
        }
    }

    private boolean breaks(int i, float speed) {
        FragmentPool p = this.pool;
        float size = Math.max(p.hx[i], p.hz[i]);
        return size > 0.13f && p.generation[i] < 2 && this.splits > 0 && p.broken[i] == 0f && speed > p.matterOf(i).crackSpeed * 0.95f;
    }

    /** Makes room by dropping an old, settled fragment. A handful of random probes is as good as a full scan here. */
    private boolean evict() {
        int best = -1;
        float worth = Float.MAX_VALUE;
        for (int k = 0; k < 10; k++) {
            int i = this.rng.nextInt(this.pool.count);
            float w = (this.pool.has(i, BodyPool.ASLEEP) ? 0f : 100f) + this.pool.radius[i] * 20f - this.pool.age[i];
            if (w < worth) {
                worth = w;
                best = i;
            }
        }
        if (best < 0) {
            return false;
        }
        this.pool.remove(best);
        return true;
    }

    public void tick(ClientLevel level, LevelVoxelField field, Wind wind, Vec3 camera, float quality, Listener listener) {
        this.ticks++;
        this.splits = MAX_SPLITS;
        UpheavalConfig.Client cfg = UpheavalConfig.client();
        FragmentPool p = this.pool;
        this.solver.windX = wind.x;
        this.solver.windZ = wind.z;
        this.solver.wetness = 1f - 0.25f * level.getRainLevel(1f);
        double range = cfg.simulationRange * 1.25;
        // Beyond this distance nobody can tell a hull from a point.
        double detail = switch (cfg.collisionQuality) {
            case 0 -> 0;
            case 1 -> 18 * quality;
            default -> 44 * quality;
        };
        for (int i = p.count - 1; i >= 0; i--) {
            if (p.age[i] > p.life[i]) {
                p.remove(i);
                continue;
            }
            double dx = p.x[i] - camera.x;
            double dy = p.y[i] - camera.y;
            double dz = p.z[i] - camera.z;
            double d2 = dx * dx + dy * dy + dz * dz;
            if (d2 > range * range || p.y[i] < level.getMinY() - 16) {
                p.remove(i);
                continue;
            }
            boolean asleep = p.has(i, BodyPool.ASLEEP);
            int phase = this.ticks + i;
            if (asleep && (phase & 15) == 0 && !this.supported(i, field)) {
                p.wake(i);
                asleep = false;
            }
            if ((phase & (asleep ? 63 : 7)) == 0) {
                int now = LevelRenderer.getLightColor(level, this.cursor.set(p.x[i], p.y[i] + 0.1, p.z[i]));
                // Never darken abruptly: a fragment may start out inside a block whose removal the light has yet to notice.
                p.light[i] = Math.max(now & 0xFFFF, (p.light[i] & 0xFFFF) - 48) | Math.max(now >>> 16, (p.light[i] >>> 16) - 48) << 16;
            }
            if (!asleep) {
                float size = Math.max(p.hx[i], Math.max(p.hy[i], p.hz[i]));
                p.set(i, BodyPool.SIMPLE, size < DETAIL_SIZE || d2 > detail * detail);
                if (p.trail[i] > 0f) {
                    p.trail[i] -= DT;
                    listener.fragmentTrail(i);
                }
            }
            this.solver.step(i, field, DT, (body, x, y, z, nx, ny, nz, speed) -> {
                if (speed > 1.8f) {
                    listener.fragmentImpact(body, x, y, z, nx, ny, nz, speed);
                    if (this.breaks(body, speed)) {
                        // The body is still being solved, so take it apart once everything has moved.
                        p.broken[body] = speed;
                        this.splits--;
                    }
                }
            });
        }
        if (this.splits < MAX_SPLITS) {
            for (int i = p.count - 1; i >= 0; i--) {
                if (p.broken[i] > 0f) {
                    this.split(i, p.broken[i]);
                }
            }
        }
        if (cfg.debrisCollisions && quality > 0.4f && p.count > 1) {
            this.interactions.collide(0.11f, 1.1f, (int) (500 * quality));
        }
    }

    private boolean supported(int i, LevelVoxelField field) {
        FragmentPool p = this.pool;
        float reach = p.radius[i] + 0.12f;
        int x = (int) Math.floor(p.x[i]);
        int z = (int) Math.floor(p.z[i]);
        int below = field.cell(x, (int) Math.floor(p.y[i] - reach), z);
        int here = field.cell(x, (int) Math.floor(p.y[i]), z);
        if (here == VoxelField.SOLID) {
            return false;
        }
        return below == VoxelField.SOLID || below == VoxelField.PARTIAL || here == VoxelField.PARTIAL
            // Resting on other debris or on a ledge corner; let it be unless the space below is really open.
            || field.cell(x, (int) Math.floor(p.y[i] - reach) - 1, z) == VoxelField.SOLID && p.age[i] > 3f;
    }

    public void blast(double x, double y, double z, float range, float impulse) {
        this.interactions.blast(x, y, z, range, impulse);
    }

    /** Shoves fragments out of the way of something large and moving. */
    public void sweep(double x, double y, double z, float radius, float vx, float vy, float vz) {
        FragmentPool p = this.pool;
        float r2 = radius * radius;
        float speed = (float) Math.sqrt(vx * vx + vy * vy + vz * vz);
        for (int i = 0; i < p.count; i++) {
            float dx = (float) (p.x[i] - x);
            float dy = (float) (p.y[i] - y);
            float dz = (float) (p.z[i] - z);
            float d2 = dx * dx + dy * dy + dz * dz;
            if (d2 > r2 || d2 < 1e-4f) {
                continue;
            }
            float inv = 1f / (float) Math.sqrt(d2);
            float away = (vx * dx + vy * dy + vz * dz) * inv;
            if (away <= 0.2f) {
                continue;
            }
            float light = Math.min(60f / (p.mass[i] + 20f), 1f);
            p.wake(i);
            p.vx[i] += (dx * inv * away * 0.8f + vx * 0.25f - p.vx[i] * 0.2f) * light;
            p.vy[i] += (Math.max(dy * inv, 0f) * away * 0.6f + speed * 0.10f) * light;
            p.vz[i] += (dz * inv * away * 0.8f + vz * 0.25f - p.vz[i] * 0.2f) * light;
        }
    }

    public void clear() {
        this.pool.clear();
    }
}
