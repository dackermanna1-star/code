package dev.upheaval.core;

/** Broad silhouette of a fragment. Drives mesh generation, contact hull and aerodynamics. */
public enum ShapeFamily {
    /** Irregular faceted stone. */
    ROCK,
    /** Mostly rectangular piece with broken corners: bricks, concrete, planks cut-offs. */
    BRICK,
    /** Rounded, lumpy soil. */
    CLOD,
    /** Long pointed wood shard. */
    SPLINTER,
    /** Thin angular plate with sharp corners: glass, ice. */
    SHARD,
    /** Thin sheet: metal plating, fabric scraps. */
    PLATE,
    /** Flat, single quad, flutters: leaves. */
    LEAF,
    /** Tall thin quad: grass blades, stems. */
    BLADE;

    /** Flat shapes get direction-dependent drag, which is what makes them tumble and glide. */
    public boolean isPlate() {
        return this == SHARD || this == PLATE || this == LEAF || this == BLADE;
    }

    /** Shapes drawn as double-sided flat quads instead of closed solids. */
    public boolean isFlat() {
        return this == LEAF || this == BLADE;
    }
}
