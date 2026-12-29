package dev.upheaval.client.sim;

import dev.upheaval.core.FastRandom;
import dev.upheaval.core.Matter;
import dev.upheaval.net.ChunkEndPayload;
import dev.upheaval.net.ChunkSpawnPayload;
import dev.upheaval.net.ChunkSyncPayload;
import it.unimi.dsi.fastutil.ints.Int2ObjectOpenHashMap;
import it.unimi.dsi.fastutil.objects.ObjectIterator;
import java.util.Collection;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.block.state.BlockState;
import org.joml.Quaternionf;
import org.joml.Vector3f;

/** Client copies of the server's heavy chunks, interpolated between network updates. */
public final class ChunkViews {
    private static final int SYNC_TICKS = 2;

    public static final class View {
        public final int id;
        public final ChunkMesh mesh;
        /** Most common material, which decides sound and dust. */
        public final Matter matter;
        public final BlockLook look;
        public final float mass;
        public int light;
        private double fromX, fromY, fromZ, toX, toY, toZ;
        private final Quaternionf from = new Quaternionf();
        private final Quaternionf to = new Quaternionf();
        private int age;
        private int span = SYNC_TICKS;
        private int leaving = -1;
        /** Metres per second and radians per second, estimated from updates. */
        public final Vector3f velocity = new Vector3f();
        public float spin;
        public int lastContact = -100;
        private int lastThud = -100;
        private float lastThudSpeed;
        public float rollPhase;

        private View(int id, BlockState[] states, ChunkMesh mesh) {
            this.id = id;
            this.mesh = mesh;
            float[] weight = new float[Matter.values().length];
            float total = 0f;
            for (BlockState s : states) {
                Matter m = BlockLook.of(s).matter;
                weight[m.ordinal()] += m.density;
                total += m.density;
            }
            int best = 0;
            for (int i = 1; i < weight.length; i++) {
                best = weight[i] > weight[best] ? i : best;
            }
            this.matter = Matter.byId(best);
            BlockLook found = BlockLook.of(states[0]);
            for (BlockState s : states) {
                if (BlockLook.of(s).matter == this.matter) {
                    found = BlockLook.of(s);
                    break;
                }
            }
            this.look = found;
            this.mass = total;
        }

        private float progress(float partial) {
            float t = (this.age + partial) / this.span;
            return t < 0f ? 0f : Math.min(t, 1f);
        }

        public double x(float partial) {
            return this.fromX + (this.toX - this.fromX) * this.progress(partial);
        }

        public double y(float partial) {
            return this.fromY + (this.toY - this.fromY) * this.progress(partial);
        }

        public double z(float partial) {
            return this.fromZ + (this.toZ - this.fromZ) * this.progress(partial);
        }

        public Quaternionf rotation(float partial, Quaternionf out) {
            return this.from.slerp(this.to, this.progress(partial), out);
        }

        private void retarget(double x, double y, double z, float qx, float qy, float qz, float qw, int span) {
            this.fromX = this.x(0f);
            this.fromY = this.y(0f);
            this.fromZ = this.z(0f);
            this.rotation(0f, this.from);
            this.toX = x;
            this.toY = y;
            this.toZ = z;
            this.to.set(qx, qy, qz, qw).normalize();
            this.age = 0;
            this.span = span;
            float inv = 20f / span;
            this.velocity.set((float) (x - this.fromX) * inv, (float) (y - this.fromY) * inv, (float) (z - this.fromZ) * inv);
            float dot = Math.min(Math.abs(this.from.dot(this.to)), 1f);
            this.spin = 2f * (float) Math.acos(dot) * inv;
        }
    }

    /** Receives what chunks hit. */
    public interface HitListener {
        void chunkHit(View view, double x, double y, double z, float normalY, float speed);
    }

    private final Int2ObjectOpenHashMap<View> views = new Int2ObjectOpenHashMap<>();
    private final BlockPos.MutableBlockPos cursor = new BlockPos.MutableBlockPos();
    private int ticks;

    public Collection<View> all() {
        return this.views.values();
    }

    public int ticks() {
        return this.ticks;
    }

