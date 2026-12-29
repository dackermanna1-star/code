package dev.upheaval.client.render;

import com.mojang.blaze3d.buffers.GpuBuffer;
import com.mojang.blaze3d.buffers.GpuBufferSlice;
import com.mojang.blaze3d.pipeline.BlendFunction;
import com.mojang.blaze3d.pipeline.RenderPipeline;
import com.mojang.blaze3d.pipeline.RenderTarget;
import com.mojang.blaze3d.systems.RenderPass;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.textures.FilterMode;
import com.mojang.blaze3d.textures.GpuTexture;
import com.mojang.blaze3d.textures.GpuTextureView;
import com.mojang.blaze3d.textures.TextureFormat;
import com.mojang.blaze3d.vertex.ByteBufferBuilder;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.VertexFormat;
import dev.upheaval.Upheaval;
import dev.upheaval.client.sim.ChunkViews;
import dev.upheaval.client.sim.DustSystem;
import dev.upheaval.client.sim.FragmentPool;
import dev.upheaval.config.UpheavalConfig;
import dev.upheaval.core.physics.VoxelField;
import dev.upheaval.world.LevelVoxelField;
import java.util.Arrays;
import java.util.OptionalDouble;
import java.util.OptionalInt;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.client.renderer.texture.AbstractTexture;
import net.minecraft.resources.Identifier;
import org.joml.Vector3f;
import org.joml.Vector4f;
import org.jspecify.annotations.Nullable;
import org.lwjgl.system.MemoryUtil;

/**
 * Draws dust, smoke, flame and contact shadows as depth-sorted billboards in a single draw call. The custom shader lights
 * each puff per pixel, erodes it as it disperses and fades it where it meets solid geometry. If a shader pack replaces
 * the game's pipelines, a plain particle pipeline is used instead.
 */
public final class DustRenderer {
    private static final Identifier LIT_TEXTURE = Upheaval.id("textures/effect/dust.png");
    private static final Identifier FLAT_TEXTURE = Upheaval.id("textures/effect/dust_flat.png");
    private static final int LIT_STRIDE = 36;
    private static final int FLAT_STRIDE = 28;
    private static final int TILES = 4;

    private static final RenderPipeline SOFT = RenderPipelines.register(lit("soft").withShaderDefine("SOFT").withSampler("DepthSampler").build());
    private static final RenderPipeline HARD = RenderPipelines.register(lit("hard").build());
    private static final RenderPipeline PLAIN = RenderPipelines.register(RenderPipeline.builder(RenderPipelines.PARTICLE_SNIPPET)
        .withLocation(Upheaval.id("pipeline/dust_plain")).withBlend(BlendFunction.TRANSLUCENT).withDepthWrite(false).withCull(false).build());

    private final ByteBufferBuilder buffer = new ByteBufferBuilder(1 << 18);
    private final ViewCone cone = new ViewCone();
    private long[] order = new long[256];
    private @Nullable GpuTexture depth;
    private @Nullable GpuTextureView depthView;
    private int lastPuffs;

    private static RenderPipeline.Builder lit(String name) {
        return RenderPipeline.builder(RenderPipelines.MATRICES_FOG_SNIPPET)
            .withLocation(Upheaval.id("pipeline/dust_" + name))
            .withVertexShader(Upheaval.id("core/dust"))
            .withFragmentShader(Upheaval.id("core/dust"))
            .withSampler("Sampler0")
            .withSampler("Sampler2")
            .withBlend(BlendFunction.TRANSLUCENT)
            .withDepthWrite(false)
            .withCull(false)
            .withVertexFormat(DefaultVertexFormat.NEW_ENTITY, VertexFormat.Mode.QUADS);
    }

    /** Makes sure the pipelines exist before the game compiles its shaders. */
    public static void init() {
        if (DefaultVertexFormat.NEW_ENTITY.getVertexSize() != LIT_STRIDE || DefaultVertexFormat.PARTICLE.getVertexSize() != FLAT_STRIDE) {
            throw new IllegalStateException("Vertex layouts changed");
        }
    }

