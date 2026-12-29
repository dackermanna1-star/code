package dev.upheaval.server;

import dev.upheaval.config.UpheavalConfig;
import dev.upheaval.config.UpheavalConfig.MiningCollapse;
import dev.upheaval.config.UpheavalConfig.WorldDamage;
import dev.upheaval.core.FastRandom;
import dev.upheaval.core.Matter;
import dev.upheaval.core.structure.Fracturer;
import dev.upheaval.core.structure.StructuralAnalysis;
import dev.upheaval.core.structure.StructuralAnalysis.Failure;
import dev.upheaval.net.DestructionPayload;
import dev.upheaval.net.UpheavalNetworking;
import dev.upheaval.registry.RubbleBlock;
import dev.upheaval.world.BlockMaterial;
import dev.upheaval.world.LevelVoxelField;
import dev.upheaval.world.Materials;
import it.unimi.dsi.fastutil.longs.Long2ObjectOpenHashMap;
import it.unimi.dsi.fastutil.longs.LongOpenHashSet;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;
import net.fabricmc.fabric.api.event.lifecycle.v1.CommonLifecycleEvents;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerLifecycleEvents;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerTickEvents;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerWorldEvents;
import net.fabricmc.fabric.api.event.player.PlayerBlockBreakEvents;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.tags.BlockTags;
import net.minecraft.world.level.Explosion;
import net.minecraft.world.level.ServerExplosion;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;
import org.joml.Vector3f;
import org.jspecify.annotations.Nullable;

/**
 * Per-level owner of everything destruction does to the world. Work arrives as events (explosions, impacts, mining) and
 * is spread over ticks: structural analysis under a time budget, block changes under a count budget.
 */
public final class DestructionManager {
    private static final Map<ServerLevel, DestructionManager> MANAGERS = new HashMap<>();
    private static final double EFFECT_RANGE = 320;
    private static final int ANALYSIS_SLICE = 256;
    private static final int MAX_QUEUED_ANALYSES = 24;
    private static final int MAX_GENERATIONS = 3;

    /** How badly rock right next to a blast is weakened. */
    private static final float CRACKED = 0.45f;
    private static final int MAX_CHECKS = 8;
    /** How often a release may be put off for lack of a free chunk; about ten seconds in total. */
    private static final int MAX_WAITS = 25;

    /** Areas are columns of this many blocks (as a shift) in which support is verified together. */
    private static final int AREA = 5;
    private static final int QUIET_TICKS = 12;
    private static final int PATIENCE = 240;

    /** One cause, such as an explosion, and everything that follows from it. Events never compete for each other's budget. */
    private static final class Event {
        /** Blocks it may still bring down. */
        int budget = UpheavalConfig.world().maxCollapseBlocks;
        int checksLeft = MAX_CHECKS;
        /** Analyses and releases still to come. */
        int pending;
    }

    /** What changed in one part of the world since its support was last verified. */
    private static final class Area {
        final LongOpenHashSet loosened = new LongOpenHashSet();
        final LongOpenHashSet placed = new LongOpenHashSet();
        Event event;
        final long since;
        long touched;

        Area(Event event, long now) {
            this.event = event;
            this.since = now;
        }
    }

    /**
     * @param own blocks this mod put down; they may always fall again
     * @param ownOnly whether nothing but those may fall
     */
    private record Analysis(StructuralAnalysis work, Event event, Vec3 centre, float influence, int generation, boolean treesOnly, @Nullable Vec3 pushedFrom, long due,
                            LongOpenHashSet own, boolean ownOnly) {
        boolean isOwn(Failure f) {
            return this.own.contains(BlockPos.asLong(f.x(), f.y(), f.z()));
        }
    }

    /** A chunk waiting for its moment to let go. */
    private record Release(long due, List<BlockPos> positions, List<BlockState> states, Collapse owner, boolean tree, int waited) {
    }

    /** One collapse sequence; remembers what it removed so that the leftovers can be re-examined afterwards. */
    private static final class Collapse {
        final Vec3 centre;
        final int generation;
        final List<int[]> removed = new ArrayList<>();
        final @Nullable Vec3 pushedFrom;
        final float influence;
        final Event event;
        int pending;

        Collapse(Event event, Vec3 centre, float influence, int generation, @Nullable Vec3 pushedFrom) {
            this.event = event;
            this.centre = centre;
            this.influence = influence;
            this.generation = generation;
            this.pushedFrom = pushedFrom;
        }
    }

    /** Small debris on its way back to the ground. Clients see it fly; the server only cares about where it ends up. */
    private record Fallout(long due, BlockPos pos, RubbleBlock.Kind kind) {
    }

