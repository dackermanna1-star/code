package dev.upheaval.server;

import dev.upheaval.Upheaval;
import dev.upheaval.config.UpheavalConfig;
import dev.upheaval.core.FastRandom;
import dev.upheaval.core.Matter;
import dev.upheaval.core.physics.BodyPool;
import dev.upheaval.core.physics.BodySolver;
import dev.upheaval.core.physics.DebrisInteractions;
import dev.upheaval.net.ChunkEndPayload;
import dev.upheaval.net.ChunkSpawnPayload;
import dev.upheaval.net.ChunkSyncPayload;
import dev.upheaval.net.DestructionPayload;
import dev.upheaval.net.UpheavalNetworking;
import dev.upheaval.registry.RubbleBlock;
import dev.upheaval.world.LevelVoxelField;
import dev.upheaval.world.Materials;
import it.unimi.dsi.fastutil.floats.FloatArrayList;
import it.unimi.dsi.fastutil.ints.IntArrayList;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.damagesource.DamageType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.AABB;
import org.joml.Matrix3f;
import org.joml.Quaternionf;
import org.joml.Vector3f;

/**
 * The gameplay-relevant half of the debris simulation: chunks of real blocks, simulated on the server, that crush what
 * they land on and turn back into terrain when they stop. They are not entities; one packet per player per update
 * carries all of them.
 */
final class HeavyBodies {
    static final double VIEW_RANGE = 192;
    private static final float DT = 0.05f;
    private static final int SYNC_INTERVAL = 2;
    private static final int EASE_TICKS = 5;
    private static final float MAX_AGE = 40f;
    private static final float SHRINK = 0.045f;
    private static final ResourceKey<DamageType> CRUSHED = ResourceKey.create(Registries.DAMAGE_TYPE, Upheaval.id("crushed"));

    /** Offsets are block centres relative to the body centre, in half blocks. */
    static final class Piece {
        final int id;
        final byte[] offsets;
        final BlockState[] states;
        final int generation;
        final boolean tree;
        int easing;
        BlockPos[] cells;
        Direction.Axis[] axes;

        Piece(int id, byte[] offsets, BlockState[] states, int generation, boolean tree) {
            this.id = id;
            this.offsets = offsets;
            this.states = states;
            this.generation = generation;
            this.tree = tree;
        }
    }

    private static final class Pool extends BodyPool {
        final Piece[] piece;

        Pool(int capacity) {
            super(capacity);
            this.piece = new Piece[capacity];
        }

        @Override
        protected void move(int from, int to) {
            super.move(from, to);
            this.piece[to] = this.piece[from];
        }

        @Override
        public void remove(int i) {
            super.remove(i);
            this.piece[this.count] = null;
        }
    }

    private record Impact(Piece piece, double x, double y, double z, float normalY, float speed) {
    }

    private final ServerLevel level;
    private final DestructionManager manager;
    private final FastRandom rng;
    private final LevelVoxelField field;
    private final Pool pool;
    private final BodySolver solver;
    private final DebrisInteractions interactions;
    private final List<Impact> impacts = new ArrayList<>();
    private final List<Impact> unsent = new ArrayList<>();
    private int nextId;
    private int ticks;

    HeavyBodies(ServerLevel level, DestructionManager manager, FastRandom rng) {
        this.level = level;
        this.manager = manager;
        this.rng = rng;
        this.field = new LevelVoxelField(level);
        this.pool = new Pool(512);
        this.solver = new BodySolver(this.pool);
        this.interactions = new DebrisInteractions(this.pool, 3f, 0.55f);
    }

    int count() {
        return this.pool.count;
    }

    /** Whether anything is moving in a column of the world. */
    boolean anyWithin(int x0, int z0, int x1, int z1) {
        for (int i = 0; i < this.pool.count; i++) {
            if (this.pool.x[i] >= x0 && this.pool.x[i] < x1 && this.pool.z[i] >= z0 && this.pool.z[i] < z1) {
                return true;
            }
        }
        return false;
    }