    public int lastPuffs() {
        return this.lastPuffs;
    }

    public void render(Camera camera, float partial, DustSystem dust, FragmentPool fragments, ChunkViews chunks, LevelVoxelField world, Vector3f sun) {
        this.lastPuffs = 0;
        UpheavalConfig.Client cfg = UpheavalConfig.client();
        this.cone.update(camera);
        boolean plain = switch (cfg.dustRenderer) {
            case CUSTOM_SHADER -> false;
            case VANILLA_SHADER -> true;
            case AUTO -> ShaderPacks.active();
        };
        int stride = plain ? FLAT_STRIDE : LIT_STRIDE;
        int quads = cfg.contactShadows ? this.shadows(partial, fragments, chunks, world, plain) : 0;
        int n = this.sort(partial, dust);
        if (n > 0) {
            Vector3f left = new Vector3f(camera.leftVector());
            Vector3f up = new Vector3f(camera.upVector());
            Vector3f back = new Vector3f(camera.forwardVector()).negate();
            // Sun in camera space: right, up, towards the viewer.
            float sr = -sun.dot(left);
            float su = sun.dot(up);
            float sb = sun.dot(back);
            for (int k = n - 1; k >= 0; k--) {
                quads += this.puff(dust, (int) this.order[k], partial, left, up, sr, su, sb, plain);
            }
        }
        this.lastPuffs = quads;
        ByteBufferBuilder.Result data = quads == 0 ? null : this.buffer.build();
        if (data == null) {
            return;
        }
        try (data) {
            this.draw(data, quads, plain, cfg.softParticles);
        }
    }

    /** Fills {@link #order} with visible puffs, nearest first. */
    private int sort(float partial, DustSystem d) {
        if (this.order.length < d.count) {
            this.order = new long[d.capacity];
        }
        int n = 0;
        for (int i = 0; i < d.count; i++) {
            float x = (float) (d.ox[i] + (d.x[i] - d.ox[i]) * partial - this.cone.x);
            float y = (float) (d.oy[i] + (d.y[i] - d.oy[i]) * partial - this.cone.y);
            float z = (float) (d.oz[i] + (d.z[i] - d.oz[i]) * partial - this.cone.z);
            if (this.cone.sees(x, y, z, d.size[i] * 1.5f)) {
                this.order[n++] = (long) Float.floatToRawIntBits(x * x + y * y + z * z) << 32 | i;
            }
        }
        Arrays.sort(this.order, 0, n);
        return n;
    }

