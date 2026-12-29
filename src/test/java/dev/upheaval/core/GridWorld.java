package dev.upheaval.core;

import dev.upheaval.core.physics.VoxelField;
import dev.upheaval.core.structure.StructureView;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/** Tiny synthetic world: natural rock below y=0, plus whatever a test places. */
final class GridWorld implements VoxelField, StructureView {
    final Map<Long, Matter> placed = new HashMap<>();
    final Set<Long> removed = new HashSet<>();
    final Map<Long, float[]> partial = new HashMap<>();
    int waterLevel = Integer.MIN_VALUE;

    static long k(int x, int y, int z) {
        return (long) (x + 1000) * 4_000_000L + (long) (y + 1000) * 2000L + z + 1000;
    }

    void put(int x, int y, int z, Matter m) {
        this.placed.put(k(x, y, z), m);
        this.removed.remove(k(x, y, z));
    }

    void dig(int x, int y, int z) {
        this.placed.remove(k(x, y, z));
        this.removed.add(k(x, y, z));
    }

    @Override
    public int cell(int x, int y, int z) {
        if (this.partial.containsKey(k(x, y, z))) {
            return PARTIAL;
        }
        if (this.matter(x, y, z) != null) {
            return SOLID;
        }
        return y < this.waterLevel ? WATER : EMPTY;
    }

    @Override
    public float[] boxes(int x, int y, int z) {
        return this.partial.get(k(x, y, z));
    }

    @Override
    public Matter matter(int x, int y, int z) {
        Matter m = this.placed.get(k(x, y, z));
        return m != null ? m : y < 0 && !this.removed.contains(k(x, y, z)) ? Matter.ROCK : null;
    }

    @Override
    public boolean natural(int x, int y, int z) {
        return !this.placed.containsKey(k(x, y, z)) && y < 0;
    }

    @Override
    public boolean immovable(int x, int y, int z) {
        return y < -30;
    }
}