    int free() {
        return Math.max(UpheavalConfig.world().maxHeavyBodies - this.pool.count, 0);
    }

    /** Makes one rigid chunk out of blocks that have just been taken out of the world. */
    boolean spawn(List<BlockPos> positions, List<BlockState> states, Vector3f velocity, Vector3f spin, boolean tree) {
        int n = positions.size();
        if (n == 0 || n > ChunkSpawnPayload.MAX_BLOCKS || this.free() <= 0) {
            return false;
        }
        int x0 = Integer.MAX_VALUE;
        int y0 = Integer.MAX_VALUE;
        int z0 = Integer.MAX_VALUE;
        int x1 = Integer.MIN_VALUE;
        int y1 = Integer.MIN_VALUE;
        int z1 = Integer.MIN_VALUE;
        for (BlockPos p : positions) {
            x0 = Math.min(x0, p.getX());
            y0 = Math.min(y0, p.getY());
            z0 = Math.min(z0, p.getZ());
            x1 = Math.max(x1, p.getX());
            y1 = Math.max(y1, p.getY());
            z1 = Math.max(z1, p.getZ());
        }
        if (x1 - x0 > 60 || y1 - y0 > 60 || z1 - z0 > 60) {
            return false;
        }
        byte[] offsets = new byte[n * 3];
        for (int i = 0; i < n; i++) {
            BlockPos p = positions.get(i);
            offsets[i * 3] = (byte) (2 * p.getX() - x0 - x1);
            offsets[i * 3 + 1] = (byte) (2 * p.getY() - y0 - y1);
            offsets[i * 3 + 2] = (byte) (2 * p.getZ() - z0 - z1);
        }
        return this.add(offsets, states.toArray(new BlockState[0]), (x0 + x1 + 1) * 0.5, (y0 + y1 + 1) * 0.5, (z0 + z1 + 1) * 0.5,
            new Quaternionf(), velocity, spin, 0, tree) >= 0;
    }

    private int add(byte[] offsets, BlockState[] states, double x, double y, double z, Quaternionf q, Vector3f velocity, Vector3f spin, int generation, boolean tree) {
        int n = states.length;
        float hx = 0.5f;
        float hy = 0.5f;
        float hz = 0.5f;
        float mass = 0f;
        int solidBlocks = 0;
        Matter heaviest = Materials.of(states[0]).matter();
        for (int i = 0; i < n; i++) {
            Matter m = Materials.of(states[i]).matter();
            mass += m.density;
            heaviest = m.density > heaviest.density ? m : heaviest;
            // Leaves add weight but do not hold a tree up off the ground.
            if (m != Matter.FOLIAGE || !tree) {
                solidBlocks++;
                hx = Math.max(hx, Math.abs(offsets[i * 3]) * 0.5f + 0.5f);
                hy = Math.max(hy, Math.abs(offsets[i * 3 + 1]) * 0.5f + 0.5f);
                hz = Math.max(hz, Math.abs(offsets[i * 3 + 2]) * 0.5f + 0.5f);
            }
        }
        if (solidBlocks == 0) {
            return -1;
        }
        float fill = mass / (8f * hx * hy * hz * heaviest.density);
        int i = this.pool.add(heaviest, x, y, z, hx, hy, hz, fill, contactPoints(offsets, states, tree, hx, hy, hz));
        if (i < 0) {
            return -1;
        }
        this.pool.setRotation(i, q.x, q.y, q.z, q.w);
        this.pool.setVelocity(i, velocity.x, velocity.y, velocity.z);
        this.pool.setSpin(i, spin.x, spin.y, spin.z);
        if (tree) {
            // The crown acts as a parachute and stops the trunk from rolling.
            this.pool.drag[i] *= 4f;
            this.pool.rolling[i] = 0.6f;
        }
        Piece piece = new Piece(this.nextId++ & 0x7FFFFFFF, offsets, states, generation, tree);
        this.pool.piece[i] = piece;
        UpheavalNetworking.broadcast(this.level, x, y, z, VIEW_RANGE, new ChunkSpawnPayload(piece.id, x, y, z, new float[] {q.x, q.y, q.z, q.w}, offsets, states));
        return i;
    }