    private record Edit(long due, BlockPos pos, BlockState expected, BlockState replacement) {
    }

    private final ServerLevel level;
    private final FastRandom rng;
    private final LevelVoxelField field;
    private final LevelStructureView view;
    private final HeavyBodies bodies;
    private final Depositor depositor;
    private final ArrayDeque<Analysis> analyses = new ArrayDeque<>();
    private final PriorityQueue<Release> releases = new PriorityQueue<>(Comparator.comparingLong(Release::due));
    private final PriorityQueue<Fallout> fallout = new PriorityQueue<>(Comparator.comparingLong(Fallout::due));
    private final PriorityQueue<Edit> edits = new PriorityQueue<>(Comparator.comparingLong(Edit::due));
    private long now;
    private long lastTickNanos;
    /** Block changes still allowed this tick. */
    private int changesLeft;
    private final Long2ObjectOpenHashMap<Area> areas = new Long2ObjectOpenHashMap<>();

    private DestructionManager(ServerLevel level) {
        this.level = level;
        this.rng = new FastRandom(level.getSeed() ^ level.dimension().hashCode());
        this.field = new LevelVoxelField(level);
        this.view = new LevelStructureView(level, this.field);
        this.bodies = new HeavyBodies(level, this, this.rng);
        this.depositor = new Depositor(level, this.rng, p -> this.area(BlockPos.getX(p), BlockPos.getZ(p), null).placed.add(p));
    }

    public static void registerEvents() {
        ServerTickEvents.END_WORLD_TICK.register(level -> {
            DestructionManager m = MANAGERS.get(level);
            if (m != null) {
                m.tick();
            }
        });
        ServerLifecycleEvents.SERVER_STOPPING.register(server -> MANAGERS.values().forEach(m -> {
            m.finishEverything();
        }));
        ServerWorldEvents.UNLOAD.register((server, level) -> MANAGERS.remove(level));
        ServerLifecycleEvents.SERVER_STOPPED.register(server -> MANAGERS.clear());
        CommonLifecycleEvents.TAGS_LOADED.register((registries, client) -> Materials.invalidate());
        PlayerBlockBreakEvents.AFTER.register((level, player, pos, state, blockEntity) -> {
            if (level instanceof ServerLevel server && !player.isSpectator()) {
                of(server).onMined(pos, state, player.position());
            }
        });
    }

    public static DestructionManager of(ServerLevel level) {
        return MANAGERS.computeIfAbsent(level, DestructionManager::new);
    }

    Depositor depositor() {
        return this.depositor;
    }

    // --- events ----------------------------------------------------------------------------------------------------------

    /** Called before a vanilla explosion touches any block. May remove entries from {@code targets}. */
    public static BlastContext beforeBlocks(ServerExplosion explosion, List<BlockPos> targets) {
        ServerLevel level = explosion.level();
        BlastContext ctx = new BlastContext();
        if (!Protection.levelEnabled(level) || explosion.getBlockInteraction() == Explosion.BlockInteraction.TRIGGER_BLOCK) {
            return ctx;
        }
        targets.removeIf(pos -> {
            BlockState s = level.getBlockState(pos);
            return !s.isAir() && !Protection.canAffect(level, pos, s);
        });
        for (BlockPos pos : targets) {
            BlockState s = level.getBlockState(pos);
            if (!s.isAir() && s.getFluidState().createLegacyBlock() != s) {
                ctx.positions.add(pos);
                ctx.states.add(s);
            }
        }
        if (Depositor.enabled()) {
            of(level).pickEjecta(explosion, targets, ctx);
        }
        return ctx;
    }

    /** Chooses which blocks leave the crater as solid chunks: outer, exposed ones on the upper side. */
    private void pickEjecta(ServerExplosion explosion, List<BlockPos> targets, BlastContext ctx) {
        float power = explosion.radius();
        int wanted = Math.min(this.rng.round(0.75f * (float) Math.pow(power, 1.45) * UpheavalConfig.world().intensity), Math.min(this.bodies.free(), 60));
        if (wanted <= 0 || ctx.positions.isEmpty()) {
            return;
        }
        Vec3 c = explosion.center();
        for (int attempt = 0; attempt < wanted * 6 && ctx.thrown.size() < wanted; attempt++) {
            int k = this.rng.nextInt(ctx.positions.size());
            BlockPos pos = ctx.positions.get(k);
            BlockState s = ctx.states.get(k);
            BlockMaterial m = Materials.of(s);
            double d = Math.sqrt(pos.distToCenterSqr(c));
            // Material right next to the charge is pulverised rather than thrown.
            if (!m.structural() || !m.matter().formsChunks() || m.matter() == Matter.METAL || d < power * 0.28f || pos.getY() + 0.5 < c.y - power * 0.55
                || !Protection.canMove(this.level, pos, s) || ctx.thrown.contains(pos) || !this.exposed(pos)) {
                continue;
            }
            ctx.thrown.add(pos);
            ctx.thrownStates.add(s);
        }
        targets.removeAll(ctx.thrown);
        for (BlockPos pos : ctx.thrown) {
            this.clear(pos);
        }
    }