    private int puff(DustSystem d, int i, float partial, Vector3f left, Vector3f up, float sr, float su, float sb, boolean plain) {
        float presence = d.fade(i, partial);
        float x = (float) (d.ox[i] + (d.x[i] - d.ox[i]) * partial - this.cone.x);
        float y = (float) (d.oy[i] + (d.y[i] - d.oy[i]) * partial - this.cone.y);
        float z = (float) (d.oz[i] + (d.z[i] - d.oz[i]) * partial - this.cone.z);
        float s = d.oldSize[i] + (d.size[i] - d.oldSize[i]) * partial;
        // Inside a cloud, fog does the work; filling the screen with overdraw would only cost GPU time.
        float distance = (float) Math.sqrt(x * x + y * y + z * z);
        float alpha = d.opacity[i] * presence * Math.min(distance / (s * 0.9f + 0.4f), 1f);
        if (alpha < 0.008f) {
            return 0;
        }
        float age = d.age[i] / d.life[i];
        float heat = d.heat[i];
        float shade = d.oldShade[i] + (d.shade[i] - d.oldShade[i]) * partial;
        float a = d.angle[i] + d.spin[i] * partial * 0.05f;
        float c = (float) Math.cos(a) * s * 1.35f;
        float n = (float) Math.sin(a) * s * 1.35f;
        // Billboard axes after rotation about the view direction.
        float ax = -left.x * c + up.x * n;
        float ay = -left.y * c + up.y * n;
        float az = -left.z * c + up.z * n;
        float bx = left.x * n + up.x * c;
        float by = left.y * n + up.y * c;
        float bz = left.z * n + up.z * c;
        float inv = 1f / (s * 1.35f);
        // The same rotation applied to the sun, so the shader can stay in texture space.
        float lx = (sr * c + su * n) * inv;
        float ly = (su * c - sr * n) * inv;
        int normal = BlockQuadWriter.normal(lx, ly, sb);
        int colour = colour(d.red[i] * shade, d.green[i] * shade, d.blue[i] * shade, alpha);
        int light = heat > 0.05f ? 0xF000F0 : d.light[i];
        int soft = Math.min(Math.round(Math.min(s * 0.7f, 2.4f) * 16f), 127);
        int erosion = Math.min((int) (Math.min(age * 0.95f, 0.98f) * 255f), 255) | soft << 8;
        this.quad(d.tile[i], x, y, z, ax, ay, az, bx, by, bz, colour, erosion, (int) (heat * 1000f), light, normal, plain, heat);
        return 1;
    }

    private void quad(int tile, float x, float y, float z, float ax, float ay, float az, float bx, float by, float bz, int colour, int uv1, int heat, int light,
                      int normal, boolean plain, float glow) {
        // Half a texel of inset keeps bilinear filtering inside the tile.
        float inset = 0.5f / 512f;
        float u0 = (tile % TILES) / (float) TILES + inset;
        float v0 = (tile / TILES) / (float) TILES + inset;
        float u1 = u0 + 1f / TILES - 2 * inset;
        float v1 = v0 + 1f / TILES - 2 * inset;
        if (plain) {
            if (glow > 0.05f) {
                colour = colour & 0xFF000000 | colour(1f, 0.35f + 0.5f * glow, 0.1f + 0.4f * glow, 0f) & 0xFFFFFF;
            }
            long p = this.buffer.reserve(4 * FLAT_STRIDE);
            flat(p, x - ax + bx, y - ay + by, z - az + bz, u0, v0, colour, light);
            flat(p + FLAT_STRIDE, x - ax - bx, y - ay - by, z - az - bz, u0, v1, colour, light);
            flat(p + 2 * FLAT_STRIDE, x + ax - bx, y + ay - by, z + az - bz, u1, v1, colour, light);
            flat(p + 3 * FLAT_STRIDE, x + ax + bx, y + ay + by, z + az + bz, u1, v0, colour, light);
            return;
        }
        long p = this.buffer.reserve(4 * LIT_STRIDE);
        lit(p, x - ax + bx, y - ay + by, z - az + bz, u0, v0, colour, uv1, heat, light, normal);
        lit(p + LIT_STRIDE, x - ax - bx, y - ay - by, z - az - bz, u0, v1, colour, uv1, heat, light, normal);
        lit(p + 2 * LIT_STRIDE, x + ax - bx, y + ay - by, z + az - bz, u1, v1, colour, uv1, heat, light, normal);
        lit(p + 3 * LIT_STRIDE, x + ax + bx, y + ay + by, z + az + bz, u1, v0, colour, uv1, heat, light, normal);
    }

    private static void lit(long p, float x, float y, float z, float u, float v, int colour, int uv1, int heat, int light, int normal) {
        MemoryUtil.memPutFloat(p, x);
        MemoryUtil.memPutFloat(p + 4, y);
        MemoryUtil.memPutFloat(p + 8, z);
        MemoryUtil.memPutInt(p + 12, colour);
        MemoryUtil.memPutFloat(p + 16, u);
        MemoryUtil.memPutFloat(p + 20, v);
        MemoryUtil.memPutInt(p + 24, uv1 & 0xFFFF | heat << 16);
        MemoryUtil.memPutInt(p + 28, light);
        MemoryUtil.memPutInt(p + 32, normal);
    }

