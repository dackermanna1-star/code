package dev.upheaval.client.sim;

import dev.upheaval.config.UpheavalConfig;
import dev.upheaval.core.FastRandom;
import dev.upheaval.core.physics.VoxelField;
import dev.upheaval.world.LevelVoxelField;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.core.BlockPos;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;

/**
 * Airborne dust, smoke and flame as volumes that drag through the air, spread along surfaces, rise while hot, drift
 * with the wind, get washed out by rain, and settle.
 */
public final class DustSystem {
    private static final float DT = 0.05f;
    public static final int WISP = 10;
    public static final int DISC = 14;

    public final int capacity;
    public int count;
    public final double[] x, y, z, ox, oy, oz;
    public final float[] vx, vy, vz;
    public final float[] size, oldSize, growth;
    public final float[] spin, angle;
    public final float[] opacity, age, life, heat, cooling, weight;
    public final float[] red, green, blue;
    public final float[] shade, oldShade;
    public final int[] light;
    public final byte[] tile;

    public final DustField field = new DustField();
    /** Dust thickness and colour at the camera, for fog. */
    public float cameraDensity;
    public final float[] cameraColour = {0.6f, 0.55f, 0.5f};

    private final FastRandom rng;
    private final BlockPos.MutableBlockPos cursor = new BlockPos.MutableBlockPos();
    private int ticks;

    public DustSystem(int capacity, FastRandom rng) {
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
        this.oldSize = new float[capacity];
        this.growth = new float[capacity];
        this.spin = new float[capacity];
        this.angle = new float[capacity];
        this.opacity = new float[capacity];
        this.age = new float[capacity];
        this.life = new float[capacity];
        this.heat = new float[capacity];
        this.cooling = new float[capacity];
        this.weight = new float[capacity];
        this.red = new float[capacity];
        this.green = new float[capacity];
        this.blue = new float[capacity];
        this.shade = new float[capacity];
        this.oldShade = new float[capacity];
        this.light = new int[capacity];
        this.tile = new byte[capacity];
    }

    /**
     * @param size initial radius in blocks
     * @param growth how much the radius grows over the puff's life
     * @param weight settling speed in m/s once the initial push is spent; negative for buoyant smoke
     * @return index, or -1 if there was no room
     */
    public int spawn(double px, double py, double pz, float vx, float vy, float vz, float size, float growth, float opacity, float life, float weight,
                     float r, float g, float b, int light) {
        if (this.capacity == 0) {
            return -1;
        }
        int i;
        if (this.count < this.capacity) {
            i = this.count++;
        } else {
            i = this.faintest();
            if (i < 0) {
                return -1;
            }
        }
        this.x[i] = this.ox[i] = px;
        this.y[i] = this.oy[i] = py;
        this.z[i] = this.oz[i] = pz;
        this.vx[i] = vx;
        this.vy[i] = vy;
        this.vz[i] = vz;
        this.size[i] = this.oldSize[i] = size;
        this.growth[i] = growth;
        this.angle[i] = this.rng.next() * 6.2832f;
        this.spin[i] = this.rng.signed() * 0.35f;
        this.opacity[i] = opacity;
        this.age[i] = 0f;
        this.life[i] = life * UpheavalConfig.client().dustLifetime;
        this.heat[i] = 0f;
        this.cooling[i] = 1f;
        this.weight[i] = weight;
        // Slight colour variation keeps a cloud from looking like one flat sheet.
        float vary = 1f + this.rng.signed() * 0.07f;
        this.red[i] = Mth.clamp(r * vary, 0f, 1f);
        this.green[i] = Mth.clamp(g * vary, 0f, 1f);
        this.blue[i] = Mth.clamp(b * vary, 0f, 1f);
        this.shade[i] = this.oldShade[i] = 1f;
        this.light[i] = light;
        this.tile[i] = (byte) this.rng.nextInt(WISP);
        return i;
    }

    private int faintest() {
        int best = -1;
        float worth = 0.42f;
        for (int k = 0; k < 12; k++) {
            int i = this.rng.nextInt(this.count);
            float w = this.fade(i, 0f) * this.opacity[i];
            if (w < worth) {
                worth = w;
                best = i;
            }
        }
        return best;
    }

