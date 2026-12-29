package dev.upheaval.core.physics;

/**
 * Explicit rigid-body solver for boxes, rocks, splinters and plates against a voxel world.
 *
 * <p>Each body carries a handful of contact points. A point found inside solid material yields a contact, resolved with
 * a sequential impulse (restitution + Coulomb friction) that also produces torque, so bodies tumble, skid, roll and
 * finally lie flat without any scripted behaviour. Bodies at rest go to sleep and cost nothing until woken.
 *
 * <p>All units are SI: metres (= blocks), seconds, kilograms. The instance holds only scratch state and is not thread
 * safe; use one solver per simulation.
 */
public final class BodySolver {
    private static final float SLOP = 0.004f;
    private static final float MAX_SPIN = 26f;
    private static final float MAX_SPEED = 70f;
    private static final float SLEEP_LINEAR = 0.045f;
    private static final float SLEEP_ANGULAR = 0.10f;
    private static final int SLEEP_STEPS = 10;
    /** Longest distance a body may travel per substep; just under half a block so walls cannot be skipped. */
    private static final float MAX_TRAVEL = 0.42f;

    public float gravity = 13f;
    public float windX;
    public float windZ;
    /** Friction multiplier for wet ground, 1 = dry. */
    public float wetness = 1f;
    public int maxSubsteps = 6;

    private final BodyPool pool;
    private VoxelField field;

    // Rotation matrix of the body being stepped.
    private float m00, m01, m02, m10, m11, m12, m20, m21, m22;
    // Result of the last contact probe.
    private float nx, ny, nz, depth;
    // Accumulated positional correction, per axis and direction.
    private float pushPosX, pushNegX, pushPosY, pushNegY, pushPosZ, pushNegZ;
    private float hitSpeed, hitNx, hitNy, hitNz;
    private double hitX, hitY, hitZ;
    private boolean touching;

    public BodySolver(BodyPool pool) {
        this.pool = pool;
    }

    /** Advances one body by {@code dt} seconds, substepping as its speed requires. */
    public void step(int i, VoxelField field, float dt, ImpactListener listener) {
        BodyPool p = this.pool;
        p.beginTick(i);
        p.age[i] += dt;
        if (p.has(i, BodyPool.ASLEEP)) {
            return;
        }
        this.field = field;
        this.hitSpeed = 0f;
        float speed = (float) Math.sqrt(p.speedSqr(i)) + this.gravity * dt;
        // Spin matters too: the tip of a long body sweeps faster than its centre moves.
        float spin = (float) Math.sqrt(p.wx[i] * p.wx[i] + p.wy[i] * p.wy[i] + p.wz[i] * p.wz[i]) * p.radius[i];
        int steps = (int) Math.ceil((speed + 0.5f * spin) * dt / MAX_TRAVEL);
        int least = p.has(i, BodyPool.SIMPLE) ? 1 : 2;
        steps = Math.min(Math.max(steps, least), this.maxSubsteps);
        float h = dt / steps;
        for (int s = 0; s < steps && !p.has(i, BodyPool.ASLEEP); s++) {
            this.substep(i, h);
        }
        if (this.hitSpeed > 0f) {
            listener.onImpact(i, this.hitX, this.hitY, this.hitZ, this.hitNx, this.hitNy, this.hitNz, this.hitSpeed);
        }
    }

    private void substep(int i, float h) {
        BodyPool p = this.pool;
        this.loadRotation(i);
        this.integrateForces(i, h);

        double px = p.x[i];
        double py = p.y[i];
        double pz = p.z[i];
        p.x[i] += p.vx[i] * h;
        p.y[i] += p.vy[i] * h;
        p.z[i] += p.vz[i] * h;

        boolean simple = p.has(i, BodyPool.SIMPLE);
        this.integrateSpin(i, h);
        if (!simple) {
            this.loadRotation(i);
        }

        this.touching = false;
        // The centre ending up in solid rock means the step tunnelled; go back and bounce.
        if (this.field.blocks(floor(p.x[i]), floor(p.y[i]), floor(p.z[i]))) {
            this.recoverCentre(i, px, py, pz);
        }

        this.pushPosX = this.pushNegX = this.pushPosY = this.pushNegY = this.pushPosZ = this.pushNegZ = 0f;
        if (simple) {
            this.simpleContact(i);
        } else {
            this.hullContacts(i);
        }
        p.x[i] += (this.pushPosX - this.pushNegX) * 0.7f;
        p.y[i] += (this.pushPosY - this.pushNegY) * 0.7f;
        p.z[i] += (this.pushPosZ - this.pushNegZ) * 0.7f;

        p.set(i, BodyPool.GROUNDED, this.touching);
        if (this.touching) {
            this.settle(i, h);
        } else {
            p.still[i] = 0;
        }
    }

