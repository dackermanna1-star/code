package dev.upheaval.core.structure;

import dev.upheaval.core.FastRandom;
import dev.upheaval.core.Matter;
import it.unimi.dsi.fastutil.floats.FloatArrayList;
import it.unimi.dsi.fastutil.ints.IntArrayList;
import it.unimi.dsi.fastutil.longs.Long2IntOpenHashMap;
import it.unimi.dsi.fastutil.longs.LongArrayList;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * Decides which blocks around a damaged area can no longer stand.
 *
 * <p>The connected region around the damage is explored breadth-first until it runs into anchors (undisturbed ground,
 * immovable blocks). Support then spreads outwards from the anchors as a stress value: standing on something is nearly
 * free, reaching sideways costs {@code 1/span} per block and hanging costs {@code 1/hang}. Blocks whose cheapest path
 * exceeds 1 fall, as do blocks with no path at all. Finally the weight of everything is summed down the support tree,
 * and members near the damage carrying more than their material can take are crushed, which is what brings down a hall
 * standing on its last pillar.
 *
 * <p>Exploration is incremental: call {@link #advance} with a node budget each tick until it returns true.
 */
public final class StructuralAnalysis {
    private static final int[] DX = {0, 1, -1, 0, 0, 0};
    private static final int[] DY = {-1, 0, 0, 0, 0, 1};
    private static final int[] DZ = {0, 0, 0, 1, -1, 0};
    private static final int BITS = 21;
    private static final int OFFSET = 1 << BITS - 1;
    private static final long MASK = (1L << BITS) - 1;
    private static final byte ANCHOR = 1;
    private static final byte GONE = 2;

    /**
     * @param influence radius in which natural ground has to prove that it is still attached to the rest of the world
     * @param cracked how much strength is left at the centre of that radius, 0..1; damage fades out towards its edge
     * @param strength multiplier on all material strengths
     * @param maxNodes exploration limit; whatever lies beyond it is assumed to be supported
     */
    public record Params(double x, double y, double z, float influence, float cracked, float strength, int maxNodes, long seed, boolean loads) {
    }

    /** @param stress how far past its limit the block was; at least 1 */
    public record Failure(int x, int y, int z, Matter matter, float stress) {
    }

    private final StructureView view;
    private final Params params;
    private final int baseX;
    private final int baseZ;
    private final Long2IntOpenHashMap index = new Long2IntOpenHashMap();
    private final LongArrayList keys = new LongArrayList();
    private final java.util.ArrayList<Matter> matters = new java.util.ArrayList<>();
    private byte[] state = new byte[256];
    private int cursor;
    private boolean truncated;

    // Heap entries: stress in the high word, node index in the low word.
    private long[] heap = new long[256];
    private int heapSize;

    public StructuralAnalysis(StructureView view, Params params, Iterable<int[]> removed) {
        this.view = view;
        this.params = params;
        this.baseX = (int) Math.floor(params.x);
        this.baseZ = (int) Math.floor(params.z);
        this.index.defaultReturnValue(-1);
        for (int[] p : removed) {
            for (int d = 0; d < 6; d++) {
                this.visit(p[0] + DX[d], p[1] + DY[d], p[2] + DZ[d]);
            }
        }
    }

    public int size() {
        return this.keys.size();
    }

    /** True if exploration hit its limit, so some support was assumed rather than proven. */
    public boolean truncated() {
        return this.truncated;
    }

    /** Explores up to {@code budget} more blocks. Returns true once the region is complete. */
    public boolean advance(int budget) {
        while (this.cursor < this.keys.size()) {
            if (budget-- <= 0) {
                return false;
            }
            int n = this.cursor++;
            if (this.state[n] == ANCHOR) {
                continue;
            }
            if (n >= this.params.maxNodes) {
                this.state[n] = ANCHOR;
                this.truncated = true;
                continue;
            }
            long key = this.keys.getLong(n);
            int x = x(key);
            int y = y(key);
            int z = z(key);
            for (int d = 0; d < 6; d++) {
                this.visit(x + DX[d], y + DY[d], z + DZ[d]);
            }
        }
        return true;
    }

    private void visit(int x, int y, int z) {
        long key = key(x, y, z);
        if (this.index.containsKey(key)) {
            return;
        }
        boolean fixed = this.view.immovable(x, y, z);
        Matter m = fixed ? Matter.ROCK : this.view.matter(x, y, z);
        if (m == null) {
            return;
        }
        int n = this.keys.size();
        this.index.put(key, n);
        this.keys.add(key);
        this.matters.add(m);
        if (n >= this.state.length) {
            this.state = java.util.Arrays.copyOf(this.state, this.state.length * 2);
        }
        this.state[n] = fixed || this.view.natural(x, y, z) && this.distance(x, y, z) > this.params.influence ? ANCHOR : 0;
    }

    private float distance(int x, int y, int z) {
        double dx = x + 0.5 - this.params.x;
        double dy = y + 0.5 - this.params.y;
        double dz = z + 0.5 - this.params.z;
        return (float) Math.sqrt(dx * dx + dy * dy + dz * dz);
    }

    /** Runs the support and load passes. Call once, after {@link #advance} has returned true. */
    public List<Failure> solve() {
        int n = this.keys.size();
        float[] stress = new float[n];
        int[] parent = new int[n];
        float[] load = new float[n];
        float[] overload = new float[n];
        IntArrayList order = new IntArrayList(n);
        // Crushing a member re-routes its load, which can crush the next one. A few rounds settle in practice.
        for (int round = 0; round < 4; round++) {
            this.spreadSupport(stress, parent, order);
            if (!this.params.loads || !this.crush(stress, parent, order, load, overload)) {
                break;
            }
        }
        List<Failure> out = new java.util.ArrayList<>();
        for (int i = 0; i < n; i++) {
            if (this.state[i] == ANCHOR || stress[i] <= 1f && this.state[i] != GONE) {
                continue;
            }
            long key = this.keys.getLong(i);
            float s = this.state[i] == GONE ? overload[i] : Math.min(stress[i], 9f);
            out.add(new Failure(x(key), y(key), z(key), this.matters.get(i), s));
        }
        return out;
    }

    private void spreadSupport(float[] stress, int[] parent, IntArrayList order) {
        int n = this.keys.size();
        order.clear();
        this.heapSize = 0;
        for (int i = 0; i < n; i++) {
            boolean anchor = this.state[i] == ANCHOR;
            stress[i] = anchor ? 0f : Float.MAX_VALUE;
            parent[i] = -1;
            if (anchor) {
                this.push(0f, i);
            }
        }
        while (this.heapSize > 0) {
            long top = this.pop();
            int u = (int) top;
            float s = Float.intBitsToFloat((int) (top >>> 32));
            if (s > stress[u]) {
                continue;
            }
            order.add(u);
            if (s > 1f) {
                continue;
            }
            long key = this.keys.getLong(u);
            int x = x(key);
            int y = y(key);
            int z = z(key);
            for (int d = 0; d < 6; d++) {
                int v = this.index.get(key(x + DX[d], y + DY[d], z + DZ[d]));
                if (v < 0 || this.state[v] != 0) {
                    continue;
                }
                float next = s + this.cost(u, v, DY[d]);
                if (next < stress[v]) {
                    stress[v] = next;
                    parent[v] = u;
                    this.push(next, v);
                }
            }
        }
    }

    /** Cost for block v to be held by block u, where dy is v's position relative to u. */
    private float cost(int u, int v, int dy) {
        Matter a = this.matters.get(u);
        Matter b = this.matters.get(v);
        long key = this.keys.getLong(v);
        int x = x(key);
        int y = y(key);
        int z = z(key);
        float strength = this.params.strength * (0.7f + 0.6f * FastRandom.hash(x, y, z, this.params.seed));
        float d = this.distance(x, y, z);
        if (d < this.params.influence) {
            strength *= this.params.cracked + (1f - this.params.cracked) * d / this.params.influence;
        }
        // Something heavy cannot lean on something flimsy.
        float imbalance = Math.max(b.density / a.density - 1f, 0f);
        strength /= 1f + imbalance * 0.8f;
        if (dy > 0) {
            // Resting on top. Sand on leaves is still a bad idea.
            return 0.004f + 0.05f * imbalance;
        }
        float reach = dy < 0 ? Math.min(a.hang, b.hang) : Math.min(a.span, b.span);
        return 1f / Math.max(reach * strength, 0.05f);
    }

    private boolean crush(float[] stress, int[] parent, IntArrayList order, float[] load, float[] overload) {
        java.util.Arrays.fill(load, 0f);
        boolean broken = false;
        float zone = this.params.influence * 1.8f + 2f;
        // The settling order is increasing in stress, so walking it backwards visits children before parents.
        for (int k = order.size() - 1; k >= 0; k--) {
            int i = order.getInt(k);
            if (stress[i] > 1f || this.state[i] != 0) {
                continue;
            }
            Matter m = this.matters.get(i);
            load[i] += m.density * 0.001f;
            float limit = m.capacity * this.params.strength;
            if (load[i] > limit) {
                long key = this.keys.getLong(i);
                if (this.distance(x(key), y(key), z(key)) < zone) {
                    this.state[i] = GONE;
                    overload[i] = load[i] / limit;
                    broken = true;
                    continue;
                }
            }
            if (parent[i] >= 0) {
                load[parent[i]] += load[i];
            }
        }
        return broken;
    }

    private void push(float s, int node) {
        if (this.heapSize == this.heap.length) {
            this.heap = java.util.Arrays.copyOf(this.heap, this.heap.length * 2);
        }
        // Stress is never negative, so its raw bits order the same way as the float.
        long e = (long) Float.floatToRawIntBits(s) << 32 | node;
        int i = this.heapSize++;
        while (i > 0) {
            int up = i - 1 >> 1;
            if (this.heap[up] <= e) {
                break;
            }
            this.heap[i] = this.heap[up];
            i = up;
        }
        this.heap[i] = e;
    }

    private long pop() {
        long top = this.heap[0];
        long e = this.heap[--this.heapSize];
        int i = 0;
        while (true) {
            int c = 2 * i + 1;
            if (c >= this.heapSize) {
                break;
            }
            if (c + 1 < this.heapSize && this.heap[c + 1] < this.heap[c]) {
                c++;
            }
            if (this.heap[c] >= e) {
                break;
            }
            this.heap[i] = this.heap[c];
            i = c;
        }
        this.heap[i] = e;
        return top;
    }

    /** Material the analysis recorded at a position, or null if it was never part of the region. */
    public @Nullable Matter recorded(int x, int y, int z) {
        int i = this.index.get(key(x, y, z));
        return i < 0 ? null : this.matters.get(i);
    }

    /** Packs a position relative to the event, 21 bits per axis, so it works anywhere in the world. */
    private long key(int x, int y, int z) {
        return (x - this.baseX + OFFSET & MASK) << 2 * BITS | (y + OFFSET & MASK) << BITS | z - this.baseZ + OFFSET & MASK;
    }

    private int x(long k) {
        return (int) (k >>> 2 * BITS & MASK) - OFFSET + this.baseX;
    }

    private int y(long k) {
        return (int) (k >>> BITS & MASK) - OFFSET;
    }

    private int z(long k) {
        return (int) (k & MASK) - OFFSET + this.baseZ;
    }
}