    /** Overall presence of a puff over its life: quick to appear, slow to thin out. */
    public float fade(int i, float partial) {
        float t = (this.age[i] + partial * DT) / this.life[i];
        if (t >= 1f) {
            return 0f;
        }
        float in = Math.min((this.age[i] + partial * DT) * 7f, 1f);
        float out = 1f - t;
        return in * out * (0.4f + 0.6f * out);
    }

    public void tick(ClientLevel level, LevelVoxelField world, Wind wind, Vec3 camera, float sunX, float sunY, float sunZ) {
        this.ticks++;
        this.field.begin();
        float rain = level.getRainLevel(1f);
        float density = 0f;
        float dr = 0f;
        float dg = 0f;
        float db = 0f;
        for (int i = this.count - 1; i >= 0; i--) {
            boolean outside = (this.light[i] >> 20 & 15) >= 13;
            // Rain scrubs dust out of the air within seconds, but only where it can fall.
            this.age[i] += DT * (outside && this.heat[i] <= 0f ? 1f + 2.2f * rain : 1f);
            if (this.age[i] >= this.life[i]) {
                this.remove(i);
                continue;
            }
            this.move(i, world, wind, outside);
            if ((this.ticks + i & 7) == 0) {
                this.light[i] = LevelRenderer.getLightColor(level, this.cursor.set(this.x[i], this.y[i], this.z[i]));
            }
            float presence = this.fade(i, 0f) * this.opacity[i];
            float s = this.size[i];
            if (this.heat[i] < 0.2f) {
                this.field.add(this.x[i], this.y[i], this.z[i], presence * Math.min(s * s * 0.35f, 2.5f));
            }
            float cx = (float) (this.x[i] - camera.x);
            float cy = (float) (this.y[i] - camera.y);
            float cz = (float) (this.z[i] - camera.z);
            float d = (float) Math.sqrt(cx * cx + cy * cy + cz * cz) / (s * 1.25f);
            if (d < 1f && this.heat[i] < 0.3f) {
                float w = presence * (1f - d) * (1f - d);
                density += w;
                dr += w * this.red[i];
                dg += w * this.green[i];
                db += w * this.blue[i];
            }
        }
        if (density > 1e-3f) {
            this.cameraColour[0] += (dr / density - this.cameraColour[0]) * 0.15f;
            this.cameraColour[1] += (dg / density - this.cameraColour[1]) * 0.15f;
            this.cameraColour[2] += (db / density - this.cameraColour[2]) * 0.15f;
        }
        this.cameraDensity += (Math.min(density * 0.55f, 1f) - this.cameraDensity) * 0.14f;
        if (UpheavalConfig.client().dustShading) {
            this.shadeClouds(sunX, sunY, sunZ);
        }
    }