    private boolean exposed(BlockPos pos) {
        BlockPos.MutableBlockPos p = new BlockPos.MutableBlockPos();
        for (Direction d : Direction.values()) {
            if (d != Direction.DOWN && this.level.getBlockState(p.setWithOffset(pos, d)).getCollisionShape(this.level, p).isEmpty()) {
                return true;
            }
        }
        return false;
    }

    /** Called once a vanilla explosion has finished with the world. {@code ctx} is null if it left blocks alone. */
    public static void afterExplosion(ServerExplosion explosion, @Nullable BlastContext ctx) {
        ServerLevel level = explosion.level();
        if (Protection.levelEnabled(level)) {
            of(level).onExplosion(explosion, ctx == null ? new BlastContext() : ctx);
        }
    }

    private void onExplosion(ServerExplosion explosion, BlastContext ctx) {
        UpheavalConfig.World cfg = UpheavalConfig.world();
        Vec3 c = explosion.center();
        float power = explosion.radius();
        boolean wind = explosion.getBlockInteraction() == Explosion.BlockInteraction.TRIGGER_BLOCK;
        this.announce(wind ? DestructionPayload.Kind.WIND : DestructionPayload.Kind.BLAST, c.x, c.y, c.z, power, ctx.positions, ctx.states);
        this.bodies.blast(c.x, c.y, c.z, power * 2.6f, 620f * power);
        if (wind || ctx.positions.isEmpty()) {
            return;
        }
        for (int i = 0; i < ctx.thrown.size(); i++) {
            this.launch(ctx.thrown.get(i), ctx.thrownStates.get(i), c, power * cfg.intensity);
        }
        if (cfg.worldDamage == WorldDamage.VISUAL_ONLY) {
            return;
        }
        this.damageRim(ctx.positions, c, power * cfg.intensity);
        this.scatter(ctx, c, power, cfg.intensity);
        if (cfg.structuralCollapse) {
            float influence = cfg.terrainCollapse ? Math.min(power * 1.35f * (float) Math.sqrt(cfg.intensity), 28f) : 0f;
            this.analyse(new Event(), ctx.positions, c, influence, CRACKED, 0, false, c, 3);
        }
    }

    /** Every crater ends up with some of its former contents strewn around it, most of it close to the rim. */
    private void scatter(BlastContext ctx, Vec3 c, float power, float intensity) {
        int n = Math.min(this.rng.round(ctx.positions.size() * 0.07f * intensity), 80);
        for (int i = 0; i < n; i++) {
            RubbleBlock.Kind kind = Materials.rubbleKind(ctx.states.get(this.rng.nextInt(ctx.states.size())));
            if (kind == null) {
                continue;
            }
            float u = this.rng.next();
            float far = power * (0.95f + 1.5f * u * u);
            double a = this.rng.next() * Math.PI * 2;
            BlockPos at = BlockPos.containing(c.x + Math.cos(a) * far, c.y + 1, c.z + Math.sin(a) * far);
            this.fallout.add(new Fallout(this.now + 16 + (long) (far * 2.2f) + this.rng.nextInt(14), at, kind));
        }
    }

    private void launch(BlockPos pos, BlockState state, Vec3 c, float power) {
        Vector3f v = new Vector3f((float) (pos.getX() + 0.5 - c.x), (float) (pos.getY() + 0.5 - c.y), (float) (pos.getZ() + 0.5 - c.z));
        float d = Math.max(v.length(), 0.5f);
        v.div(d);
        // Craters throw material up and out along a cone; almost nothing leaves horizontally along the ground.
        v.y = Math.max(v.y, 0f) + this.rng.range(0.55f, 1.25f);
        v.normalize();
        float light = (float) Math.sqrt(2000f / Math.max(Materials.of(state).matter().density, 400f));
        float speed = Math.min((3.6f + 2.1f * (float) Math.sqrt(power)) * this.rng.range(0.75f, 1.45f) * light, 24f);
        v.mul(speed).add(this.rng.signed() * 1.2f, 0, this.rng.signed() * 1.2f);
        Vector3f spin = new Vector3f(this.rng.signed(), this.rng.signed(), this.rng.signed()).mul(this.rng.range(2f, 8f));
        if (!this.bodies.spawn(List.of(pos), List.of(state), v, spin, false)) {
            this.bodies.crumble(pos, state);
        }
    }