    private void integrateForces(int i, float h) {
        BodyPool p = this.pool;
        int cell = this.field.cell(floor(p.x[i]), floor(p.y[i]), floor(p.z[i]));
        boolean wet = cell == VoxelField.WATER || cell == VoxelField.LAVA;
        p.set(i, BodyPool.SUBMERGED, wet);
        float g = this.gravity;
        if (wet) {
            // Buoyant force is limited so that light debris bobs up instead of being fired out of the water.
            g *= 1f - Math.min(p.buoyancy[i], 1.6f);
        }
        p.vy[i] -= g * h;

        float rx = p.vx[i] - (wet ? 0f : this.windX);
        float ry = p.vy[i];
        float rz = p.vz[i] - (wet ? 0f : this.windZ);
        float k = p.drag[i] * (wet ? 30f : 1f);
        if (p.has(i, BodyPool.PLATE)) {
            // Split the airflow into parts across and along the plate. Broadside drag is ~20x higher, which turns a
            // falling sheet into a glider and gives leaves their side-to-side flutter.
            float ax = this.m01;
            float ay = this.m11;
            float az = this.m21;
            float across = rx * ax + ry * ay + rz * az;
            float ka = 1f / (1f + k * 3.2f * Math.abs(across) * h);
            float dv = across * (ka - 1f);
            p.vx[i] += ax * dv;
            p.vy[i] += ay * dv;
            p.vz[i] += az * dv;
            k *= 0.18f;
            // Pressure on the leading edge pitches the plate, but only while there is air under it.
            float torque = p.has(i, BodyPool.GROUNDED) ? 0f : Math.min(Math.abs(across) * 3.5f, 9f) * h;
            float phase = i * 1.7f + p.age[i] * 5f;
            p.wx[i] += (float) Math.sin(phase) * torque;
            p.wz[i] += (float) Math.cos(phase * 0.83f) * torque;
        }
        float sp = (float) Math.sqrt(rx * rx + ry * ry + rz * rz);
        float f = 1f / (1f + k * sp * h) - 1f;
        p.vx[i] += rx * f;
        p.vy[i] += ry * f;
        p.vz[i] += rz * f;

        float v2 = p.speedSqr(i);
        if (v2 > MAX_SPEED * MAX_SPEED) {
            float s = MAX_SPEED / (float) Math.sqrt(v2);
            p.vx[i] *= s;
            p.vy[i] *= s;
            p.vz[i] *= s;
        }
    }

    private void integrateSpin(int i, float h) {
        BodyPool p = this.pool;
        float damp = 1f - Math.min((p.has(i, BodyPool.SUBMERGED) ? 3f : 0.12f) * h, 0.9f);
        float wx = p.wx[i] * damp;
        float wy = p.wy[i] * damp;
        float wz = p.wz[i] * damp;
        float w2 = wx * wx + wy * wy + wz * wz;
        if (w2 > MAX_SPIN * MAX_SPIN) {
            float s = MAX_SPIN / (float) Math.sqrt(w2);
            wx *= s;
            wy *= s;
            wz *= s;
        }
        p.wx[i] = wx;
        p.wy[i] = wy;
        p.wz[i] = wz;
        float qx = p.qx[i];
        float qy = p.qy[i];
        float qz = p.qz[i];
        float qw = p.qw[i];
        float k = 0.5f * h;
        float ax = qx + k * (wx * qw + wy * qz - wz * qy);
        float ay = qy + k * (wy * qw + wz * qx - wx * qz);
        float az = qz + k * (wz * qw + wx * qy - wy * qx);
        float aw = qw - k * (wx * qx + wy * qy + wz * qz);
        float inv = 1f / (float) Math.sqrt(ax * ax + ay * ay + az * az + aw * aw);
        p.qx[i] = ax * inv;
        p.qy[i] = ay * inv;
        p.qz[i] = az * inv;
        p.qw[i] = aw * inv;
    }