    private void move(int i, LevelVoxelField world, Wind wind, boolean outside) {
        this.ox[i] = this.x[i];
        this.oy[i] = this.y[i];
        this.oz[i] = this.z[i];
        this.oldSize[i] = this.size[i];
        float t = this.age[i] / this.life[i];
        // Radius follows 1-(1-t)^3: an initial puff-out, then slow diffusion.
        this.size[i] += this.growth[i] * 3f * (1f - t) * (1f - t) * DT / this.life[i];
        this.angle[i] += this.spin[i] * DT;
        this.spin[i] *= 0.985f;

        float drag = 1f - Math.min(DT * (2.6f / (0.55f + this.size[i] * 0.45f)), 0.6f);
        float wx = outside ? wind.x : 0f;
        float wz = outside ? wind.z : 0f;
        int n = wind.sample(this.x[i], this.y[i], this.z[i], 0.45f);
        float churn = 0.75f + 0.5f * Math.abs(this.vy[i]);
        float tx = wx + Wind.turbulence(n) * churn;
        float ty = -this.weight[i] + Wind.turbulence(n + 1) * churn * 0.6f;
        float tz = wz + Wind.turbulence(n + 2) * churn;
        if (this.heat[i] > 0f) {
            this.heat[i] = Math.max(this.heat[i] - this.cooling[i] * DT, 0f);
            ty += this.heat[i] * 5.5f;
        }
        this.vx[i] = tx + (this.vx[i] - tx) * drag;
        this.vy[i] = ty + (this.vy[i] - ty) * drag;
        this.vz[i] = tz + (this.vz[i] - tz) * drag;

        double nx = this.x[i] + this.vx[i] * DT;
        double ny = this.y[i] + this.vy[i] * DT;
        double nz = this.z[i] + this.vz[i] * DT;
        int fx = GrainSystem.floor(this.x[i]);
        int fy = GrainSystem.floor(this.y[i]);
        int fz = GrainSystem.floor(this.z[i]);
        // Resolve per axis: dust that meets the ground or a wall keeps its energy and spreads along it.
        if (blocked(world, nx, this.y[i], this.z[i], fx, fy, fz)) {
            this.vz[i] += Math.signum(this.vz[i]) * Math.abs(this.vx[i]) * 0.35f;
            this.vy[i] += Math.abs(this.vx[i]) * 0.25f;
            this.vx[i] *= -0.1f;
            nx = this.x[i];
        }
        if (blocked(world, nx, ny, this.z[i], fx, fy, fz)) {
            float spread = Math.abs(this.vy[i]) * 0.45f;
            float a = this.angle[i];
            this.vx[i] += Mth.cos(a) * spread;
            this.vz[i] += Mth.sin(a) * spread;
            this.vy[i] = 0f;
            ny = this.y[i];
        }
        if (blocked(world, nx, ny, nz, fx, fy, fz)) {
            this.vx[i] += Math.signum(this.vx[i]) * Math.abs(this.vz[i]) * 0.35f;
            this.vy[i] += Math.abs(this.vz[i]) * 0.25f;
            this.vz[i] *= -0.1f;
            nz = this.z[i];
        }
        this.x[i] = nx;
        this.y[i] = ny;
        this.z[i] = nz;
    }

    private static boolean blocked(LevelVoxelField world, double x, double y, double z, int fx, int fy, int fz) {
        int cx = GrainSystem.floor(x);
        int cy = GrainSystem.floor(y);
        int cz = GrainSystem.floor(z);
        // Staying within a cell never blocks, so dust born inside a block that has yet to vanish can still leave it.
        return (cx != fx || cy != fy || cz != fz) && world.cell(cx, cy, cz) == VoxelField.SOLID;
    }

    private void shadeClouds(float sx, float sy, float sz) {
        for (int i = 0; i < this.count; i++) {
            this.oldShade[i] = this.shade[i];
            if ((this.ticks + i & 1) != 0) {
                continue;
            }
            float sun = this.field.towards(this.x[i], this.y[i], this.z[i], sx, sy, sz);
            float sky = this.field.towards(this.x[i], this.y[i], this.z[i], 0f, 1f, 0f);
            float target = 0.42f + 0.58f * (0.62f * (float) Math.exp(-sun * 0.55f) + 0.38f * (float) Math.exp(-sky * 0.35f));
            this.shade[i] += (target - this.shade[i]) * 0.3f;
        }
    }

    /** Pushes existing dust away from a blast. */
    public void push(double cx, double cy, double cz, float range, float speed) {
        for (int i = 0; i < this.count; i++) {
            float dx = (float) (this.x[i] - cx);
            float dy = (float) (this.y[i] - cy);
            float dz = (float) (this.z[i] - cz);
            float d = (float) Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.5f;
            if (d < range) {
                float k = speed * (1f - d / range) / d;
                this.vx[i] += dx * k;
                this.vy[i] += dy * k;
                this.vz[i] += dz * k;
            }
        }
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
        this.oldSize[i] = this.oldSize[j];
        this.growth[i] = this.growth[j];
        this.spin[i] = this.spin[j];
        this.angle[i] = this.angle[j];
        this.opacity[i] = this.opacity[j];
        this.age[i] = this.age[j];
        this.life[i] = this.life[j];
        this.heat[i] = this.heat[j];
        this.cooling[i] = this.cooling[j];
        this.weight[i] = this.weight[j];
        this.red[i] = this.red[j];
        this.green[i] = this.green[j];
        this.blue[i] = this.blue[j];
        this.shade[i] = this.shade[j];
        this.oldShade[i] = this.oldShade[j];
        this.light[i] = this.light[j];
        this.tile[i] = this.tile[j];
    }

    public void clear() {
        this.count = 0;
        this.cameraDensity = 0f;
    }
}
