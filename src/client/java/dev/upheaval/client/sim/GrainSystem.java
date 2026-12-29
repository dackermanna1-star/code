package dev.upheaval.client.sim;

import dev.upheaval.core.FastRandom;
import dev.upheaval.core.physics.VoxelField;
import dev.upheaval.world.LevelVoxelField;
import net.minecraft.client.renderer.texture.TextureAtlasSprite;

/** Grit, crumbs and chips: thousands of points with gravity, drag and one cell lookup each per tick. */
public final class GrainSystem {
    private static final float DT = 0.05f;

    public final int capacity;
    public int count;
    public final double[] x, y, z, ox, oy, oz;
    public final float[] vx, vy, vz, size, age, life, u, v, uvHalfU, uvHalfV;
    public final int[] tint, light;
    private final boolean[] resting;
    private final FastRandom rng;

    public GrainSystem(int capacity, FastRandom rng) {
        this.capacity = capacity;
        this.rng = rng;
        this.x = new double[capacity];
        this.y = new double[capacity];
        this.z = new double[capacity];
        this.ox = new double[capacity];
        this.oy = new double[capacity];
        this.oz = new double[capacity];
        this.vx = new float[capacity];
        this.vy = new float[capacity];
        this.vz = new float[capacity];
        this.size = new float[capacity];
        this.age = new float[capacity];
        this.life = new float[capacity];
        this.u = new float[capacity];
        this.v = new float[capacity];
        this.uvHalfU = new float[capacity];
        this.uvHalfV = new float[capacity];
        this.tint = new int[capacity];
        this.light = new int[capacity];
        this.resting = new boolean[capacity];
    }

    public void spawn(BlockLook look, int tint, double px, double py, double pz, float size, float vx, float vy, float vz, float life, int light) {
        if (this.capacity == 0) {
            return;
        }
        // When full, overwrite a random grain: old ones are statistically the ones that go.
        int i = this.count < this.capacity ? this.count++ : this.rng.nextInt(this.capacity);
        this.x[i] = this.ox[i] = px;
        this.y[i] = this.oy[i] = py;
        this.z[i] = this.oz[i] = pz;
        this.vx[i] = vx;
        this.vy[i] = vy;
        this.vz[i] = vz;
        this.size[i] = size;
        this.age[i] = 0f;
        this.life[i] = life;
        TextureAtlasSprite s = look.sprite;
        float w = s.getU1() - s.getU0();
        float h = s.getV1() - s.getV0();
        this.uvHalfU[i] = w * 0.05f;
        this.uvHalfV[i] = h * 0.05f;
        this.u[i] = s.getU0() + w * this.rng.range(0.06f, 0.94f);
        this.v[i] = s.getV0() + h * this.rng.range(0.06f, 0.94f);
        this.tint[i] = look.tinted ? tint : -1;
        this.light[i] = light;
        this.resting[i] = false;
    }

    public void tick(LevelVoxelField field, Wind wind) {
        for (int i = this.count - 1; i >= 0; i--) {
            this.age[i] += DT;
            if (this.age[i] > this.life[i]) {
                this.remove(i);
                continue;
            }
            this.ox[i] = this.x[i];
            this.oy[i] = this.y[i];
            this.oz[i] = this.z[i];
            if (this.resting[i]) {
                continue;
            }
            this.vy[i] -= 13f * DT;
            // Smaller grains have more surface per mass, so they lose speed sooner and hang in the wind.
            float k = 0.010f / this.size[i];
            float rx = this.vx[i] - wind.x;
            float rz = this.vz[i] - wind.z;
            float speed = (float) Math.sqrt(rx * rx + this.vy[i] * this.vy[i] + rz * rz);
            float f = 1f / (1f + k * speed * DT);
            this.vx[i] = wind.x + rx * f;
            this.vy[i] *= f;
            this.vz[i] = wind.z + rz * f;
            double nx = this.x[i] + this.vx[i] * DT;
            double ny = this.y[i] + this.vy[i] * DT;
            double nz = this.z[i] + this.vz[i] * DT;
            int cell = field.cell(floor(nx), floor(ny), floor(nz));
            if (cell == VoxelField.WATER || cell == VoxelField.LAVA) {
                this.vx[i] *= 0.6f;
                this.vy[i] = Math.max(this.vy[i] * 0.6f, -1.2f);
                this.vz[i] *= 0.6f;
            } else if (cell == VoxelField.SOLID || cell == VoxelField.PARTIAL && inside(field, nx, ny, nz)) {
                if (this.vy[i] < 0f && !field.blocks(floor(nx), floor(this.y[i]), floor(nz))) {
                    if (this.vy[i] > -2.2f) {
                        this.resting[i] = true;
                        ny = cell == VoxelField.SOLID ? Math.floor(ny) + 1.0 + this.size[i] * 0.4 : this.y[i];
                    } else {
                        ny = this.y[i];
                        this.vy[i] *= -this.rng.range(0.12f, 0.32f);
                        this.vx[i] *= 0.55f;
                        this.vz[i] *= 0.55f;
                    }
                } else {
                    nx = this.x[i];
                    nz = this.z[i];
                    this.vx[i] *= -0.25f;
                    this.vz[i] *= -0.25f;
                }
            }
            this.x[i] = nx;
            this.y[i] = ny;
            this.z[i] = nz;
        }
    }

    static boolean inside(LevelVoxelField field, double x, double y, double z) {
        int cx = floor(x);
        int cy = floor(y);
        int cz = floor(z);
        float[] b = field.boxes(cx, cy, cz);
        double fx = x - cx;
        double fy = y - cy;
        double fz = z - cz;
        for (int k = 0; k + 5 < b.length; k += 6) {
            if (fx > b[k] && fy > b[k + 1] && fz > b[k + 2] && fx < b[k + 3] && fy < b[k + 4] && fz < b[k + 5]) {
                return true;
            }
        }
        return false;
    }

    private void remove(int i) {
        int j = --this.count;
        this.x[i] = this.x[j];
        this.y[i] = this.y[j];
        this.z[i] = this.z[j];
        this.ox[i] = this.ox[j];
        this.oy[i] = this.oy[j];
        this.oz[i] = this.oz[j];
        this.vx[i] = this.vx[j];
        this.vy[i] = this.vy[j];
        this.vz[i] = this.vz[j];
        this.size[i] = this.size[j];
        this.age[i] = this.age[j];
        this.life[i] = this.life[j];
        this.u[i] = this.u[j];
        this.v[i] = this.v[j];
        this.uvHalfU[i] = this.uvHalfU[j];
        this.uvHalfV[i] = this.uvHalfV[j];
        this.tint[i] = this.tint[j];
        this.light[i] = this.light[j];
        this.resting[i] = this.resting[j];
    }

    public void clear() {
        this.count = 0;
    }

    static int floor(double v) {
        int i = (int) v;
        return v < i ? i - 1 : i;
    }
}
