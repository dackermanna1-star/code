package dev.upheaval.core.shape;

import dev.upheaval.core.FastRandom;
import dev.upheaval.core.ShapeFamily;

/** Pre-built fragment meshes: several random variants per family, each at two levels of detail. */
public final class ShapeLibrary {
    public static final int VARIANTS = 16;
    public static final int FULL = 0;
    public static final int COARSE = 1;

    private static final FragmentShape[][][] SHAPES = new FragmentShape[ShapeFamily.values().length][VARIANTS][2];

    static {
        FastRandom rng = new FastRandom(0x5EED5EEDL);
        for (ShapeFamily family : ShapeFamily.values()) {
            for (int v = 0; v < VARIANTS; v++) {
                if (family.isFlat()) {
                    FragmentShape flat = flat();
                    SHAPES[family.ordinal()][v][FULL] = flat;
                    SHAPES[family.ordinal()][v][COARSE] = flat;
                } else {
                    long seed = rng.nextLong();
                    SHAPES[family.ordinal()][v][FULL] = build(family, new FastRandom(seed), false);
                    SHAPES[family.ordinal()][v][COARSE] = build(family, new FastRandom(seed), true);
                }
            }
        }
    }

    private ShapeLibrary() {
    }

    public static FragmentShape get(ShapeFamily family, int variant, int detail) {
        return SHAPES[family.ordinal()][variant & VARIANTS - 1][detail];
    }

    private static FragmentShape build(ShapeFamily family, FastRandom r, boolean coarse) {
        ConvexCutter c = new ConvexCutter();
        switch (family) {
            case ROCK -> {
                // A few deep cuts give large flat fracture planes, then shallower ones break up the edges.
                int deep = coarse ? 3 : 4;
                for (int i = 0; i < deep; i++) {
                    randomCut(c, r, 0.52f, 0.85f);
                }
                for (int i = 0; i < (coarse ? 0 : 6); i++) {
                    randomCut(c, r, 0.82f, 1.08f);
                }
            }
            case CLOD -> {
                for (int sx = -1; sx <= 1; sx += 2) {
                    for (int sy = -1; sy <= 1; sy += 2) {
                        for (int sz = -1; sz <= 1; sz += 2) {
                            c.cut(sx + r.signed() * .35f, sy * (sy > 0 ? .6f : 1f) + r.signed() * .3f, sz + r.signed() * .35f, r.range(1.35f, 1.75f));
                        }
                    }
                }
                for (int i = 0; i < (coarse ? 0 : 4); i++) {
                    randomCut(c, r, 0.85f, 1.05f);
                }
            }
            case BRICK -> {
                // One ragged end, a couple of knocked-off corners.
                c.cut(1f, r.signed() * .35f, r.signed() * .35f, r.range(.55f, .9f));
                if (!coarse) {
                    c.cut(1f, r.signed() * .9f, r.signed() * .9f, r.range(.9f, 1.2f));
                    for (int i = 0; i < 3; i++) {
                        c.cut(sign(r), sign(r) * r.range(.5f, 1f), sign(r) * r.range(.5f, 1f), r.range(1.7f, 2.3f));
                    }
                }
            }
            case SPLINTER -> {
                for (int end = -1; end <= 1; end += 2) {
                    c.cut(r.range(1.6f, 3f), end * r.range(.7f, 1.2f), r.signed(), r.range(.8f, 1.3f));
                    c.cut(-r.range(1.6f, 3f), end * r.range(.7f, 1.2f), r.signed(), r.range(1.0f, 1.6f));
                    if (!coarse) {
                        c.cut(r.signed(), end * r.range(.6f, 1f), sign(r) * r.range(1.6f, 3f), r.range(1.0f, 1.6f));
                    }
                }
            }
            case SHARD -> {
                float a = r.next() * 6.283f;
                int sides = coarse ? 3 : 3 + r.nextInt(3);
                for (int i = 0; i < sides; i++) {
                    float t = a + (i + r.signed() * .28f) * 6.283f / sides;
                    c.cut((float) Math.cos(t), 0f, (float) Math.sin(t), r.range(.3f, .75f));
                }
            }
            case PLATE -> {
                c.cut(1f, 0f, r.range(.4f, 1.4f) * sign(r), r.range(1.0f, 1.5f));
                if (!coarse) {
                    c.cut(-1f, 0f, r.range(.3f, 1.4f) * sign(r), r.range(.9f, 1.4f));
                    c.cut(r.signed() * .4f, 0f, 1f, r.range(.6f, .95f));
                }
            }
            default -> throw new IllegalArgumentException(family.name());
        }
        c.normalise();
        return c.bake();
    }

    /** Two opposite windings, because the block pipeline culls back faces. */
    private static FragmentShape flat() {
        float[] pos = {
            -1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1,
            1, 0, -1, 1, 0, 1, -1, 0, 1, -1, 0, -1
        };
        float[] uv = {
            -1, -1, -1, 1, 1, 1, 1, -1,
            1, -1, 1, 1, -1, 1, -1, -1
        };
        return new FragmentShape(2, pos, new float[] {0, 1, 0, 0, -1, 0}, uv, new boolean[] {true, true});
    }

    private static void randomCut(ConvexCutter c, FastRandom r, float near, float far) {
        float y = r.signed();
        float t = r.next() * 6.283f;
        float s = (float) Math.sqrt(1f - y * y);
        c.cut(s * (float) Math.cos(t), y, s * (float) Math.sin(t), r.range(near, far) * (1f + 0.35f * (1f - Math.abs(y))));
    }

    private static float sign(FastRandom r) {
        return r.next() < 0.5f ? -1f : 1f;
    }
}