    /** Block corners furthest out in 26 directions; a tight enough hull for any chunk shape at a bounded cost. */
    private static float[] contactPoints(byte[] offsets, BlockState[] states, boolean tree, float hx, float hy, float hz) {
        Set<Vector3f> points = new LinkedHashSet<>();
        for (int dx = -1; dx <= 1; dx++) {
            for (int dy = -1; dy <= 1; dy++) {
                for (int dz = -1; dz <= 1; dz++) {
                    if (dx == 0 && dy == 0 && dz == 0) {
                        continue;
                    }
                    float best = -Float.MAX_VALUE;
                    Vector3f found = null;
                    for (int i = 0; i < states.length; i++) {
                        if (tree && Materials.of(states[i]).matter() == Matter.FOLIAGE) {
                            continue;
                        }
                        // Zero components get a small tie-breaker so flat faces keep their outer corners.
                        float cx = offsets[i * 3] * 0.5f + (dx == 0 ? 0f : dx * (0.5f - SHRINK));
                        float cy = offsets[i * 3 + 1] * 0.5f + (dy == 0 ? 0f : dy * (0.5f - SHRINK));
                        float cz = offsets[i * 3 + 2] * 0.5f + (dz == 0 ? 0f : dz * (0.5f - SHRINK));
                        float score = cx * dx + cy * dy + cz * dz;
                        if (score > best) {
                            best = score;
                            found = new Vector3f(cx, cy, cz);
                        }
                    }
                    if (found != null) {
                        points.add(found);
                    }
                }
            }
        }
        float[] out = new float[points.size() * 3];
        int k = 0;
        for (Vector3f p : points) {
            out[k++] = p.x / hx;
            out[k++] = p.y / hy;
            out[k++] = p.z / hz;
        }
        return out;
    }

    void tick() {
        this.ticks++;
        this.field.tick();
        UpheavalConfig.World cfg = UpheavalConfig.world();
        this.solver.gravity = cfg.gravity;
        this.solver.wetness = this.level.isRaining() ? 0.75f : 1f;
        this.impacts.clear();
        for (int i = this.pool.count - 1; i >= 0; i--) {
            Piece piece = this.pool.piece[i];
            if (piece.easing > 0) {
                if (--piece.easing == 0) {
                    this.pool.remove(i);
                    this.materialise(piece);
                }
                continue;
            }
            this.solver.step(i, this.field, DT, (body, x, y, z, nx, ny, nz, speed) -> {
                if (speed > 1.6f) {
                    this.impacts.add(new Impact(piece, x, y, z, ny, speed));
                }
            });
            if (this.pool.y[i] < this.level.getMinY() - 24) {
                this.end(i);
            } else if (this.pool.has(i, BodyPool.ASLEEP) || this.pool.age[i] > MAX_AGE) {
                this.settle(i);
            } else if (this.pool.speedSqr(i) > 6f) {
                this.sweep(i, cfg);
            }
        }
        this.interactions.collide(0.4f, 2.6f, 400);
        this.unsent.addAll(this.impacts);
        for (Impact hit : this.impacts) {
            this.react(hit, cfg);
        }
        if (this.ticks % SYNC_INTERVAL == 0 && this.pool.count > 0) {
            this.sync();
        }
        if (this.pool.count == 0) {
            this.unsent.clear();
        }
    }