    private static void flat(long p, float x, float y, float z, float u, float v, int colour, int light) {
        MemoryUtil.memPutFloat(p, x);
        MemoryUtil.memPutFloat(p + 4, y);
        MemoryUtil.memPutFloat(p + 8, z);
        MemoryUtil.memPutFloat(p + 12, u);
        MemoryUtil.memPutFloat(p + 16, v);
        MemoryUtil.memPutInt(p + 20, colour);
        MemoryUtil.memPutInt(p + 24, light);
    }

    /** Soft dark discs under larger debris. They tie it to the ground and show how high up something still is. */
    private int shadows(float partial, FragmentPool f, ChunkViews chunks, LevelVoxelField world, boolean plain) {
        int n = 0;
        for (ChunkViews.View v : chunks.all()) {
            n += this.shadow(v.x(partial), v.y(partial), v.z(partial), Math.min(v.mesh.radius, 3f) * 0.95f, 0.5f, world, plain);
        }
        for (int i = 0; i < f.count && n < 160; i++) {
            float r = f.radius[i];
            if (r > 0.13f) {
                double dx = f.x[i] - this.cone.x;
                double dz = f.z[i] - this.cone.z;
                if (dx * dx + dz * dz < 26 * 26) {
                    n += this.shadow(f.ox[i] + (f.x[i] - f.ox[i]) * partial, f.oy[i] + (f.y[i] - f.oy[i]) * partial, f.oz[i] + (f.z[i] - f.oz[i]) * partial,
                        r * 1.15f * f.scale(i, partial), 0.42f, world, plain);
                }
            }
        }
        return n;
    }

    private int shadow(double x, double y, double z, float radius, float strength, LevelVoxelField world, boolean plain) {
        if (radius < 0.02f || !this.cone.sees((float) (x - this.cone.x), (float) (y - this.cone.y), (float) (z - this.cone.z), radius + 3f)) {
            return 0;
        }
        int cx = (int) Math.floor(x);
        int cz = (int) Math.floor(z);
        int cy = (int) Math.floor(y);
        for (int k = 0; k < 5; k++) {
            if (world.cell(cx, cy - k, cz) == VoxelField.SOLID) {
                double ground = cy - k + 1;
                float height = (float) Math.max(y - ground, 0);
                float alpha = strength * (1f - height / 4.5f);
                if (alpha <= 0.02f) {
                    return 0;
                }
                float r = radius * (1f + height * 0.22f);
                this.quad(DustSystem.DISC, (float) (x - this.cone.x), (float) (ground + 0.012 - this.cone.y), (float) (z - this.cone.z), r, 0, 0, 0, 0, r,
                    colour(0f, 0f, 0f, alpha), 0, 0, 0xF000F0, BlockQuadWriter.normal(0f, 0f, 1f), plain, 0f);
                return 1;
            }
        }
        return 0;
    }

    private static int colour(float r, float g, float b, float a) {
        return clamp(a) << 24 | clamp(b) << 16 | clamp(g) << 8 | clamp(r);
    }

    private static int clamp(float v) {
        return v <= 0f ? 0 : v >= 1f ? 255 : (int) (v * 255f + 0.5f);
    }

