package dev.upheaval.core.physics;

import dev.upheaval.core.Matter;

/**
 * Fixed-capacity structure-of-arrays storage for rigid bodies. Slots [0, count) are always live; removal swaps the
 * last body into the hole, so iteration never touches dead memory and nothing is allocated after construction.
 */
public class BodyPool {
    public static final byte ASLEEP = 1;
    public static final byte GROUNDED = 2;
    /** Aerodynamically flat; see {@link BodySolver}. */
    public static final byte PLATE = 4;
    /** Cheap path: collides as a single point and does not receive contact torque. */
    public static final byte SIMPLE = 8;
    public static final byte SUBMERGED = 16;

    public final int capacity;
    public int count;

    public final double[] x, y, z;
    public final double[] ox, oy, oz;
    public final float[] vx, vy, vz;
    public final float[] qx, qy, qz, qw;
    public final float[] oqx, oqy, oqz, oqw;
    /** World-space angular velocity, rad/s. */
    public final float[] wx, wy, wz;
    public final float[] hx, hy, hz;
    public final float[] radius;
    public final float[] mass, invMass;
    public final float[] invIx, invIy, invIz;
    public final float[] drag, restitution, friction, rolling, buoyancy;
    /** Contact points in units of the half extents. */
    public final float[][] hull;
    public final byte[] flags;
    public final byte[] matter;
    public final short[] still;
    public final float[] age;

    public BodyPool(int capacity) {
        this.capacity = capacity;
        this.x = new double[capacity];
        this.y = new double[capacity];
        this.z = new double[capacity];
        this.ox = new double[capacity];
        this.oy = new double[capacity];
        this.oz = new double[capacity];
        this.vx = new float[capacity];
        this.vy = new float[capacity];
        this.vz = new float[capacity];
        this.qx = new float[capacity];
        this.qy = new float[capacity];
        this.qz = new float[capacity];
        this.qw = new float[capacity];
        this.oqx = new float[capacity];
        this.oqy = new float[capacity];
        this.oqz = new float[capacity];
        this.oqw = new float[capacity];
        this.wx = new float[capacity];
        this.wy = new float[capacity];
        this.wz = new float[capacity];
        this.hx = new float[capacity];
        this.hy = new float[capacity];
        this.hz = new float[capacity];
        this.radius = new float[capacity];
        this.mass = new float[capacity];
        this.invMass = new float[capacity];
        this.invIx = new float[capacity];
        this.invIy = new float[capacity];
        this.invIz = new float[capacity];
        this.drag = new float[capacity];
        this.restitution = new float[capacity];
        this.friction = new float[capacity];
        this.rolling = new float[capacity];
        this.buoyancy = new float[capacity];
        this.hull = new float[capacity][];
        this.flags = new byte[capacity];
        this.matter = new byte[capacity];
        this.still = new short[capacity];
        this.age = new float[capacity];
    }

    public boolean isFull() {
        return this.count >= this.capacity;
    }

    public final boolean has(int i, byte flag) {
        return (this.flags[i] & flag) != 0;
    }

    public final void set(int i, byte flag, boolean on) {
        if (on) {
            this.flags[i] |= flag;
        } else {
            this.flags[i] &= (byte) ~flag;
        }
    }

    /**
     * Adds a box-like body at rest with identity orientation.
     *
     * @param fill fraction of the bounding box actually occupied by material
     * @return the slot, or -1 when the pool is full
     */
    public int add(Matter matter, double px, double py, double pz, float hx, float hy, float hz, float fill, float[] hull) {
        if (this.count >= this.capacity) {
            return -1;
        }
        int i = this.count++;
        this.x[i] = this.ox[i] = px;
        this.y[i] = this.oy[i] = py;
        this.z[i] = this.oz[i] = pz;
        this.vx[i] = this.vy[i] = this.vz[i] = 0f;
        this.wx[i] = this.wy[i] = this.wz[i] = 0f;
        this.setRotation(i, 0f, 0f, 0f, 1f);
        this.hx[i] = hx;
        this.hy[i] = hy;
        this.hz[i] = hz;
        this.radius[i] = (float) Math.sqrt(hx * hx + hy * hy + hz * hz);
        float volume = 8f * hx * hy * hz * fill;
        float m = Math.max(volume * matter.density, 1e-4f);
        this.mass[i] = m;
        this.invMass[i] = 1f / m;
        // Very thin bodies have near-zero inertia about their long axis, which makes an explicit solver explode.
        float floor = 0.35f * Math.max(hx, Math.max(hy, hz));
        float ax = Math.max(hx, floor);
        float ay = Math.max(hy, floor);
        float az = Math.max(hz, floor);
        this.invIx[i] = 3f / (m * (ay * ay + az * az));
        this.invIy[i] = 3f / (m * (ax * ax + az * az));
        this.invIz[i] = 3f / (m * (ax * ax + ay * ay));
        float area = 4f * (hx * hy + hy * hz + hx * hz) / 1.5f;
        this.drag[i] = 0.5f * 1.2f * 1.05f * area / m;
        this.restitution[i] = matter.restitution;
        this.friction[i] = matter.friction;
        this.rolling[i] = matter.rolling;
        this.buoyancy[i] = 1000f / matter.density;
        this.hull[i] = hull;
        this.flags[i] = 0;
        this.matter[i] = (byte) matter.ordinal();
        this.still[i] = 0;
        this.age[i] = 0f;
        return i;
    }