    /** Things a moving chunk ploughs through: foliage, panes, and living beings. */
    private void sweep(int i, UpheavalConfig.World cfg) {
        BodyPool p = this.pool;
        float speed = (float) Math.sqrt(p.speedSqr(i));
        if (cfg.entityDamage && speed > 3.5f) {
            double r = Math.min(p.radius[i], 2.5f) * 0.8;
            AABB box = new AABB(p.x[i] - r, p.y[i] - r, p.z[i] - r, p.x[i] + r, p.y[i] + r, p.z[i] + r);
            for (LivingEntity e : this.level.getEntitiesOfClass(LivingEntity.class, box, LivingEntity::isAlive)) {
                float damage = Math.min((float) Math.sqrt(p.mass[i] / 1000f) * (speed - 2.5f) * 0.9f, 40f) * cfg.entityDamageScale;
                if (damage >= 0.5f && e.hurtServer(this.level, new DamageSource(this.level.registryAccess().lookupOrThrow(Registries.DAMAGE_TYPE).getOrThrow(CRUSHED)), damage)) {
                    e.push(p.vx[i] * 0.03, 0.08, p.vz[i] * 0.03);
                    e.hurtMarked = true;
                }
            }
        }
        if (!cfg.impactDamage || (this.ticks + i & 1) != 0) {
            return;
        }
        Piece piece = this.pool.piece[i];
        Quaternionf q = new Quaternionf(p.qx[i], p.qy[i], p.qz[i], p.qw[i]);
        Vector3f o = new Vector3f();
        List<BlockPos> torn = new ArrayList<>();
        List<BlockState> tornStates = new ArrayList<>();
        int stride = Math.max(1, piece.states.length / 24);
        for (int k = 0; k < piece.states.length && torn.size() < 12; k += stride) {
            q.transform(o.set(piece.offsets[k * 3] * 0.5f, piece.offsets[k * 3 + 1] * 0.5f, piece.offsets[k * 3 + 2] * 0.5f));
            BlockPos pos = BlockPos.containing(p.x[i] + o.x, p.y[i] + o.y, p.z[i] + o.z);
            BlockState s = this.field.state(pos.getX(), pos.getY(), pos.getZ());
            if (s == null || s.isAir()) {
                continue;
            }
            Matter m = Materials.of(s).matter();
            if ((m == Matter.FOLIAGE || m == Matter.PLANT || m == Matter.GLASS) && s.getFluidState().isEmpty() && Protection.canMove(this.level, pos, s) && !torn.contains(pos)) {
                torn.add(pos);
                tornStates.add(s);
            }
        }
        for (BlockPos pos : torn) {
            this.manager.clear(pos);
            this.field.invalidate(pos.getX(), pos.getY(), pos.getZ());
        }
        if (!torn.isEmpty()) {
            p.vx[i] *= 0.96f;
            p.vy[i] *= 0.96f;
            p.vz[i] *= 0.96f;
            this.manager.announce(DestructionPayload.Kind.CRUMBLE, p.x[i], p.y[i], p.z[i], speed, torn, tornStates);
        }
    }

    private void react(Impact hit, UpheavalConfig.World cfg) {
        int i = this.indexOf(hit.piece);
        if (i < 0) {
            return;
        }
        Piece piece = hit.piece;
        Matter matter = this.pool.matterOf(i);
        if (cfg.impactDamage && hit.speed > 4f) {
            this.strike(hit, this.pool.mass[i]);
        }
        if (piece.tree) {
            // The first real contact strips the crown.
            if (hit.speed > 3.2f && this.pool.age[i] > 0.3f) {
                this.stripCrown(i);
            }
            return;
        }
        float limit = matter.crackSpeed * this.rng.range(0.85f, 1.5f);
        if (hit.speed < limit) {
            return;
        }
        if (piece.states.length > 1) {
            this.split(i, hit);
        } else if (this.rng.chance(0.45f)) {
            this.shatter(i, hit.speed);
        }
    }

