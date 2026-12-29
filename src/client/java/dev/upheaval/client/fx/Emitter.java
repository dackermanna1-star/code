package dev.upheaval.client.fx;

import dev.upheaval.client.sim.BlockLook;
import dev.upheaval.client.sim.DustSystem;
import dev.upheaval.client.sim.FragmentSystem;
import dev.upheaval.client.sim.GrainSystem;
import dev.upheaval.core.FastRandom;
import dev.upheaval.core.Matter;
import dev.upheaval.core.ShapeFamily;
import dev.upheaval.core.physics.VoxelField;
import dev.upheaval.world.LevelVoxelField;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.block.state.BlockState;

/** Building blocks shared by all effect recipes: turn "some of this block goes that way" into simulated objects. */
final class Emitter {
    final ClientLevel level;
    final LevelVoxelField world;
    final FragmentSystem fragments;
    final GrainSystem grains;
    final DustSystem dust;
    final FastRandom rng;
    private final BlockPos.MutableBlockPos cursor = new BlockPos.MutableBlockPos();
    private final float[] colour = new float[3];

    Emitter(ClientLevel level, LevelVoxelField world, FragmentSystem fragments, GrainSystem grains, DustSystem dust, FastRandom rng) {
        this.level = level;
        this.world = world;
        this.fragments = fragments;
        this.grains = grains;
        this.dust = dust;
        this.rng = rng;
    }

    /** Fragment sizes follow a power law, as real fragmentation does: mostly chips, a few large pieces. */
    float fragmentSize(float min, float max) {
        float u = Math.max(this.rng.next(), 1e-4f);
        return Math.min(min * (float) Math.pow(u, -0.62), max);
    }

    /** How far one can go from a point in a direction (unit length) before running into something solid. */
    float clearance(double x, double y, double z, float dx, float dy, float dz, float max) {
        for (float t = 0.5f; t < max; t += 0.5f) {
            if (this.world.cell((int) Math.floor(x + dx * t), (int) Math.floor(y + dy * t), (int) Math.floor(z + dz * t)) == VoxelField.SOLID) {
                return t - 0.5f;
            }
        }
        return max;
    }

    ShapeFamily family(Matter m) {
        return this.rng.chance(0.74f) ? m.primary : m.secondary;
    }

    /** Throws one fragment of a block. Light, flat things are capped in size and always get their own shape. */
    int fragment(BlockLook look, int tint, double x, double y, double z, float size, float vx, float vy, float vz, int light) {
        ShapeFamily f = this.family(look.matter);
        if (f == ShapeFamily.LEAF) {
            size = this.rng.range(0.045f, 0.10f);
        } else if (f == ShapeFamily.BLADE) {
            size = this.rng.range(0.07f, 0.17f);
        } else if (look.matter.isGranular()) {
            size = Math.min(size, 0.11f);
        }
        return this.fragments.spawn(look, f, tint, x, y, z, size, vx, vy, vz, light);
    }

    void grain(BlockLook look, int tint, double x, double y, double z, float vx, float vy, float vz, int light) {
        float s = this.rng.range(0.014f, 0.034f);
        this.grains.spawn(look, tint, x, y, z, s, vx, vy, vz, this.rng.range(1.6f, 6f), light);
    }

    int dust(BlockLook look, int tint, double x, double y, double z, float vx, float vy, float vz, float size, float growth, float opacity, float life, int light) {
        float[] c = look.dustColour(tint, this.colour);
        // Coarse material falls out of the air sooner than rock flour does.
        float weight = look.matter.isEarth() ? 0.42f : 0.20f;
        return this.dust.spawn(x, y, z, vx, vy, vz, size, growth, opacity, life, weight * this.rng.range(0.6f, 1.4f), c[0], c[1], c[2], light);
    }

    int tint(BlockLook look, double x, double y, double z) {
        return look.tint(this.level, this.cursor.set(x, y, z));
    }

    /** Light at a point, or next to it when the point is still inside a block that is about to disappear. */
    int light(double x, double y, double z) {
        int best = LevelRenderer.getLightColor(this.level, this.cursor.set(x, y, z));
        for (int k = 0; k < 6; k++) {
            int dx = k == 0 ? 1 : k == 1 ? -1 : 0;
            int dy = k == 2 ? 1 : k == 3 ? -1 : 0;
            int dz = k == 4 ? 1 : k == 5 ? -1 : 0;
            best = brighter(best, LevelRenderer.getLightColor(this.level, this.cursor.set(x + dx, y + dy, z + dz)));
        }
        return best;
    }

    static int brighter(int a, int b) {
        return Math.max(a & 0xFFFF, b & 0xFFFF) | Math.max(a >>> 16, b >>> 16) << 16;
    }

    /** Raises block light, for things close to a fireball. */
    static int glowing(int light, int blockLevel) {
        return Math.max(light & 0xFFFF, blockLevel << 4) | light & 0xFFFF0000;
    }

    /**
     * Finds the ground at or below a height.
     *
     * @return Y of the topmost solid or partial cell, or {@code Integer.MIN_VALUE}
     */
    int ground(double x, double fromY, double z, int depth) {
        int cx = (int) Math.floor(x);
        int cz = (int) Math.floor(z);
        int top = (int) Math.floor(fromY);
        if (this.world.blocks(cx, top, cz)) {
            return Integer.MIN_VALUE;
        }
        for (int y = top - 1; y >= top - depth; y--) {
            if (this.world.blocks(cx, y, cz)) {
                return y;
            }
        }
        return Integer.MIN_VALUE;
    }

    /** Look of whatever is at a position, or null for air and unloaded space. */
    BlockLook lookAt(int x, int y, int z) {
        BlockState s = this.world.state(x, y, z);
        return s == null || s.isAir() || !s.getFluidState().isEmpty() ? null : BlockLook.of(s);
    }

    boolean isWater(double x, double y, double z) {
        return this.world.cell((int) Math.floor(x), (int) Math.floor(y), (int) Math.floor(z)) == VoxelField.WATER;
    }
}
