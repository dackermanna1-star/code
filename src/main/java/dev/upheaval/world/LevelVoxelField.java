package dev.upheaval.world;

import dev.upheaval.core.physics.VoxelField;
import java.util.Arrays;
import net.minecraft.core.BlockPos;
import net.minecraft.tags.BlockTags;
import net.minecraft.tags.FluidTags;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.LevelChunk;
import net.minecraft.world.level.material.FluidState;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.shapes.VoxelShape;
import org.jspecify.annotations.Nullable;

/**
 * Collision view of a live level behind a small direct-mapped cache. Debris spends its life in the same few hundred
 * cells, so nearly every query is one hash, one compare and one array read. Entries expire after a few ticks, which
 * picks up block changes without needing to hook them.
 *
 * <p>Never loads chunks: unloaded space reads as solid so debris stops at the edge of the known world.
 */
public final class LevelVoxelField implements VoxelField {
    private static final int SIZE = 1 << 15;
    private static final int LIFETIME = 5;
    private static final float[] NO_BOXES = new float[0];

    private final Level level;
    private final long[] keys = new long[SIZE];
    private final int[] stamps = new int[SIZE];
    private final byte[] codes = new byte[SIZE];
    private final float[][] shapes = new float[SIZE][];
    private final BlockPos.MutableBlockPos pos = new BlockPos.MutableBlockPos();
    private int now = LIFETIME + 1;
    private @Nullable LevelChunk chunk;
    private int chunkX;
    private int chunkZ;

    public LevelVoxelField(Level level) {
        this.level = level;
        Arrays.fill(this.stamps, -LIFETIME);
    }

    /** Call once per tick. */
    public void tick() {
        this.now++;
        this.chunk = null;
    }

    /** Makes the next query for a position read the world again. */
    public void invalidate(int x, int y, int z) {
        this.stamps[slot(key(x, y, z))] = -LIFETIME;
    }

    /**
     * Treats a block as gone for the next few ticks. The announcement of an explosion reaches the client just before the
     * block changes do, and debris must not collide with the blocks it came from in between.
     */
    public void expectEmpty(int x, int y, int z) {
        long k = key(x, y, z);
        int s = slot(k);
        this.keys[s] = k;
        this.stamps[s] = this.now;
        this.codes[s] = EMPTY;
        this.shapes[s] = null;
    }

    @Override
    public int cell(int x, int y, int z) {
        long k = key(x, y, z);
        int s = slot(k);
        if (this.keys[s] == k && this.now - this.stamps[s] < LIFETIME) {
            return this.codes[s];
        }
        return this.fill(s, k, x, y, z);
    }

    @Override
    public float[] boxes(int x, int y, int z) {
        long k = key(x, y, z);
        int s = slot(k);
        if (this.keys[s] != k || this.now - this.stamps[s] >= LIFETIME) {
            this.fill(s, k, x, y, z);
        }
        float[] b = this.shapes[s];
        return b == null ? NO_BOXES : b;
    }

    public @Nullable BlockState state(int x, int y, int z) {
        if (this.level.isOutsideBuildHeight(y)) {
            return null;
        }
        LevelChunk c = this.chunkAt(x >> 4, z >> 4);
        return c == null ? null : c.getBlockState(this.pos.set(x, y, z));
    }

    private int fill(int s, long k, int x, int y, int z) {
        this.keys[s] = k;
        this.stamps[s] = this.now;
        this.shapes[s] = null;
        int code = this.classify(s, x, y, z);
        this.codes[s] = (byte) code;
        return code;
    }

    private int classify(int s, int x, int y, int z) {
        if (this.level.isOutsideBuildHeight(y)) {
            return EMPTY;
        }
        LevelChunk c = this.chunkAt(x >> 4, z >> 4);
        if (c == null) {
            return SOLID;
        }
        BlockState state = c.getBlockState(this.pos.set(x, y, z));
        if (state.isAir()) {
            return EMPTY;
        }
        // Debris tears straight through leaves.
        if (!state.is(BlockTags.LEAVES)) {
            if (state.isCollisionShapeFullBlock(this.level, this.pos)) {
                return SOLID;
            }
            VoxelShape shape = state.getCollisionShape(this.level, this.pos);
            if (!shape.isEmpty()) {
                var list = shape.toAabbs();
                float[] b = new float[list.size() * 6];
                int i = 0;
                for (AABB a : list) {
                    b[i++] = (float) a.minX;
                    b[i++] = (float) a.minY;
                    b[i++] = (float) a.minZ;
                    b[i++] = (float) a.maxX;
                    b[i++] = (float) Math.min(a.maxY, 1.0);
                    b[i++] = (float) a.maxZ;
                }
                this.shapes[s] = b;
                return PARTIAL;
            }
        }
        FluidState fluid = state.getFluidState();
        if (fluid.isEmpty()) {
            return EMPTY;
        }
        return fluid.is(FluidTags.LAVA) ? LAVA : WATER;
    }

    private @Nullable LevelChunk chunkAt(int cx, int cz) {
        if (this.chunk == null || this.chunkX != cx || this.chunkZ != cz) {
            LevelChunk c = this.level.getChunkSource().getChunkNow(cx, cz);
            if (c == null) {
                return null;
            }
            this.chunk = c;
            this.chunkX = cx;
            this.chunkZ = cz;
        }
        return this.chunk;
    }

    private static long key(int x, int y, int z) {
        return BlockPos.asLong(x, y, z);
    }

    private static int slot(long k) {
        long h = k * 0x9E3779B97F4A7C15L;
        return (int) (h >>> 49);
    }
}
