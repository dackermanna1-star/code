package dev.upheaval.core;

/**
 * Physical description of a class of material. Everything the simulation does differently for stone,
 * soil or timber is a number in this table; there is no per-material branching in the solvers.
 */
public enum Matter {
    //         density rest. fric. roll  crack  dust  grain span  hang  load  shapes
    ROCK(      2600f, .30f, .60f, .10f, 8.0f, .50f, .55f, 4.5f, 2.4f, 420f, ShapeFamily.ROCK, ShapeFamily.ROCK),
    MASONRY(   2100f, .22f, .64f, .16f, 6.0f, .85f, .60f, 4.0f, 1.7f, 260f, ShapeFamily.BRICK, ShapeFamily.ROCK),
    SOIL(      1500f, .04f, .85f, .60f, 2.8f, .80f, .95f, 1.7f, 0.9f, 110f, ShapeFamily.CLOD, ShapeFamily.CLOD),
    TURF(      1350f, .05f, .90f, .65f, 3.2f, .60f, .85f, 1.9f, 1.0f, 110f, ShapeFamily.CLOD, ShapeFamily.BLADE),
    CLAY(      1700f, .03f, .90f, .70f, 4.0f, .25f, .60f, 1.9f, 1.0f, 130f, ShapeFamily.CLOD, ShapeFamily.CLOD),
    SAND(      1600f, .01f, .80f, .90f, 1.0f, 1.0f, 1.00f, 0.4f, 0.1f, 160f, ShapeFamily.CLOD, ShapeFamily.CLOD),
    GRAVEL(    1800f, .18f, .70f, .30f, 1.5f, .65f, .90f, 0.4f, 0.1f, 180f, ShapeFamily.ROCK, ShapeFamily.CLOD),
    WOOD(       650f, .34f, .55f, .22f, 7.0f, .22f, .30f, 6.0f, 4.0f, 150f, ShapeFamily.SPLINTER, ShapeFamily.BRICK),
    FOLIAGE(    120f, .05f, .90f, .95f, 1.0f, .04f, .20f, 6.5f, 5.0f,  30f, ShapeFamily.LEAF, ShapeFamily.LEAF),
    PLANT(       90f, .04f, .95f, .95f, 0.5f, .03f, .25f, 1.0f, 1.0f,   5f, ShapeFamily.BLADE, ShapeFamily.LEAF),
    METAL(     7200f, .42f, .42f, .10f, 22.f, .05f, .10f, 11.f, 9.0f, 1600f, ShapeFamily.PLATE, ShapeFamily.BRICK),
    GLASS(     2500f, .25f, .38f, .30f, 2.2f, .06f, .55f, 3.0f, 1.6f,  70f, ShapeFamily.SHARD, ShapeFamily.SHARD),
    ICE(        900f, .22f, .10f, .15f, 4.0f, .20f, .60f, 3.0f, 1.8f, 120f, ShapeFamily.SHARD, ShapeFamily.ROCK),
    SNOW(       250f, .01f, .85f, .90f, 1.0f, .90f, .90f, 1.0f, 0.5f,  25f, ShapeFamily.CLOD, ShapeFamily.CLOD),
    FABRIC(     180f, .08f, .92f, .85f, 6.0f, .10f, .10f, 3.0f, 3.0f,  40f, ShapeFamily.PLATE, ShapeFamily.CLOD);

    /** kg per cubic metre. */
    public final float density;
    public final float restitution;
    public final float friction;
    /** 0 = rolls freely, 1 = stops dead. */
    public final float rolling;
    /** Impact speed (m/s) above which a full block of this material breaks up. */
    public final float crackSpeed;
    /** Relative amount of airborne dust released, 0..1. */
    public final float dust;
    /** Relative amount of loose grains released, 0..1. */
    public final float grain;
    /** Blocks of horizontal cantilever the material can hold. */
    public final float span;
    /** Blocks the material can hold while hanging from above. */
    public final float hang;
    /** Load, in tonnes, one block can carry before crushing. */
    public final float capacity;
    public final ShapeFamily primary;
    public final ShapeFamily secondary;

    private static final Matter[] VALUES = values();

    Matter(float density, float restitution, float friction, float rolling, float crackSpeed, float dust, float grain,
           float span, float hang, float capacity, ShapeFamily primary, ShapeFamily secondary) {
        this.density = density;
        this.restitution = restitution;
        this.friction = friction;
        this.rolling = rolling;
        this.crackSpeed = crackSpeed;
        this.dust = dust;
        this.grain = grain;
        this.span = span;
        this.hang = hang;
        this.capacity = capacity;
        this.primary = primary;
        this.secondary = secondary;
    }

    public static Matter byId(int id) {
        return id >= 0 && id < VALUES.length ? VALUES[id] : ROCK;
    }

    /** Pours instead of breaking into pieces. */
    public boolean isGranular() {
        return this == SAND || this == GRAVEL || this == SNOW;
    }

    public boolean isEarth() {
        return this == SOIL || this == TURF || this == CLAY || this.isGranular();
    }

    public boolean isVegetation() {
        return this == FOLIAGE || this == PLANT;
    }

    public boolean isHard() {
        return this == ROCK || this == MASONRY || this == METAL || this == GLASS || this == ICE;
    }

    /** Vegetation and cloth are too light to be simulated as heavy chunks. */
    public boolean formsChunks() {
        return !this.isVegetation() && this != GLASS && this != FABRIC && this != SNOW;
    }
}