    private void recoverCentre(int i, double px, double py, double pz) {
        BodyPool p = this.pool;
        if (this.field.blocks(floor(px), floor(py), floor(pz))) {
            // Was already inside: a block appeared on top of the body. Lift it out.
            p.y[i] = Math.floor(p.y[i]) + 1.02;
            p.vx[i] *= 0.2f;
            p.vy[i] = Math.max(p.vy[i], 0f);
            p.vz[i] *= 0.2f;
            this.touching = true;
            return;
        }
        // Test one axis at a time so the body keeps sliding along the wall it hit.
        double tx = p.x[i];
        double ty = p.y[i];
        double tz = p.z[i];
        float e = -p.restitution[i];
        // Thin bodies always land here rather than on their hull, so this path needs friction as well.
        float grip = 1f - Math.min(p.friction[i] * this.wetness * 0.4f, 0.9f);
        if (this.field.blocks(floor(px), floor(ty), floor(pz))) {
            this.recordHit(tx, ty, tz, 0f, Math.signum(-p.vy[i]), 0f, Math.abs(p.vy[i]));
            ty = py;
            p.vy[i] *= e;
            p.vx[i] *= grip;
            p.vz[i] *= grip;
        }
        if (this.field.blocks(floor(tx), floor(ty), floor(pz))) {
            this.recordHit(tx, ty, tz, Math.signum(-p.vx[i]), 0f, 0f, Math.abs(p.vx[i]));
            tx = px;
            p.vx[i] *= e;
        }
        if (this.field.blocks(floor(tx), floor(ty), floor(tz))) {
            this.recordHit(tx, ty, tz, 0f, 0f, Math.signum(-p.vz[i]), Math.abs(p.vz[i]));
            tz = pz;
            p.vz[i] *= e;
        }
        p.x[i] = tx;
        p.y[i] = ty;
        p.z[i] = tz;
        this.touching = true;
    }

    private void hullContacts(int i) {
        BodyPool p = this.pool;
        float[] hull = p.hull[i];
        float hx = p.hx[i];
        float hy = p.hy[i];
        float hz = p.hz[i];
        double cx = p.x[i];
        double cy = p.y[i];
        double cz = p.z[i];
        if (p.radius[i] < 0.45f && !this.nearSolid(cx, cy, cz, p.radius[i])) {
            return;
        }
        for (int k = 0; k < hull.length; k += 3) {
            float lx = hull[k] * hx;
            float ly = hull[k + 1] * hy;
            float lz = hull[k + 2] * hz;
            float rx = this.m00 * lx + this.m01 * ly + this.m02 * lz;
            float ry = this.m10 * lx + this.m11 * ly + this.m12 * lz;
            float rz = this.m20 * lx + this.m21 * ly + this.m22 * lz;
            if (this.probe(cx + rx, cy + ry, cz + rz, p.vx[i], p.vy[i], p.vz[i], cy)) {
                this.push();
                this.resolve(i, rx, ry, rz, cx + rx, cy + ry, cz + rz);
            }
        }
    }