    private void draw(ByteBufferBuilder.Result data, int quads, boolean plain, boolean softRequested) {
        Minecraft mc = Minecraft.getInstance();
        RenderTarget target = mc.getMainRenderTarget();
        if (target.getColorTextureView() == null || target.getDepthTexture() == null) {
            return;
        }
        boolean soft = !plain && softRequested;
        if (soft) {
            this.copyDepth(target);
        }
        RenderPipeline pipeline = plain ? PLAIN : soft ? SOFT : HARD;
        GpuBuffer vertices = pipeline.getVertexFormat().uploadImmediateVertexBuffer(data.byteBuffer());
        RenderSystem.AutoStorageIndexBuffer sequence = RenderSystem.getSequentialBuffer(VertexFormat.Mode.QUADS);
        int count = quads * 6;
        GpuBuffer indices = sequence.getBuffer(count);
        GpuBufferSlice transforms = RenderSystem.getDynamicUniforms()
            .writeTransform(RenderSystem.getModelViewMatrix(), new Vector4f(1f, 1f, 1f, 1f), new Vector3f(), new org.joml.Matrix4f());
        AbstractTexture texture = mc.getTextureManager().getTexture(plain ? FLAT_TEXTURE : LIT_TEXTURE);
        try (RenderPass pass = RenderSystem.getDevice().createCommandEncoder().createRenderPass(() -> "Upheaval dust", target.getColorTextureView(),
            OptionalInt.empty(), target.getDepthTextureView(), OptionalDouble.empty())) {
            pass.setPipeline(pipeline);
            RenderSystem.bindDefaultUniforms(pass);
            pass.setUniform("DynamicTransforms", transforms);
            pass.setVertexBuffer(0, vertices);
            pass.setIndexBuffer(indices, sequence.type());
            pass.bindTexture("Sampler0", texture.getTextureView(), texture.getSampler());
            pass.bindTexture("Sampler2", mc.gameRenderer.lightTexture().getTextureView(), RenderSystem.getSamplerCache().getClampToEdge(FilterMode.LINEAR));
            if (soft) {
                pass.bindTexture("DepthSampler", this.depthView, RenderSystem.getSamplerCache().getClampToEdge(FilterMode.NEAREST));
            }
            pass.drawIndexed(0, 0, count, 1);
        }
    }

    /** The depth buffer cannot be read while it is attached, so soft particles compare against a copy. */
    private void copyDepth(RenderTarget target) {
        int w = target.width;
        int h = target.height;
        if (this.depth == null || this.depth.getWidth(0) != w || this.depth.getHeight(0) != h) {
            this.closeDepth();
            int usage = GpuTexture.USAGE_COPY_DST | GpuTexture.USAGE_TEXTURE_BINDING;
            this.depth = RenderSystem.getDevice().createTexture(() -> "Upheaval scene depth", usage, TextureFormat.DEPTH32, w, h, 1, 1);
            this.depthView = RenderSystem.getDevice().createTextureView(this.depth);
        }
        RenderSystem.getDevice().createCommandEncoder().copyTextureToTexture(target.getDepthTexture(), this.depth, 0, 0, 0, 0, 0, w, h);
    }

    private void closeDepth() {
        if (this.depthView != null) {
            this.depthView.close();
            this.depthView = null;
        }
        if (this.depth != null) {
            this.depth.close();
            this.depth = null;
        }
    }

    public void close() {
        this.closeDepth();
        this.buffer.close();
    }

    /** Asks Iris whether a shader pack is in use, without depending on it. */
    private static final class ShaderPacks {
        private static final java.util.function.BooleanSupplier QUERY = lookup();

        static boolean active() {
            return QUERY.getAsBoolean();
        }

        private static java.util.function.BooleanSupplier lookup() {
            if (!FabricLoader.getInstance().isModLoaded("iris")) {
                return () -> false;
            }
            try {
                Class<?> api = Class.forName("net.irisshaders.iris.api.v0.IrisApi");
                Object instance = api.getMethod("getInstance").invoke(null);
                var method = api.getMethod("isShaderPackInUse");
                return () -> {
                    try {
                        return (Boolean) method.invoke(instance);
                    } catch (ReflectiveOperationException e) {
                        return true;
                    }
                };
            } catch (ReflectiveOperationException e) {
                Upheaval.LOGGER.warn("Iris is present but its API could not be reached; using the plain dust renderer", e);
                return () -> true;
            }
        }
    }
}