    /** Impact energy against the block that was hit. Undisturbed ground just takes the blow. */
    private void strike(Impact hit, float mass) {
        BlockPos pos = BlockPos.containing(hit.x, hit.y - 0.2 * hit.normalY, hit.z);
        BlockState s = this.level.getBlockState(pos);
        if (s.isAir() || !s.getFluidState().isEmpty()) {
            return;
        }
        var m = Materials.of(s);
        if (m.natural() || !m.structural() || !Protection.canMove(this.level, pos, s)) {
            return;
        }
        float energy = 0.5f * mass * hit.speed * hit.speed / 1000f;
        float toughness = 9f * m.matter().crackSpeed * (1f + s.getBlock().defaultDestroyTime());
        if (energy > toughness * this.rng.range(0.7f, 1.6f)) {
            this.manager.clear(pos);
            this.field.invalidate(pos.getX(), pos.getY(), pos.getZ());
            this.manager.announce(DestructionPayload.Kind.CRUMBLE, hit.x, hit.y, hit.z, hit.speed, List.of(pos), List.of(s));
            this.manager.depositor().rubble(pos, Materials.rubbleKind(s), 1);
            this.manager.disturb(pos, 1.5f, 2);
        }
    }

    private void split(int i, Impact hit) {
        Piece piece = this.pool.piece[i];
        int n = piece.states.length;
        Vector3f cut = new Vector3f(this.rng.signed(), this.rng.signed() * 0.6f, this.rng.signed());
        if (cut.lengthSquared() < 0.01f) {
            cut.set(1, 0, 0);
        }
        cut.normalize();
        // Order blocks along the cut direction and break somewhere near the middle.
        Integer[] order = new Integer[n];
        for (int k = 0; k < n; k++) {
            order[k] = k;
        }
        java.util.Arrays.sort(order, Comparator.comparingDouble(k ->
            piece.offsets[k * 3] * cut.x + piece.offsets[k * 3 + 1] * cut.y + piece.offsets[k * 3 + 2] * cut.z));
        int at = Math.clamp(Math.round(n * this.rng.range(0.3f, 0.7f)), 1, n - 1);
        IntArrayList a = new IntArrayList();
        IntArrayList b = new IntArrayList();
        for (int k = 0; k < n; k++) {
            (k < at ? a : b).add(order[k].intValue());
        }
        Pose pose = this.pose(i);
        this.end(i);
        this.part(piece, pose, a, cut, -1f, piece.generation + 1);
        this.part(piece, pose, b, cut, 1f, piece.generation + 1);
        // The blocks along the fracture are what turns to dust.
        BlockState edge = piece.states[order[at]];
        BlockPos where = BlockPos.containing(pose.x, pose.y, pose.z);
        this.manager.announce(DestructionPayload.Kind.SHATTER, pose.x, pose.y, pose.z, hit.speed, List.of(where), List.of(edge));
    }

    private record Pose(double x, double y, double z, Quaternionf q, Vector3f v, Vector3f w) {
    }

    private Pose pose(int i) {
        BodyPool p = this.pool;
        return new Pose(p.x[i], p.y[i], p.z[i], new Quaternionf(p.qx[i], p.qy[i], p.qz[i], p.qw[i]), new Vector3f(p.vx[i], p.vy[i], p.vz[i]),
            new Vector3f(p.wx[i], p.wy[i], p.wz[i]));
    }

