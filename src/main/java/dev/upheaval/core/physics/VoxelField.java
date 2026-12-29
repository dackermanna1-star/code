package dev.upheaval.core.physics;

/**
 * Collision view of the block world. The solver only ever sees this interface, so it can run against a
 * server level, a client level or a synthetic grid in a unit test.
 */
public interface VoxelField {
    int EMPTY = 0;
    /** Full, solid cube. */
    int SOLID = 1;
    /** Collision shape made of boxes, see {@link #boxes}. */
    int PARTIAL = 2;
    int WATER = 3;
    int LAVA = 4;

    int cell(int x, int y, int z);

    /** Packed {@code minX,minY,minZ,maxX,maxY,maxZ} sextuples in cell-local coordinates for PARTIAL cells. */
    float[] boxes(int x, int y, int z);

    default boolean blocks(int x, int y, int z) {
        return this.cell(x, y, z) == SOLID;
    }
}