    public final Matter matterOf(int i) {
        return Matter.byId(this.matter[i]);
    }

    public final void setRotation(int i, float x, float y, float z, float w) {
        this.qx[i] = this.oqx[i] = x;
        this.qy[i] = this.oqy[i] = y;
        this.qz[i] = this.oqz[i] = z;
        this.qw[i] = this.oqw[i] = w;
    }

    public final void setVelocity(int i, float x, float y, float z) {
        this.vx[i] = x;
        this.vy[i] = y;
        this.vz[i] = z;
    }

    public final void setSpin(int i, float x, float y, float z) {
        this.wx[i] = x;
        this.wy[i] = y;
        this.wz[i] = z;
    }

    public final float speedSqr(int i) {
        return this.vx[i] * this.vx[i] + this.vy[i] * this.vy[i] + this.vz[i] * this.vz[i];
    }

    public final void wake(int i) {
        this.flags[i] &= ~ASLEEP;
        this.still[i] = 0;
    }

    /** Copies the current pose into the previous pose; call once per tick before stepping. */
    public final void beginTick(int i) {
        this.ox[i] = this.x[i];
        this.oy[i] = this.y[i];
        this.oz[i] = this.z[i];
        this.oqx[i] = this.qx[i];
        this.oqy[i] = this.qy[i];
        this.oqz[i] = this.qz[i];
        this.oqw[i] = this.qw[i];
    }

    public void remove(int i) {
        int last = --this.count;
        if (i != last) {
            this.move(last, i);
        }
        this.hull[last] = null;
    }

    public void clear() {
        java.util.Arrays.fill(this.hull, 0, this.count, null);
        this.count = 0;
    }

    /** Subclasses with extra per-body data override this and move their columns too. */
    protected void move(int from, int to) {
        this.x[to] = this.x[from];
        this.y[to] = this.y[from];
        this.z[to] = this.z[from];
        this.ox[to] = this.ox[from];
        this.oy[to] = this.oy[from];
        this.oz[to] = this.oz[from];
        this.vx[to] = this.vx[from];
        this.vy[to] = this.vy[from];
        this.vz[to] = this.vz[from];
        this.qx[to] = this.qx[from];
        this.qy[to] = this.qy[from];
        this.qz[to] = this.qz[from];
        this.qw[to] = this.qw[from];
        this.oqx[to] = this.oqx[from];
        this.oqy[to] = this.oqy[from];
        this.oqz[to] = this.oqz[from];
        this.oqw[to] = this.oqw[from];
        this.wx[to] = this.wx[from];
        this.wy[to] = this.wy[from];
        this.wz[to] = this.wz[from];
        this.hx[to] = this.hx[from];
        this.hy[to] = this.hy[from];
        this.hz[to] = this.hz[from];
        this.radius[to] = this.radius[from];
        this.mass[to] = this.mass[from];
        this.invMass[to] = this.invMass[from];
        this.invIx[to] = this.invIx[from];
        this.invIy[to] = this.invIy[from];
        this.invIz[to] = this.invIz[from];
        this.drag[to] = this.drag[from];
        this.restitution[to] = this.restitution[from];
        this.friction[to] = this.friction[from];
        this.rolling[to] = this.rolling[from];
        this.buoyancy[to] = this.buoyancy[from];
        this.hull[to] = this.hull[from];
        this.flags[to] = this.flags[from];
        this.matter[to] = this.matter[from];
        this.still[to] = this.still[from];
        this.age[to] = this.age[from];
    }
}