    private void part(Piece parent, Pose pose, IntArrayList members, Vector3f cut, float side, int generation) {
        int n = members.size();
        if (n == 0) {
            return;
        }
        int[] lo = {127, 127, 127};
        int[] hi = {-128, -128, -128};
        for (int m : members) {
            for (int a = 0; a < 3; a++) {
                lo[a] = Math.min(lo[a], parent.offsets[m * 3 + a]);
                hi[a] = Math.max(hi[a], parent.offsets[m * 3 + a]);
            }
        }
        byte[] offsets = new byte[n * 3];
        BlockState[] states = new BlockState[n];
        for (int k = 0; k < n; k++) {
            int m = members.getInt(k);
            states[k] = parent.states[m];
            for (int a = 0; a < 3; a++) {
                // lo + hi is even because all members share the parent's lattice parity per axis.
                offsets[k * 3 + a] = (byte) (parent.offsets[m * 3 + a] - (lo[a] + hi[a]) / 2);
            }
        }
        Vector3f shift = pose.q.transform(new Vector3f((lo[0] + hi[0]) * 0.25f, (lo[1] + hi[1]) * 0.25f, (lo[2] + hi[2]) * 0.25f));
        Vector3f kick = pose.q.transform(new Vector3f(cut)).mul(side * this.rng.range(0.4f, 1.4f));
        Vector3f v = new Vector3f(pose.v).add(new Vector3f(pose.w).cross(shift)).add(kick).add(0, this.rng.range(0f, 0.6f), 0);
        Vector3f w = new Vector3f(pose.w).add(this.rng.signed() * 1.6f, this.rng.signed(), this.rng.signed() * 1.6f);
        this.add(offsets, states, pose.x + shift.x, pose.y + shift.y, pose.z + shift.z, pose.q, v, w, generation, false);
    }

    private void stripCrown(int i) {
        Piece piece = this.pool.piece[i];
        IntArrayList wood = new IntArrayList();
        List<BlockPos> torn = new ArrayList<>();
        List<BlockState> tornStates = new ArrayList<>();
        Pose pose = this.pose(i);
        Vector3f o = new Vector3f();
        for (int k = 0; k < piece.states.length; k++) {
            if (Materials.of(piece.states[k]).matter() != Matter.FOLIAGE) {
                wood.add(k);
                continue;
            }
            pose.q.transform(o.set(piece.offsets[k * 3] * 0.5f, piece.offsets[k * 3 + 1] * 0.5f, piece.offsets[k * 3 + 2] * 0.5f));
            BlockPos at = BlockPos.containing(pose.x + o.x, pose.y + o.y, pose.z + o.z);
            torn.add(at);
            tornStates.add(piece.states[k]);
            // Saplings, sticks and apples, as if the leaves had decayed.
            if (this.level.isLoaded(at)) {
                Block.dropResources(piece.states[k], this.level, at);
            }
        }
        this.end(i);
        this.part(piece, pose, wood, new Vector3f(0, 0, 0), 0f, piece.generation + 1);
        if (!torn.isEmpty()) {
            this.manager.announce(DestructionPayload.Kind.SHATTER, pose.x, pose.y, pose.z, 6f, torn, tornStates);
        }
    }

    private void shatter(int i, float speed) {
        Pose pose = this.pose(i);
        Piece piece = this.pool.piece[i];
        this.end(i);
        BlockPos at = BlockPos.containing(pose.x, pose.y, pose.z);
        this.manager.announce(DestructionPayload.Kind.SHATTER, pose.x, pose.y, pose.z, speed, List.of(at), List.of(piece.states[0]));
        this.crumble(at, piece.states[0]);
    }

    /** One block's worth of material that did not survive: rubble, or its items if it was worth something. */
    void crumble(BlockPos at, BlockState state) {
        Matter m = Materials.of(state).matter();
        if (m == Matter.METAL || Materials.isTreeLog(state)) {
            Block.dropResources(state, this.level, at);
            return;
        }
        RubbleBlock.Kind kind = Materials.rubbleKind(state);
        if (kind != null && this.rng.chance(0.75f)) {
            this.manager.depositor().rubble(at, kind, 1 + this.rng.nextInt(2));
        }
    }

    private void end(int i) {
        UpheavalNetworking.broadcast(this.level, this.pool.x[i], this.pool.y[i], this.pool.z[i], VIEW_RANGE + 32, ChunkEndPayload.now(this.pool.piece[i].id));
        this.pool.remove(i);
    }