    /** Cracks masonry, strips turf and flattens plants around the crater, spreading outwards over a few ticks. */
    private void damageRim(List<BlockPos> crater, Vec3 c, float reach) {
        int r = Math.min(Math.round(reach * 1.7f), 24);
        int tries = Math.min(r * r * 5, 3000);
        BlockPos centre = BlockPos.containing(c);
        for (int i = 0; i < tries; i++) {
            BlockPos pos = centre.offset(Math.round(this.rng.gauss() * 0.55f * r), Math.round(this.rng.gauss() * 0.4f * r), Math.round(this.rng.gauss() * 0.55f * r));
            BlockState s = this.field.state(pos.getX(), pos.getY(), pos.getZ());
            if (s == null || s.isAir()) {
                continue;
            }
            float d = (float) Math.sqrt(pos.distToCenterSqr(c)) / r;
            if (this.rng.next() < d * d) {
                continue;
            }
            long due = this.now + 1 + (int) (d * 5f);
            Matter m = Materials.of(s).matter();
            if (m == Matter.PLANT) {
                if (s.getFluidState().isEmpty()) {
                    this.edits.add(new Edit(due, pos, s, net.minecraft.world.level.block.Blocks.AIR.defaultBlockState()));
                }
            } else if (d < 0.8f && this.exposed(pos)) {
                BlockState cracked = Materials.cracked(s, this.rng);
                if (cracked != null) {
                    this.edits.add(new Edit(due, pos, s, cracked));
                }
            }
        }
    }

    private void onMined(BlockPos pos, BlockState state, Vec3 player) {
        UpheavalConfig.World cfg = UpheavalConfig.world();
        if (!Protection.levelEnabled(this.level) || !cfg.structuralCollapse || cfg.worldDamage == WorldDamage.VISUAL_ONLY || cfg.miningCollapse == MiningCollapse.NONE) {
            return;
        }
        boolean trees = cfg.miningCollapse == MiningCollapse.TREES;
        if (trees && !Materials.isTreeLog(state)) {
            return;
        }
        this.analyse(new Event(), List.of(pos), Vec3.atCenterOf(pos), 0f, 1f, 0, trees, player, 1);
    }

    /** Re-checks the surroundings of a single lost block. */
    void disturb(BlockPos pos, float influence, int generation) {
        UpheavalConfig.World cfg = UpheavalConfig.world();
        if (cfg.structuralCollapse && generation < MAX_GENERATIONS && this.analyses.size() < MAX_QUEUED_ANALYSES / 2) {
            this.analyse(this.area(pos.getX(), pos.getZ(), null).event, List.of(pos), Vec3.atCenterOf(pos), cfg.terrainCollapse ? influence : 0f, CRACKED, generation, false, null, 2);
        }
    }

    /** Breaks up a slope or wall section so that it comes down. Used by the command and available for testing. */
    public int fracture(BlockPos centre, int radius) {
        List<BlockPos> removed = new ArrayList<>();
        List<Failure> failures = new ArrayList<>();
        for (BlockPos p : BlockPos.betweenClosed(centre.offset(-radius, -radius, -radius), centre.offset(radius, radius, radius))) {
            if (p.distSqr(centre) > radius * radius || !this.level.isLoaded(p)) {
                continue;
            }
            BlockState s = this.level.getBlockState(p);
            BlockMaterial m = Materials.of(s);
            if (m.structural() && Protection.canMove(this.level, p, s)) {
                failures.add(new Failure(p.getX(), p.getY(), p.getZ(), m.matter(), 2f));
                removed.add(p.immutable());
            }
        }
        if (!failures.isEmpty()) {
            this.begin(failures, new Collapse(new Event(), Vec3.atCenterOf(centre), UpheavalConfig.world().terrainCollapse ? radius * 1.8f + 2f : 0f, 0, null));
        }
        return failures.size();
    }

    /** The area around a position, remembered as part of an event if one is given. */
    private Area area(int x, int z, @Nullable Event event) {
        long key = ChunkPos.asLong(x >> AREA, z >> AREA);
        Area a = this.areas.get(key);
        if (a == null) {
            a = new Area(event == null ? new Event() : event, this.now);
            this.areas.put(key, a);
        } else if (event != null) {
            a.event = event;
        }
        a.touched = this.now;
        return a;
    }