    /** Small bodies are mostly airborne; checking the few cells they overlap skips the whole hull loop. */
    private boolean nearSolid(double cx, double cy, double cz, float r) {
        int x0 = floor(cx - r);
        int x1 = floor(cx + r);
        int y0 = floor(cy - r);
        int y1 = floor(cy + r);
        int z0 = floor(cz - r);
        int z1 = floor(cz + r);
        for (int y = y0; y <= y1; y++) {
            for (int x = x0; x <= x1; x++) {
                for (int z = z0; z <= z1; z++) {
                    int c = this.field.cell(x, y, z);
                    if (c == VoxelField.SOLID || c == VoxelField.PARTIAL) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    private void simpleContact(int i) {
        BodyPool p = this.pool;
        float r = Math.min(p.hx[i], Math.min(p.hy[i], p.hz[i]));
        double cy = p.y[i] - r;
        if (this.probe(p.x[i], cy, p.z[i], p.vx[i], p.vy[i], p.vz[i], p.y[i])) {
            this.push();
            this.touching = true;
            float vn = p.vx[i] * this.nx + p.vy[i] * this.ny + p.vz[i] * this.nz;
            if (vn < 0f) {
                this.recordHit(p.x[i], cy, p.z[i], this.nx, this.ny, this.nz, -vn);
                float bounce = -vn > 0.9f ? p.restitution[i] : 0f;
                float j = -(1f + bounce) * vn;
                p.vx[i] += this.nx * j;
                p.vy[i] += this.ny * j;
                p.vz[i] += this.nz * j;
                float keep = 1f - Math.min(p.friction[i] * this.wetness * 0.45f, 0.95f);
                float ux = p.vx[i] * (1f - Math.abs(this.nx));
                float uy = p.vy[i] * (1f - Math.abs(this.ny));
                float uz = p.vz[i] * (1f - Math.abs(this.nz));
                p.vx[i] -= ux * (1f - keep);
                p.vy[i] -= uy * (1f - keep);
                p.vz[i] -= uz * (1f - keep);
                // Roll about the axis the ground would impose.
                float inv = 1f / Math.max(r, 0.03f);
                p.wx[i] += (p.vz[i] * inv - p.wx[i]) * 0.5f;
                p.wz[i] += (-p.vx[i] * inv - p.wz[i]) * 0.5f;
                p.wy[i] *= 0.7f;
            }
        }
    }

    private void push() {
        float d = this.depth - SLOP;
        if (d <= 0f) {
            return;
        }
        if (this.nx > 0f) {
            this.pushPosX = Math.max(this.pushPosX, d);
        } else if (this.nx < 0f) {
            this.pushNegX = Math.max(this.pushNegX, d);
        } else if (this.ny > 0f) {
            this.pushPosY = Math.max(this.pushPosY, d);
        } else if (this.ny < 0f) {
            this.pushNegY = Math.max(this.pushNegY, d);
        } else if (this.nz > 0f) {
            this.pushPosZ = Math.max(this.pushPosZ, d);
        } else {
            this.pushNegZ = Math.max(this.pushNegZ, d);
        }
    }

    /** Applies the contact impulse at offset r for the probe result currently held in n/depth. */
    private void resolve(int i, float rx, float ry, float rz, double wx, double wy, double wz) {
        BodyPool p = this.pool;
        this.touching = true;
        float nx = this.nx;
        float ny = this.ny;
        float nz = this.nz;
        float ux = p.vx[i] + p.wy[i] * rz - p.wz[i] * ry;
        float uy = p.vy[i] + p.wz[i] * rx - p.wx[i] * rz;
        float uz = p.vz[i] + p.wx[i] * ry - p.wy[i] * rx;
        float vn = ux * nx + uy * ny + uz * nz;
        if (vn >= 0f) {
            return;
        }
        this.recordHit(wx, wy, wz, nx, ny, nz, -vn);

        float jn = -(1f + (vn < -0.9f ? p.restitution[i] : 0f)) * vn / this.effectiveInverseMass(i, rx, ry, rz, nx, ny, nz);
        this.applyImpulse(i, rx, ry, rz, nx * jn, ny * jn, nz * jn);

        ux = p.vx[i] + p.wy[i] * rz - p.wz[i] * ry;
        uy = p.vy[i] + p.wz[i] * rx - p.wx[i] * rz;
        uz = p.vz[i] + p.wx[i] * ry - p.wy[i] * rx;
        vn = ux * nx + uy * ny + uz * nz;
        float tx = ux - vn * nx;
        float ty = uy - vn * ny;
        float tz = uz - vn * nz;
        float vt = (float) Math.sqrt(tx * tx + ty * ty + tz * tz);
        if (vt < 1e-4f) {
            return;
        }
        float inv = 1f / vt;
        tx *= inv;
        ty *= inv;
        tz *= inv;
        float jt = vt / this.effectiveInverseMass(i, rx, ry, rz, tx, ty, tz);
        jt = -Math.min(jt, p.friction[i] * this.wetness * jn);
        this.applyImpulse(i, rx, ry, rz, tx * jt, ty * jt, tz * jt);
    }

    private float effectiveInverseMass(int i, float rx, float ry, float rz, float dx, float dy, float dz) {
        BodyPool p = this.pool;
        float cx = ry * dz - rz * dy;
        float cy = rz * dx - rx * dz;
        float cz = rx * dy - ry * dx;
        float bx = (this.m00 * cx + this.m10 * cy + this.m20 * cz);
        float by = (this.m01 * cx + this.m11 * cy + this.m21 * cz);
        float bz = (this.m02 * cx + this.m12 * cy + this.m22 * cz);
        return p.invMass[i] + bx * bx * p.invIx[i] + by * by * p.invIy[i] + bz * bz * p.invIz[i];
    }

    private void applyImpulse(int i, float rx, float ry, float rz, float jx, float jy, float jz) {
        BodyPool p = this.pool;
        float im = p.invMass[i];
        p.vx[i] += jx * im;
        p.vy[i] += jy * im;
        p.vz[i] += jz * im;
        float cx = ry * jz - rz * jy;
        float cy = rz * jx - rx * jz;
        float cz = rx * jy - ry * jx;
        float bx = (this.m00 * cx + this.m10 * cy + this.m20 * cz) * p.invIx[i];
        float by = (this.m01 * cx + this.m11 * cy + this.m21 * cz) * p.invIy[i];
        float bz = (this.m02 * cx + this.m12 * cy + this.m22 * cz) * p.invIz[i];
        p.wx[i] += this.m00 * bx + this.m01 * by + this.m02 * bz;
        p.wy[i] += this.m10 * bx + this.m11 * by + this.m12 * bz;
        p.wz[i] += this.m20 * bx + this.m21 * by + this.m22 * bz;
    }

    private void settle(int i, float h) {
        BodyPool p = this.pool;
        // Rolling resistance: soft, crumbly material stops quickly, round rock keeps going.
        float roll = 1f - Math.min(p.rolling[i] * 9f * h, 0.6f);
        p.wx[i] *= roll;
        p.wy[i] *= roll;
        p.wz[i] *= roll;
        float v2 = p.speedSqr(i);
        float r = p.radius[i];
        float w2 = (p.wx[i] * p.wx[i] + p.wy[i] * p.wy[i] + p.wz[i] * p.wz[i]) * r * r;
        // Gravity re-adds g*h every substep before the contact removes it, so compare against that too.
        float limit = SLEEP_LINEAR + this.gravity * this.gravity * h * h * 1.2f;
        if (v2 < limit && w2 < SLEEP_ANGULAR && !p.has(i, BodyPool.SUBMERGED)) {
            p.vx[i] *= 0.8f;
            p.vz[i] *= 0.8f;
            p.wx[i] *= 0.8f;
            p.wy[i] *= 0.8f;
            p.wz[i] *= 0.8f;
            if (++p.still[i] > SLEEP_STEPS) {
                p.set(i, BodyPool.ASLEEP, true);
                p.setVelocity(i, 0f, 0f, 0f);
                p.setSpin(i, 0f, 0f, 0f);
            }
        } else if (p.still[i] > 0) {
            p.still[i]--;
        }
    }

    private void recordHit(double x, double y, double z, float nx, float ny, float nz, float speed) {
        if (speed > this.hitSpeed) {
            this.hitSpeed = speed;
            this.hitX = x;
            this.hitY = y;
            this.hitZ = z;
            this.hitNx = nx;
            this.hitNy = ny;
            this.hitNz = nz;
        }
    }

    /** Finds the face through which a point inside solid material should be pushed out. */
    private boolean probe(double x, double y, double z, float vx, float vy, float vz, double centreY) {
        int cx = floor(x);
        int cy = floor(y);
        int cz = floor(z);
        int cell = this.field.cell(cx, cy, cz);
        if (cell == VoxelField.SOLID) {
            float fx = (float) (x - cx);
            float fy = (float) (y - cy);
            float fz = (float) (z - cz);
            float best = Float.MAX_VALUE;
            // A face is only a candidate if the neighbour behind it is open. Moving away from a face is penalised so
            // a point that has just entered through the floor is not ejected sideways.
            if (!this.field.blocks(cx, cy + 1, cz)) {
                float d = 1f - fy;
                float score = d + (vy > 0.5f ? 0.3f : 0f) - 0.04f;
                best = score;
                this.face(0f, 1f, 0f, d);
            }
            if (!this.field.blocks(cx, cy - 1, cz)) {
                float score = fy + (vy < 0.5f ? 0.5f : 0f) + (y < centreY ? 0.5f : 0f);
                if (score < best) {
                    best = score;
                    this.face(0f, -1f, 0f, fy);
                }
            }
            if (!this.field.blocks(cx + 1, cy, cz)) {
                float score = 1f - fx + (vx >= 0f ? 0.3f : 0f);
                if (score < best) {
                    best = score;
                    this.face(1f, 0f, 0f, 1f - fx);
                }
            }
            if (!this.field.blocks(cx - 1, cy, cz)) {
                float score = fx + (vx <= 0f ? 0.3f : 0f);
                if (score < best) {
                    best = score;
                    this.face(-1f, 0f, 0f, fx);
                }
            }
            if (!this.field.blocks(cx, cy, cz + 1)) {
                float score = 1f - fz + (vz >= 0f ? 0.3f : 0f);
                if (score < best) {
                    best = score;
                    this.face(0f, 0f, 1f, 1f - fz);
                }
            }
            if (!this.field.blocks(cx, cy, cz - 1)) {
                float score = fz + (vz <= 0f ? 0.3f : 0f);
                if (score < best) {
                    best = score;
                    this.face(0f, 0f, -1f, fz);
                }
            }
            if (best == Float.MAX_VALUE) {
                this.face(0f, 1f, 0f, 1f - fy);
            }
            // Large bodies can have points deep below a surface; never correct more than this in one go.
            this.depth = Math.min(this.depth, 0.5f);
            return true;
        }
        if (cell == VoxelField.PARTIAL) {
            float[] boxes = this.field.boxes(cx, cy, cz);
            float fx = (float) (x - cx);
            float fy = (float) (y - cy);
            float fz = (float) (z - cz);
            for (int k = 0; k + 5 < boxes.length; k += 6) {
                if (fx > boxes[k] && fy > boxes[k + 1] && fz > boxes[k + 2]
                    && fx < boxes[k + 3] && fy < boxes[k + 4] && fz < boxes[k + 5]) {
                    this.probeBox(boxes, k, fx, fy, fz, vx, vy, vz);
                    return true;
                }
            }
        }
        return false;
    }

    private void probeBox(float[] b, int k, float fx, float fy, float fz, float vx, float vy, float vz) {
        float best = b[k + 4] - fy + (vy > 0.5f ? 0.3f : 0f) - 0.04f;
        this.face(0f, 1f, 0f, b[k + 4] - fy);
        float s = fy - b[k + 1] + (vy < 0.5f ? 0.5f : 0f);
        if (s < best) {
            best = s;
            this.face(0f, -1f, 0f, fy - b[k + 1]);
        }
        s = b[k + 3] - fx + (vx >= 0f ? 0.3f : 0f);
        if (s < best) {
            best = s;
            this.face(1f, 0f, 0f, b[k + 3] - fx);
        }
        s = fx - b[k] + (vx <= 0f ? 0.3f : 0f);
        if (s < best) {
            best = s;
            this.face(-1f, 0f, 0f, fx - b[k]);
        }
        s = b[k + 5] - fz + (vz >= 0f ? 0.3f : 0f);
        if (s < best) {
            best = s;
            this.face(0f, 0f, 1f, b[k + 5] - fz);
        }
        s = fz - b[k + 2] + (vz <= 0f ? 0.3f : 0f);
        if (s < best) {
            this.face(0f, 0f, -1f, fz - b[k + 2]);
        }
    }

    private void face(float x, float y, float z, float d) {
        this.nx = x;
        this.ny = y;
        this.nz = z;
        this.depth = d;
    }

    private void loadRotation(int i) {
        BodyPool p = this.pool;
        float x = p.qx[i];
        float y = p.qy[i];
        float z = p.qz[i];
        float w = p.qw[i];
        this.m00 = 1f - 2f * (y * y + z * z);
        this.m01 = 2f * (x * y - z * w);
        this.m02 = 2f * (x * z + y * w);
        this.m10 = 2f * (x * y + z * w);
        this.m11 = 1f - 2f * (x * x + z * z);
        this.m12 = 2f * (y * z - x * w);
        this.m20 = 2f * (x * z - y * w);
        this.m21 = 2f * (y * z + x * w);
        this.m22 = 1f - 2f * (x * x + y * y);
    }

    private static int floor(double v) {
        int i = (int) v;
        return v < i ? i - 1 : i;
    }
}
