package dev.upheaval.client.sim;

import dev.upheaval.core.physics.BodyPool;

/** Rigid bodies plus what is needed to draw them. */
public final class FragmentPool extends BodyPool {
    /** Centre and half size of the texture window, in atlas coordinates. */
    public final float[] cu, cv, su, sv;
    public final float[] topU, topV;
    public final int[] tint, topTint;
    public final int[] light;
    public final float[] life;
    public final byte[] family, variant, generation;
    /** Seconds of dust trail left. */
    public final float[] trail;
    /** Impact speed that broke this fragment during the current tick, or 0. */
    final float[] broken;

    public FragmentPool(int capacity) {
        super(capacity);
        this.cu = new float[capacity];
        this.cv = new float[capacity];
        this.su = new float[capacity];
        this.sv = new float[capacity];
        this.topU = new float[capacity];
        this.topV = new float[capacity];
        this.tint = new int[capacity];
        this.topTint = new int[capacity];
        this.light = new int[capacity];
        this.life = new float[capacity];
        this.family = new byte[capacity];
        this.variant = new byte[capacity];
        this.generation = new byte[capacity];
        this.trail = new float[capacity];
        this.broken = new float[capacity];
    }

    @Override
    protected void move(int from, int to) {
        super.move(from, to);
        this.cu[to] = this.cu[from];
        this.cv[to] = this.cv[from];
        this.su[to] = this.su[from];
        this.sv[to] = this.sv[from];
        this.topU[to] = this.topU[from];
        this.topV[to] = this.topV[from];
        this.tint[to] = this.tint[from];
        this.topTint[to] = this.topTint[from];
        this.light[to] = this.light[from];
        this.life[to] = this.life[from];
        this.family[to] = this.family[from];
        this.variant[to] = this.variant[from];
        this.generation[to] = this.generation[from];
        this.trail[to] = this.trail[from];
        this.broken[to] = this.broken[from];
    }

    /** 1 for most of a fragment's life, then shrinks to 0 so that debris vanishes without popping. */
    public float scale(int i, float partial) {
        float left = this.life[i] - this.age[i] - partial * 0.05f;
        return left >= 1.5f ? 1f : Math.max(left / 1.5f, 0f);
    }
}