    private void analyse(Event event, List<BlockPos> removed, Vec3 c, float influence, float cracked, int generation, boolean treesOnly, @Nullable Vec3 pushedFrom, int delay) {
        if (this.analyses.size() >= MAX_QUEUED_ANALYSES) {
            return;
        }
        List<int[]> seeds = new ArrayList<>(removed.size());
        for (BlockPos p : removed) {
            seeds.add(new int[] {p.getX(), p.getY(), p.getZ()});
        }
        this.enqueue(event, seeds, c, influence, cracked, generation, treesOnly, !treesOnly, pushedFrom, delay, new LongOpenHashSet(), false);
    }

    private void enqueue(Event event, List<int[]> seeds, Vec3 c, float influence, float cracked, int generation, boolean treesOnly, boolean loads, @Nullable Vec3 pushedFrom,
                         int delay, LongOpenHashSet own, boolean ownOnly) {
        UpheavalConfig.World cfg = UpheavalConfig.world();
        // Whatever lies beyond the limit counts as supported, which must never happen to the blocks in question themselves.
        int limit = Math.max(cfg.maxAnalysisBlocks, seeds.size() * 3 + 1000);
        var params = new StructuralAnalysis.Params(c.x, c.y, c.z, influence, cracked, cfg.structuralStrength, limit, this.rng.nextLong(), loads);
        this.field.tick();
        this.analyses.add(new Analysis(new StructuralAnalysis(this.view, params, seeds), event, c, influence, generation, treesOnly, pushedFrom, this.now + delay,
            own, ownOnly));
        event.pending++;
    }

    /**
     * Once an area has come to rest, looks one last time at all the places that changed. Pieces can settle on something
     * that itself disappears a moment later, and nothing else would notice that they are left hanging.
     */
    private void verifySupport() {
        if (this.areas.isEmpty() || this.now % 4 != 0) {
            return;
        }
        UpheavalConfig.World cfg = UpheavalConfig.world();
        var it = this.areas.long2ObjectEntrySet().iterator();
        List<Area> ready = new ArrayList<>();
        while (it.hasNext()) {
            var entry = it.next();
            Area a = entry.getValue();
            int x0 = ChunkPos.getX(entry.getLongKey()) << AREA;
            int z0 = ChunkPos.getZ(entry.getLongKey()) << AREA;
            // Where something is always going on, waiting for silence could take forever.
            boolean quiet = this.now - a.touched >= QUIET_TICKS && a.event.pending == 0 && !this.bodies.anyWithin(x0 - 8, z0 - 8, x0 + (1 << AREA) + 8, z0 + (1 << AREA) + 8);
            if (quiet || this.now - a.since > PATIENCE) {
                it.remove();
                ready.add(a);
            }
        }
        if (!cfg.structuralCollapse || cfg.worldDamage == WorldDamage.VISUAL_ONLY) {
            return;
        }
        for (Area a : ready) {
            if ((!a.loosened.isEmpty() || !a.placed.isEmpty()) && a.event.checksLeft-- > 0) {
                this.verify(a, cfg);
            }
        }
    }

    private void verify(Area a, UpheavalConfig.World cfg) {
        List<int[]> seeds = new ArrayList<>();
        double x = 0;
        double y = 0;
        double z = 0;
        for (LongOpenHashSet set : List.of(a.placed, a.loosened)) {
            for (long p : set) {
                // Exploration starts from neighbours, so naming the cell above includes the cell itself.
                seeds.add(new int[] {BlockPos.getX(p), BlockPos.getY(p) + 1, BlockPos.getZ(p)});
                seeds.add(new int[] {BlockPos.getX(p), BlockPos.getY(p), BlockPos.getZ(p)});
                x += BlockPos.getX(p) + 0.5;
                y += BlockPos.getY(p) + 0.5;
                z += BlockPos.getZ(p) + 0.5;
            }
        }
        int n = seeds.size() / 2;
        Vec3 c = new Vec3(x / n, y / n, z / n);
        float reach = 0f;
        for (long p : a.loosened) {
            reach = Math.max(reach, (float) c.distanceTo(Vec3.atCenterOf(BlockPos.of(p))) + 2f);
        }
        // Where nothing was torn loose, only what we put down ourselves may move.
        this.enqueue(a.event, seeds, c, cfg.terrainCollapse ? Math.min(reach, 28f) : 0f, 1f, 1, false, false, null, 2, a.placed, a.loosened.isEmpty());
    }