    public void spawn(ClientLevel level, ChunkSpawnPayload p, FastRandom rng) {
        BlockPos at = BlockPos.containing(p.x(), p.y(), p.z());
        View v = new View(p.id(), p.states(), ChunkMesh.bake(level, at, p.offsets(), p.states(), rng.nextLong() >>> 16));
        v.fromX = v.toX = p.x();
        v.fromY = v.toY = p.y();
        v.fromZ = v.toZ = p.z();
        v.from.set(p.rotation()[0], p.rotation()[1], p.rotation()[2], p.rotation()[3]);
        v.to.set(v.from);
        v.light = this.brightest(level, v);
        this.views.put(v.id, v);
    }

    public void sync(ChunkSyncPayload p, HitListener listener) {
        for (int i = 0; i < p.ids().length; i++) {
            View v = this.views.get(p.ids()[i]);
            if (v != null && v.leaving < 0) {
                int o = i * 7;
                float[] f = p.poses();
                v.retarget(p.originX() + f[o], p.originY() + f[o + 1], p.originZ() + f[o + 2], f[o + 3], f[o + 4], f[o + 5], f[o + 6], SYNC_TICKS);
            }
        }
        float[] h = p.hits();
        for (int i = 0; i + ChunkSyncPayload.HIT_STRIDE <= h.length; i += ChunkSyncPayload.HIT_STRIDE) {
            int index = (int) h[i];
            View v = index >= 0 && index < p.ids().length ? this.views.get(p.ids()[index]) : null;
            if (v != null) {
                v.lastContact = this.ticks;
                // A chunk rattling to rest reports contact after contact; only blows that stand out are events.
                int since = this.ticks - v.lastThud;
                if (since < 3 || since < 9 && h[i + 5] < v.lastThudSpeed * 1.3f) {
                    continue;
                }
                v.lastThud = this.ticks;
                v.lastThudSpeed = h[i + 5];
                listener.chunkHit(v, p.originX() + h[i + 1], p.originY() + h[i + 2], p.originZ() + h[i + 3], h[i + 4], h[i + 5]);
            }
        }
    }

    public void end(ChunkEndPayload p) {
        View v = this.views.get(p.id());
        if (v == null) {
            return;
        }
        if (p.easeTicks() <= 0) {
            this.views.remove(p.id());
            return;
        }
        float[] q = p.rotation();
        v.retarget(p.x(), p.y(), p.z(), q[0], q[1], q[2], q[3], p.easeTicks());
        v.leaving = p.easeTicks() + 1;
    }

    public void tick(ClientLevel level) {
        this.ticks++;
        ObjectIterator<View> it = this.views.values().iterator();
        while (it.hasNext()) {
            View v = it.next();
            v.age++;
            // Forget chunks the server has stopped talking about, e.g. after leaving their range.
            if (v.leaving >= 0 && --v.leaving <= 0 || v.age > 60) {
                it.remove();
                continue;
            }
            if ((this.ticks + v.id & 3) == 0) {
                // Light engine updates trail behind the removal of blocks, so let brightness fall only gradually.
                int now = this.brightest(level, v);
                v.light = Math.max(now & 0xFFFF, (v.light & 0xFFFF) - 24) | Math.max(now >>> 16, (v.light >>> 16) - 24) << 16;
            }
        }
    }

    /** The centre of a chunk may still be inside the rock it came from, so the light around it counts instead. */
    private int brightest(ClientLevel level, View v) {
        double reach = v.mesh.radius * 0.6 + 0.5;
        int block = 0;
        int sky = 0;
        for (int k = 0; k < 6; k++) {
            double dx = k == 0 ? reach : k == 1 ? -reach : 0;
            double dy = k == 2 ? reach : k == 3 ? 0 : 0.3;
            double dz = k == 4 ? reach : k == 5 ? -reach : 0;
            int l = LevelRenderer.getLightColor(level, this.cursor.set(v.x(0f) + dx, v.y(0f) + dy, v.z(0f) + dz));
            block = Math.max(block, l & 0xFFFF);
            sky = Math.max(sky, l >>> 16);
        }
        return block | sky << 16;
    }

    public void clear() {
        this.views.clear();
    }
}
