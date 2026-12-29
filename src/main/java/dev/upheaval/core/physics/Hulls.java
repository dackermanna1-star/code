package dev.upheaval.core.physics;

import dev.upheaval.core.ShapeFamily;

/** Shared contact point sets, in units of a body's half extents. */
public final class Hulls {
    /** Eight corners: sits flat, tumbles edge over edge. */
    public static final float[] BOX = {
        -1, -1, -1, 1, -1, -1, -1, 1, -1, 1, 1, -1,
        -1, -1, 1, 1, -1, 1, -1, 1, 1, 1, 1, 1
    };
    /** Corners pulled in plus face centres: approximates a sphere, so it rolls downhill. */
    public static final float[] ROUND;
    /** Four corners of a flat plate. */
    public static final float[] QUAD = {-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1};
    /** Two pointed ends and a waist, for splinters whose long axis is Y. */
    public static final float[] ROD = {
        0, -1, 0, 0, 1, 0,
        -1, -.45f, 0, 1, .45f, 0, 0, .45f, -1, 0, -.45f, 1
    };

    static {
        float c = 0.62f;
        ROUND = new float[14 * 3];
        for (int i = 0; i < 8; i++) {
            for (int a = 0; a < 3; a++) {
                ROUND[i * 3 + a] = BOX[i * 3 + a] * c;
            }
        }
        float[] faces = {1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1};
        System.arraycopy(faces, 0, ROUND, 24, 18);
    }

    private Hulls() {
    }

    public static float[] forFamily(ShapeFamily family) {
        return switch (family) {
            case ROCK, CLOD -> ROUND;
            case BRICK, SHARD, PLATE -> BOX;
            case SPLINTER -> ROD;
            case LEAF, BLADE -> QUAD;
        };
    }
}