    private void runAnalyses() {
        long deadline = System.nanoTime() + (long) (UpheavalConfig.world().analysisBudgetMs * 1_000_000f);
        while (!this.analyses.isEmpty()) {
            Analysis a = this.analyses.peek();
            if (a.due > this.now) {
                return;
            }
            boolean done = false;
            while (!done && System.nanoTime() < deadline) {
                done = a.work.advance(ANALYSIS_SLICE);
            }
            if (!done) {
                return;
            }
            this.analyses.poll();
            this.conclude(a);
        }
    }

    private void conclude(Analysis a) {
        a.event.pending--;
        List<Failure> failures = a.work.solve();
        if (a.ownOnly) {
            failures.removeIf(f -> !a.isOwn(f));
        }
        if (failures.isEmpty()) {
            return;
        }
        List<Failure> tree = this.asTree(failures);
        if (tree != null) {
            this.fell(tree, a);
            return;
        }
        if (a.treesOnly) {
            return;
        }
        List<Failure> others = new ArrayList<>(failures);
        others.removeIf(a::isOwn);
        if (others.size() > a.event.budget) {
            // Over budget: whatever is farthest from the cause stays up.
            others.sort(Comparator.comparingDouble(f -> a.centre.distanceToSqr(f.x() + 0.5, f.y() + 0.5, f.z() + 0.5)));
            failures.removeAll(new HashSet<>(others.subList(Math.max(a.event.budget, 0), others.size())));
            if (failures.isEmpty()) {
                return;
            }
        }
        a.event.budget -= Math.min(others.size(), a.event.budget);
        this.begin(failures, new Collapse(a.event, a.centre, a.influence, a.generation, a.pushedFrom));
    }

    /** Returns the failures if they are one natural tree (logs with living leaves and little else), otherwise null. */
    private @Nullable List<Failure> asTree(List<Failure> failures) {
        int logs = 0;
        int leaves = 0;
        for (Failure f : failures) {
            BlockState s = this.field.state(f.x(), f.y(), f.z());
            if (s == null) {
                return null;
            }
            if (Materials.isTreeLog(s)) {
                logs++;
            } else if (Materials.isNaturalLeaf(s)) {
                leaves++;
            } else if (!s.is(BlockTags.LEAVES) && Materials.of(s).matter() != Matter.FOLIAGE && Materials.of(s).matter() != Matter.PLANT) {
                return null;
            }
        }
        return logs >= 1 && logs <= 90 && leaves >= 4 ? failures : null;
    }

    private void fell(List<Failure> tree, Analysis a) {
        List<BlockPos> positions = new ArrayList<>();
        List<BlockState> states = new ArrayList<>();
        List<BlockPos> loose = new ArrayList<>();
        // Wood first so that a very leafy tree loses leaves, not trunk, to the size limit.
        for (int pass = 0; pass < 2; pass++) {
            for (Failure f : tree) {
                BlockPos p = new BlockPos(f.x(), f.y(), f.z());
                BlockState s = this.level.getBlockState(p);
                if (Materials.isTreeLog(s) != (pass == 0) || s.isAir()) {
                    continue;
                }
                if (positions.size() < 200) {
                    positions.add(p);
                    states.add(s);
                } else {
                    loose.add(p);
                }
            }
        }
        Collapse owner = new Collapse(a.event, a.centre, 0f, MAX_GENERATIONS, a.pushedFrom);
        owner.pending = 1;
        this.announce(DestructionPayload.Kind.STRESS, a.centre.x, a.centre.y, a.centre.z, 1f, positions.subList(0, 1), states.subList(0, 1));
        this.releases.add(new Release(this.now + 6, positions, states, owner, true, 0));
        owner.event.pending++;
    }

    // --- collapse --------------------------------------------------------------------------------------------------------