    /** Rounds the resting pose to the block grid and lets clients ease into it before the blocks appear. */
    private void settle(int i) {
        BodyPool p = this.pool;
        Piece piece = this.pool.piece[i];
        if (!Depositor.enabled()) {
            this.end(i);
            return;
        }
        Matrix3f r = new Quaternionf(p.qx[i], p.qy[i], p.qz[i], p.qw[i]).get(new Matrix3f());
        Matrix3f snapped = nearestGridRotation(r);
        Vector3f o = new Vector3f(piece.offsets[0], piece.offsets[1], piece.offsets[2]).mul(0.5f);
        snapped.transform(o);
        // All blocks share the lattice, so aligning the first one aligns the rest.
        double cx = Math.floor(p.x[i] + o.x) + 0.5 - o.x;
        double cy = Math.floor(p.y[i] + o.y + 0.05) + 0.5 - o.y;
        double cz = Math.floor(p.z[i] + o.z) + 0.5 - o.z;
        piece.cells = new BlockPos[piece.states.length];
        piece.axes = new Direction.Axis[piece.states.length];
        for (int k = 0; k < piece.states.length; k++) {
            snapped.transform(o.set(piece.offsets[k * 3], piece.offsets[k * 3 + 1], piece.offsets[k * 3 + 2]).mul(0.5f));
            piece.cells[k] = BlockPos.containing(cx + o.x, cy + o.y, cz + o.z);
            piece.axes[k] = rotatedAxis(piece.states[k], snapped);
        }
        Quaternionf q = snapped.getNormalizedRotation(new Quaternionf());
        piece.easing = EASE_TICKS;
        UpheavalNetworking.broadcast(this.level, p.x[i], p.y[i], p.z[i], VIEW_RANGE + 32, new ChunkEndPayload(piece.id, EASE_TICKS, cx, cy, cz, new float[] {q.x, q.y, q.z, q.w}));
    }

    private static Matrix3f nearestGridRotation(Matrix3f r) {
        Vector3f[] col = {r.getColumn(0, new Vector3f()), r.getColumn(1, new Vector3f()), r.getColumn(2, new Vector3f())};
        Vector3f x = dominant(col[0], null);
        Vector3f y = dominant(col[1], x);
        Vector3f z = new Vector3f(x).cross(y);
        return new Matrix3f(x, y, z);
    }

    private static Vector3f dominant(Vector3f v, Vector3f taken) {
        int best = -1;
        for (int a = 0; a < 3; a++) {
            if (taken != null && taken.get(a) != 0f) {
                continue;
            }
            if (best < 0 || Math.abs(v.get(a)) > Math.abs(v.get(best))) {
                best = a;
            }
        }
        return new Vector3f().setComponent(best, v.get(best) < 0 ? -1f : 1f);
    }

    private static Direction.Axis rotatedAxis(BlockState state, Matrix3f r) {
        Direction.Axis axis = state.getOptionalValue(net.minecraft.world.level.block.RotatedPillarBlock.AXIS).orElse(Direction.Axis.Y);
        Vector3f v = new Vector3f(axis == Direction.Axis.X ? 1 : 0, axis == Direction.Axis.Y ? 1 : 0, axis == Direction.Axis.Z ? 1 : 0);
        r.transform(v);
        return Math.abs(v.x) > 0.5f ? Direction.Axis.X : Math.abs(v.y) > 0.5f ? Direction.Axis.Y : Direction.Axis.Z;
    }

