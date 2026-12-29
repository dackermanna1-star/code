package dev.upheaval.client.render;

import com.mojang.blaze3d.vertex.MeshData;
import dev.upheaval.client.sim.ChunkMesh;
import dev.upheaval.client.sim.ChunkViews;
import dev.upheaval.client.sim.FragmentPool;
import dev.upheaval.client.sim.GrainSystem;
import dev.upheaval.config.UpheavalConfig;
import dev.upheaval.core.ShapeFamily;
import dev.upheaval.core.shape.FragmentShape;
import dev.upheaval.core.shape.ShapeLibrary;
import net.minecraft.client.Camera;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import org.joml.Quaternionf;

/** Draws all solid debris (fragments, grains, falling chunks) as one batch with the vanilla block pipeline. */
public final class DebrisRenderer {
    private static final ShapeFamily[] FAMILIES = ShapeFamily.values();

    private final BlockQuadWriter out = new BlockQuadWriter();
    private final ViewCone cone = new ViewCone();
    private final Quaternionf rotation = new Quaternionf();
    private int lastQuads;

    // Rotation matrix of whatever is being written.
    private float m00, m01, m02, m10, m11, m12, m20, m21, m22;

    public int lastQuads() {
        return this.lastQuads;
    }

    public void render(Camera camera, float partial, FragmentPool fragments, GrainSystem grains, ChunkViews chunks, float quality) {
        if (fragments.count == 0 && grains.count == 0 && chunks.all().isEmpty()) {
            this.lastQuads = 0;
            return;
        }
        this.cone.update(camera);
        this.out.begin();
        this.lastQuads = 0;
        for (ChunkViews.View v : chunks.all()) {
            this.chunk(v, partial);
        }
        this.fragments(fragments, partial, quality);
        this.grains(grains, camera, partial);
        MeshData mesh = this.out.finish();
        if (mesh != null) {
            RenderTypes.cutoutMovingBlock().draw(mesh);
        }
    }

    private void chunk(ChunkViews.View v, float partial) {
        float px = (float) (v.x(partial) - this.cone.x);
        float py = (float) (v.y(partial) - this.cone.y);
        float pz = (float) (v.z(partial) - this.cone.z);
        ChunkMesh mesh = v.mesh;
        if (!this.cone.sees(px, py, pz, mesh.radius)) {
            return;
        }
        v.rotation(partial, this.rotation);
        this.matrix(this.rotation.x, this.rotation.y, this.rotation.z, this.rotation.w);
        float[] p = mesh.positions;
        float[] n = mesh.normals;
        float[] uv = mesh.uvs;
        for (int q = 0; q < mesh.quads; q++) {
            float ax = n[q * 3];
            float ay = n[q * 3 + 1];
            float az = n[q * 3 + 2];
            float nx = this.m00 * ax + this.m01 * ay + this.m02 * az;
            float ny = this.m10 * ax + this.m11 * ay + this.m12 * az;
            float nz = this.m20 * ax + this.m21 * ay + this.m22 * az;
            int colour = shade(mesh.colours[q], face(nx, ny, nz));
            int normal = BlockQuadWriter.normal(nx, ny, nz);
            for (int k = 0; k < 4; k++) {
                int o = q * 12 + k * 3;
                float x = p[o];
                float y = p[o + 1];
                float z = p[o + 2];
                this.out.vertex(px + this.m00 * x + this.m01 * y + this.m02 * z, py + this.m10 * x + this.m11 * y + this.m12 * z,
                    pz + this.m20 * x + this.m21 * y + this.m22 * z, colour, uv[q * 8 + k * 2], uv[q * 8 + k * 2 + 1], v.light, normal);
            }
        }
        this.lastQuads += mesh.quads;
    }

