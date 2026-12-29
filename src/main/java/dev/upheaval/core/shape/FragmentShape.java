package dev.upheaval.core.shape;

/**
 * Immutable quad mesh in the unit box [-1, 1]. Triangles are stored as quads with a repeated last vertex so every mesh
 * can go through the same vertex stream as block geometry.
 */
public final class FragmentShape {
    public final int quads;
    /** 12 floats per quad: four xyz corners, counter-clockwise seen from outside. */
    public final float[] positions;
    /** 3 floats per quad. */
    public final float[] normals;
    /** 8 floats per quad: planar texture coordinates in [-1, 1]. */
    public final float[] uvs;
    /** True for quads lying on the original +Y face; turf clods use this to show grass there. */
    public final boolean[] top;

    FragmentShape(int quads, float[] positions, float[] normals, float[] uvs, boolean[] top) {
        this.quads = quads;
        this.positions = positions;
        this.normals = normals;
        this.uvs = uvs;
        this.top = top;
    }
}