    private void begin(List<Failure> failures, Collapse owner) {
        int base = Integer.MAX_VALUE;
        for (Failure f : failures) {
            base = Math.min(base, f.y());
        }
        List<Fracturer.Chunk> chunks = Fracturer.split(failures, this.rng, 1f);
        List<BlockPos> warned = new ArrayList<>();
        List<BlockState> warnedStates = new ArrayList<>();
        // The bigger the collapse, the longer it groans first and the longer it takes to come down.
        float spread = Math.min(1f + failures.size() / 400f, 3f);
        for (Fracturer.Chunk chunk : chunks) {
            List<BlockPos> positions = new ArrayList<>(chunk.size());
            List<BlockState> states = new ArrayList<>(chunk.size());
            for (Failure f : chunk.blocks()) {
                BlockPos p = new BlockPos(f.x(), f.y(), f.z());
                positions.add(p);
                states.add(this.level.getBlockState(p));
            }
            BlockPos first = positions.getFirst();
            float d = (float) Math.sqrt(first.distToCenterSqr(owner.centre));
            float delay = 4f + 5f * spread + d * 0.9f + (chunk.lowest() - base) * 0.7f + this.rng.next() * 7f * spread;
            this.releases.add(new Release(this.now + (long) delay, positions, states, owner, false, 0));
            owner.pending++;
            owner.event.pending++;
            warned.add(first);
            warnedStates.add(states.getFirst());
        }
        Vec3 c = owner.centre;
        this.announce(DestructionPayload.Kind.STRESS, c.x, c.y, c.z, spread, warned, warnedStates);
    }

    private void runReleases() {
        List<BlockPos> crumbled = new ArrayList<>();
        List<BlockState> crumbledStates = new ArrayList<>();
        while (!this.releases.isEmpty() && this.releases.peek().due <= this.now && this.changesLeft > 0) {
            Release r = this.releases.poll();
            // Collapses leave some room so that a new explosion elsewhere still has something to throw.
            int reserve = UpheavalConfig.world().maxHeavyBodies / 6;
            if (reserve > 0 && this.bodies.free() <= reserve && r.waited < MAX_WAITS) {
                // A collapse that takes longer looks better than one that turns to dust.
                this.releases.add(new Release(this.now + 5 + this.rng.nextInt(6), r.positions, r.states, r.owner, r.tree, r.waited + 1));
                continue;
            }
            this.release(r, crumbled, crumbledStates);
            r.owner.event.pending--;
            if (--r.owner.pending == 0 && r.owner.generation < MAX_GENERATIONS && !r.owner.removed.isEmpty()) {
                // Whatever this collapse was holding up is next. Rock around it is not weakened any further, or a cliff would
                // unravel step by step until nothing was left of it.
                this.enqueue(r.owner.event, r.owner.removed, r.owner.centre, r.owner.influence, 1f, r.owner.generation + 1, false, true, r.owner.pushedFrom, 4,
                    new LongOpenHashSet(), false);
            }
        }
        if (!crumbled.isEmpty()) {
            BlockPos m = crumbled.get(crumbled.size() / 2);
            this.announce(DestructionPayload.Kind.CRUMBLE, m.getX() + 0.5, m.getY() + 0.5, m.getZ() + 0.5, 2f, crumbled, crumbledStates);
        }
    }

    private void release(Release r, List<BlockPos> crumbled, List<BlockState> crumbledStates) {
        List<BlockPos> positions = new ArrayList<>(r.positions.size());
        List<BlockState> states = new ArrayList<>(r.states.size());
        for (int i = 0; i < r.positions.size(); i++) {
            BlockPos p = r.positions.get(i);
            BlockState s = this.level.getBlockState(p);
            // Something else may have changed the block since the analysis; if so it is no longer ours to move.
            if (s.getBlock() != r.states.get(i).getBlock() || !Protection.canAffect(this.level, p, s)) {
                continue;
            }
            if (Materials.hasContents(s)) {
                if (!UpheavalConfig.world().keepContainersInPlace) {
                    this.level.destroyBlock(p, true);
                    r.owner.removed.add(new int[] {p.getX(), p.getY(), p.getZ()});
                }
                continue;
            }
            positions.add(p);
            states.add(s);
        }
        if (positions.isEmpty()) {
            return;
        }
        for (BlockPos p : positions) {
            this.clear(p);
            r.owner.removed.add(new int[] {p.getX(), p.getY(), p.getZ()});
            if (!r.tree) {
                this.area(p.getX(), p.getZ(), r.owner.event).loosened.add(p.asLong());
            }
        }
        this.changesLeft -= positions.size();

        Vector3f v = new Vector3f(this.rng.signed() * 0.5f, 0f, this.rng.signed() * 0.5f);
        Vector3f w = new Vector3f(this.rng.signed(), this.rng.signed() * 0.6f, this.rng.signed()).mul(1.1f);
        Matter matter = Materials.of(states.getFirst()).matter();
        if (r.tree) {
            this.topple(positions, r.owner, v, w);
        }
        boolean flies = (r.tree || matter.formsChunks()) && this.bodies.spawn(positions, states, v, w, r.tree);
        if (!flies) {
            for (int i = 0; i < positions.size(); i++) {
                if (matter == Matter.FOLIAGE) {
                    Block.dropResources(states.get(i), this.level, positions.get(i));
                } else {
                    this.bodies.crumble(positions.get(i), states.get(i));
                }
            }
        }
        // Chunks that fly still shed material where they tore away.
        for (int i = 0; i < positions.size(); i += flies ? 3 : 1) {
            crumbled.add(positions.get(i));
            crumbledStates.add(states.get(i));
        }
    }