    private void fragments(FragmentPool f, float partial, float quality) {
        // Full meshes only where the silhouette is actually visible.
        float near = 22f * quality;
        double range = UpheavalConfig.client().simulationRange;
        for (int i = 0; i < f.count; i++) {
            float px = (float) (f.ox[i] + (f.x[i] - f.ox[i]) * partial - this.cone.x);
            float py = (float) (f.oy[i] + (f.y[i] - f.oy[i]) * partial - this.cone.y);
            float pz = (float) (f.oz[i] + (f.z[i] - f.oz[i]) * partial - this.cone.z);
            float radius = f.radius[i];
            float d2 = px * px + py * py + pz * pz;
            // Skip what would cover less than about a pixel.
            if (d2 > range * range || d2 > radius * radius * 1_000_000f || !this.cone.sees(px, py, pz, radius)) {
                continue;
            }
            float scale = f.scale(i, partial);
            // Cheap normalised lerp; the shapes rotate less than half a turn per tick.
            float sign = f.oqx[i] * f.qx[i] + f.oqy[i] * f.qy[i] + f.oqz[i] * f.qz[i] + f.oqw[i] * f.qw[i] < 0f ? -1f : 1f;
            float rest = 1f - partial;
            float qx = f.oqx[i] * rest + f.qx[i] * partial * sign;
            float qy = f.oqy[i] * rest + f.qy[i] * partial * sign;
            float qz = f.oqz[i] * rest + f.qz[i] * partial * sign;
            float qw = f.oqw[i] * rest + f.qw[i] * partial * sign;
            float inv = 1f / (float) Math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw);
            this.matrix(qx * inv, qy * inv, qz * inv, qw * inv);
            int detail = d2 < near * near && radius > 0.05f ? ShapeLibrary.FULL : ShapeLibrary.COARSE;
            this.fragment(f, i, ShapeLibrary.get(FAMILIES[f.family[i]], f.variant[i], detail), px, py, pz, scale);
        }
    }

    private void fragment(FragmentPool f, int i, FragmentShape s, float px, float py, float pz, float scale) {
        float hx = f.hx[i] * scale;
        float hy = f.hy[i] * scale;
        float hz = f.hz[i] * scale;
        // Normals of a stretched shape bend the opposite way.
        float ix = 1f / f.hx[i];
        float iy = 1f / f.hy[i];
        float iz = 1f / f.hz[i];
        float su = f.su[i];
        float sv = f.sv[i];
        float[] p = s.positions;
        float[] n = s.normals;
        float[] uv = s.uvs;
        for (int q = 0; q < s.quads; q++) {
            float ax = n[q * 3] * ix;
            float ay = n[q * 3 + 1] * iy;
            float az = n[q * 3 + 2] * iz;
            float l = 1f / (float) Math.sqrt(ax * ax + ay * ay + az * az);
            ax *= l;
            ay *= l;
            az *= l;
            float nx = this.m00 * ax + this.m01 * ay + this.m02 * az;
            float ny = this.m10 * ax + this.m11 * ay + this.m12 * az;
            float nz = this.m20 * ax + this.m21 * ay + this.m22 * az;
            boolean top = s.top[q];
            float cu = top ? f.topU[i] : f.cu[i];
            float cv = top ? f.topV[i] : f.cv[i];
            int colour = shade(top ? f.topTint[i] : f.tint[i], face(nx, ny, nz));
            int normal = BlockQuadWriter.normal(nx, ny, nz);
            for (int k = 0; k < 4; k++) {
                int o = q * 12 + k * 3;
                float x = p[o] * hx;
                float y = p[o + 1] * hy;
                float z = p[o + 2] * hz;
                this.out.vertex(px + this.m00 * x + this.m01 * y + this.m02 * z, py + this.m10 * x + this.m11 * y + this.m12 * z,
                    pz + this.m20 * x + this.m21 * y + this.m22 * z, colour, cu + uv[q * 8 + k * 2] * su, cv + uv[q * 8 + k * 2 + 1] * sv, f.light[i], normal);
            }
        }
        this.lastQuads += s.quads;
    }

    private void grains(GrainSystem g, Camera camera, float partial) {
        var left = camera.leftVector();
        var up = camera.upVector();
        int normal = BlockQuadWriter.normal(0f, 1f, 0f);
        for (int i = 0; i < g.count; i++) {
            float px = (float) (g.ox[i] + (g.x[i] - g.ox[i]) * partial - this.cone.x);
            float py = (float) (g.oy[i] + (g.y[i] - g.oy[i]) * partial - this.cone.y);
            float pz = (float) (g.oz[i] + (g.z[i] - g.oz[i]) * partial - this.cone.z);
            float s = g.size[i] * Math.min((g.life[i] - g.age[i]) * 2.5f, 1f);
            float d2 = px * px + py * py + pz * pz;
            if (s <= 0f || d2 > s * s * 1_400_000f || !this.cone.sees(px, py, pz, s)) {
                continue;
            }
            float lx = left.x() * s;
            float ly = left.y() * s;
            float lz = left.z() * s;
            float ux = up.x() * s;
            float uy = up.y() * s;
            float uz = up.z() * s;
            // Vary brightness per grain the way differently turned facets would.
            int colour = shade(g.tint[i], 0.62f + 0.38f * ((i * 40503 & 255) / 255f));
            float u0 = g.u[i] - g.uvHalfU[i];
            float u1 = g.u[i] + g.uvHalfU[i];
            float v0 = g.v[i] - g.uvHalfV[i];
            float v1 = g.v[i] + g.uvHalfV[i];
            int light = g.light[i];
            this.out.vertex(px + lx + ux, py + ly + uy, pz + lz + uz, colour, u0, v0, light, normal);
            this.out.vertex(px + lx - ux, py + ly - uy, pz + lz - uz, colour, u0, v1, light, normal);
            this.out.vertex(px - lx - ux, py - ly - uy, pz - lz - uz, colour, u1, v1, light, normal);
            this.out.vertex(px - lx + ux, py - ly + uy, pz - lz + uz, colour, u1, v0, light, normal);
            this.lastQuads++;
        }
    }

    private void matrix(float x, float y, float z, float w) {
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

    /** Continuous version of the fixed per-side brightness blocks are drawn with. */
    private static float face(float nx, float ny, float nz) {
        return nx * nx * 0.6f + nz * nz * 0.8f + ny * ny * (ny > 0f ? 1f : 0.5f);
    }

    private static int shade(int argb, float s) {
        int r = (int) ((argb >> 16 & 255) * s);
        int g = (int) ((argb >> 8 & 255) * s);
        int b = (int) ((argb & 255) * s);
        return 0xFF000000 | b << 16 | g << 8 | r;
    }

    public void close() {
        this.out.close();
    }
}