    private void materialise(Piece piece) {
        Integer[] order = new Integer[piece.states.length];
        for (int k = 0; k < order.length; k++) {
            order[k] = k;
        }
        java.util.Arrays.sort(order, Comparator.comparingInt(k -> piece.cells[k].getY()));
        float retention = UpheavalConfig.world().blockRetention / 0.55f;
        List<BlockPos> lost = new ArrayList<>();
        List<BlockState> lostStates = new ArrayList<>();
        for (int k : order) {
            BlockState state = piece.states[k];
            BlockPos at = piece.cells[k];
            float keep = switch (Materials.of(state).matter()) {
                case SAND, GRAVEL, METAL -> 1f;
                case CLAY -> 0.8f * retention;
                case WOOD -> Materials.isTreeLog(state) ? 1f : 0.55f * retention;
                case SOIL, TURF -> 0.6f * retention;
                case ROCK -> 0.5f * retention;
                default -> 0.35f * retention;
            };
            boolean placed = this.rng.chance(keep) && this.manager.depositor().block(at, Materials.landed(state, this.rng, piece.axes[k]));
            if (!placed) {
                if (Materials.isTreeLog(state)) {
                    Block.dropResources(state, this.level, at);
                } else {
                    this.crumble(at, state);
                }
                lost.add(at);
                lostStates.add(state);
            }
        }
        if (!lost.isEmpty()) {
            BlockPos c = lost.getFirst();
            this.manager.announce(DestructionPayload.Kind.SHATTER, c.getX() + 0.5, c.getY() + 0.3, c.getZ() + 0.5, 1.5f, lost, lostStates);
        }
    }

    /** Pushes every chunk near a blast. */
    void blast(double x, double y, double z, float range, float impulse) {
        this.interactions.blast(x, y, z, range, impulse);
    }

    private int indexOf(Piece piece) {
        for (int i = 0; i < this.pool.count; i++) {
            if (this.pool.piece[i] == piece) {
                return i;
            }
        }
        return -1;
    }

    private void sync() {
        IntArrayList ids = new IntArrayList();
        FloatArrayList poses = new FloatArrayList();
        FloatArrayList hits = new FloatArrayList();
        for (ServerPlayer player : this.level.players()) {
            if (!ServerPlayNetworking.canSend(player, ChunkSyncPayload.TYPE)) {
                continue;
            }
            ids.clear();
            poses.clear();
            hits.clear();
            BlockPos o = player.blockPosition();
            BodyPool p = this.pool;
            for (int i = 0; i < p.count; i++) {
                if (this.pool.piece[i].easing > 0 || player.distanceToSqr(p.x[i], p.y[i], p.z[i]) > VIEW_RANGE * VIEW_RANGE) {
                    continue;
                }
                ids.add(this.pool.piece[i].id);
                poses.add((float) (p.x[i] - o.getX()));
                poses.add((float) (p.y[i] - o.getY()));
                poses.add((float) (p.z[i] - o.getZ()));
                poses.add(p.qx[i]);
                poses.add(p.qy[i]);
                poses.add(p.qz[i]);
                poses.add(p.qw[i]);
            }
            for (Impact hit : this.unsent) {
                int at = ids.indexOf(hit.piece.id);
                if (at >= 0) {
                    hits.add(at);
                    hits.add((float) (hit.x - o.getX()));
                    hits.add((float) (hit.y - o.getY()));
                    hits.add((float) (hit.z - o.getZ()));
                    hits.add(hit.normalY);
                    hits.add(hit.speed);
                }
            }
            if (!ids.isEmpty()) {
                ServerPlayNetworking.send(player, new ChunkSyncPayload(o.getX(), o.getY(), o.getZ(), ids.toIntArray(), poses.toFloatArray(), hits.toFloatArray()));
            }
        }
        this.unsent.clear();
    }

    /** Puts everything still in the air straight back into the world; used before the level is saved for good. */
    void flush() {
        for (int i = this.pool.count - 1; i >= 0; i--) {
            Piece piece = this.pool.piece[i];
            if (piece.easing == 0) {
                this.settle(i);
            }
            if (i < this.pool.count && this.pool.piece[i] == piece) {
                this.pool.remove(i);
                if (piece.cells != null) {
                    this.materialise(piece);
                }
            }
        }
    }

    void discard() {
        for (int i = this.pool.count - 1; i >= 0; i--) {
            this.end(i);
        }
    }
}