    /** Starts a tree rotating about its cut, away from whoever or whatever brought it down. */
    private void topple(List<BlockPos> positions, Collapse owner, Vector3f v, Vector3f w) {
        double dx = this.rng.signed() * 0.4;
        double dz = this.rng.signed() * 0.4;
        if (owner.pushedFrom != null) {
            Vec3 away = owner.centre.subtract(owner.pushedFrom).multiply(1, 0, 1);
            if (away.lengthSqr() > 0.01) {
                away = away.normalize();
                dx += away.x;
                dz += away.z;
            }
        }
        double len = Math.max(Math.sqrt(dx * dx + dz * dz), 0.1);
        int lo = Integer.MAX_VALUE;
        int hi = Integer.MIN_VALUE;
        for (BlockPos p : positions) {
            lo = Math.min(lo, p.getY());
            hi = Math.max(hi, p.getY());
        }
        float half = (hi - lo + 1) * 0.5f;
        float rate = 0.75f / (float) Math.sqrt(Math.max(half, 1f)) + 0.28f;
        // Angular velocity about the horizontal axis perpendicular to the fall direction: up x direction.
        w.set((float) (dz / len) * rate, 0f, (float) (-dx / len) * rate);
        v.set((float) (dx / len) * rate * half, 0f, (float) (dz / len) * rate * half);
    }

    // --- world access ----------------------------------------------------------------------------------------------------

    /** Removes a block, leaving behind any water it was holding. */
    void clear(BlockPos pos) {
        BlockState s = this.level.getBlockState(pos);
        this.level.setBlock(pos, s.getFluidState().createLegacyBlock(), Block.UPDATE_ALL);
        this.field.invalidate(pos.getX(), pos.getY(), pos.getZ());
    }

    private void runEdits() {
        while (!this.fallout.isEmpty() && this.fallout.peek().due <= this.now) {
            Fallout f = this.fallout.poll();
            if (this.level.isLoaded(f.pos)) {
                this.depositor.rubble(f.pos, f.kind, 1);
            }
        }
        while (!this.edits.isEmpty() && this.edits.peek().due <= this.now && this.changesLeft > 0) {
            Edit e = this.edits.poll();
            BlockState s = this.level.isLoaded(e.pos) ? this.level.getBlockState(e.pos) : null;
            if (s == e.expected && Protection.canMove(this.level, e.pos, s)) {
                this.level.setBlock(e.pos, e.replacement, Block.UPDATE_ALL);
                this.changesLeft--;
            }
        }
    }

    void announce(DestructionPayload.Kind kind, double x, double y, double z, float energy, List<BlockPos> positions, List<BlockState> states) {
        UpheavalNetworking.broadcast(this.level, x, y, z, EFFECT_RANGE, DestructionPayload.of(kind, x, y, z, energy, positions, states));
    }

    // --- lifecycle -------------------------------------------------------------------------------------------------------

    private void tick() {
        long start = System.nanoTime();
        this.now++;
        this.field.tick();
        this.changesLeft = UpheavalConfig.world().blockChangesPerTick;
        this.runEdits();
        this.runAnalyses();
        this.runReleases();
        this.bodies.tick();
        this.verifySupport();
        this.lastTickNanos = System.nanoTime() - start;
    }

    /** Completes every pending change at once so that nothing is lost when the server stops. */
    private void finishEverything() {
        this.changesLeft = Integer.MAX_VALUE;
        this.now = Long.MAX_VALUE / 2;
        this.edits.clear();
        this.fallout.clear();
        this.analyses.clear();
        this.releases.clear();
        this.bodies.flush();
    }

    public void clearPending() {
        this.edits.clear();
        this.fallout.clear();
        this.analyses.clear();
        this.releases.clear();
        this.areas.clear();
        this.bodies.discard();
    }

    public Status status() {
        return new Status(this.bodies.count(), this.analyses.size(), this.releases.size(), this.edits.size(), this.lastTickNanos / 1_000_000f);
    }

    public record Status(int chunks, int analyses, int releases, int edits, float lastTickMs) {
        public boolean idle() {
            return this.chunks == 0 && this.analyses == 0 && this.releases == 0 && this.edits == 0;
        }
    }
}
