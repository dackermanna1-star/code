package dev.fullstop.client.vfx;

import com.mojang.blaze3d.buffers.GpuBuffer;
import com.mojang.blaze3d.buffers.GpuBufferSlice;
import com.mojang.blaze3d.buffers.Std140Builder;
import com.mojang.blaze3d.pipeline.BlendFunction;
import com.mojang.blaze3d.pipeline.RenderPipeline;
import com.mojang.blaze3d.pipeline.RenderTarget;
import com.mojang.blaze3d.shaders.UniformType;
import com.mojang.blaze3d.systems.RenderPass;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.BufferBuilder;
import com.mojang.blaze3d.vertex.ByteBufferBuilder;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.MeshData;
import com.mojang.blaze3d.vertex.VertexFormat;
import com.mojang.blaze3d.textures.FilterMode;
import com.mojang.blaze3d.textures.GpuTextureView;
import dev.fullstop.Config;
import dev.fullstop.FullStop;
import java.util.ArrayList;
import java.util.List;
import java.util.OptionalDouble;
import java.util.OptionalInt;
import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.MappableRingBuffer;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.client.renderer.texture.AbstractTexture;
import net.minecraft.resources.Identifier;
import net.minecraft.util.RandomSource;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix4f;
import org.joml.Vector3f;
import org.joml.Vector4f;

/** Owns every live effect: advances them each frame, sorts them, and draws them in one batch per texture. */
public final class Vfx {
	/** Atlas cells, see tools/gen_textures.py. */
	public static final int GLOW = 0, STAR = 1, STREAK = 2, THIN_RING = 3, SMOKE = 4, SHOCK_RING = 8, SPLAT = 9, WIND = 11, GRIT = 12, DOT = 13, VEINS = 14, SOLID = 15, WHOLE = 16;

	public static final int TEAL = 0x3DF5E0, VIOLET = 0x8A5CFF, IVORY = 0xF4F0E4, INK = 0x0E1228, WHITE = 0xFFFFFF;

	private static final Identifier ATLAS = FullStop.id("textures/vfx/atlas.png");

	public static final RenderPipeline PIPELINE = RenderPipelines.register(RenderPipeline.builder(RenderPipelines.MATRICES_PROJECTION_SNIPPET)
		.withLocation(FullStop.id("pipeline/vfx"))
		.withVertexShader(FullStop.id("core/vfx"))
		.withFragmentShader(FullStop.id("core/vfx"))
		.withSampler("Sampler0").withSampler("SceneDepth")
		.withUniform("VfxInfo", UniformType.UNIFORM_BUFFER)
		.withBlend(BlendFunction.TRANSLUCENT_PREMULTIPLIED_ALPHA)
		.withDepthWrite(false).withCull(false)
		.withVertexFormat(DefaultVertexFormat.PARTICLE, VertexFormat.Mode.QUADS)
		.build());

	public static final RandomSource RANDOM = RandomSource.create();
	private static final List<Element> LIVE = new ArrayList<>();
	private static final List<Element> INCOMING = new ArrayList<>();
	private static final int LIMIT = 7000;
	private static ByteBufferBuilder memory;
	private static MappableRingBuffer info;

	private Vfx() {
	}

	/** Anything drawable. Times are in ticks. */
	public abstract static class Element {
		public float age, life = 20, delay;
		/** Immune to the Comma: the hero's own light keeps moving. */
		public boolean timeless;
		double depth;

		public final float t() {
			return this.age / this.life;
		}

		abstract Vec3 center();

		void update(float dt) {
		}

		abstract void draw(Batch b);

		Identifier texture() {
			return ATLAS;
		}

		@SuppressWarnings("unchecked")
		public final <E extends Element> E after(float ticks) {
			this.delay = ticks;
			return (E) this;
		}

		@SuppressWarnings("unchecked")
		public final <E extends Element> E timeless() {
			this.timeless = true;
			return (E) this;
		}
	}

	public static <E extends Element> E add(E e) {
		if (LIVE.size() + INCOMING.size() < LIMIT) INCOMING.add(e);
		return e;
	}

	public static void clear() {
		LIVE.clear();
		INCOMING.clear();
	}

	public static int count(float base) {
		return Math.max(1, Math.round(base * Config.get().effectDensity));
	}

	public static boolean active() {
		return !LIVE.isEmpty() || !INCOMING.isEmpty();
	}

	public static int size() {
		return LIVE.size();
	}

	/** @param dt ticks since the last frame */
	public static void advance(float dt) {
		LIVE.addAll(INCOMING);
		INCOMING.clear();
		LIVE.removeIf(e -> {
			float step = !e.timeless && Pause.holds(e.center()) ? 0 : dt;
			if (e.delay > 0) {
				e.delay -= step;
				return false;
			}
			e.age += step;
			if (e.age >= e.life) return true;
			e.update(step);
			return false;
		});
	}

	/** Camera-relative vertex sink. */
	public static final class Batch {
		BufferBuilder out;
		public final Vector3f right = new Vector3f(), up = new Vector3f(), look = new Vector3f();
		public double cx, cy, cz;
		private int packX, packY, color;

		Batch at(Camera camera) {
			this.cx = camera.position().x;
			this.cy = camera.position().y;
			this.cz = camera.position().z;
			camera.rotation().transform(1, 0, 0, this.right);
			camera.rotation().transform(0, 1, 0, this.up);
			camera.rotation().transform(0, 0, -1, this.look);
			return this;
		}

		/** @param soft 0 = hard edge, else fades over soft * 0.25 blocks where it meets geometry */
		public Batch style(int cell, float additive, int soft, float erode) {
			this.packX = (int) (clamp01(additive) * 255) | soft << 8;
			this.packY = (int) (clamp01(erode) * 255) | cell << 8;
			return this;
		}

		public Batch color(int rgb, float alpha) {
			this.color = (int) (clamp01(alpha) * 255) << 24 | rgb & 0xFFFFFF;
			return this;
		}

		/** World coordinates. */
		public void v(double x, double y, double z, float u, float v) {
			this.out.addVertex((float) (x - this.cx), (float) (y - this.cy), (float) (z - this.cz)).setUv(u, v).setColor(this.color).setUv2(this.packX, this.packY);
		}
	}

	static float clamp01(float f) {
		return f < 0 ? 0 : Math.min(f, 1);
	}

	/** Called once the vanilla level is on screen but before the hand. */
	static void render(Matrix4f view, Camera camera, RenderTarget main, GpuTextureView depthCopy) {
		if (LIVE.isEmpty()) return;
		Minecraft mc = Minecraft.getInstance();
		if (memory == null) {
			memory = new ByteBufferBuilder(1 << 20);
			info = new MappableRingBuffer(() -> "Full Stop vfx info", GpuBuffer.USAGE_UNIFORM | GpuBuffer.USAGE_MAP_WRITE, 16);
		}
		Vec3 eye = camera.position();
		for (Element e : LIVE) e.depth = e.center().distanceToSqr(eye);
		LIVE.sort((a, b) -> Double.compare(b.depth, a.depth));
		try (GpuBuffer.MappedView m = RenderSystem.getDevice().createCommandEncoder().mapBuffer(info.currentBuffer(), false, true)) {
			Std140Builder.intoBuffer(m.data()).putVec4(0.05F, mc.gameRenderer.getDepthFar(), 0, 0);
		}
		GpuBufferSlice transform = RenderSystem.getDynamicUniforms().writeTransform(view, new Vector4f(1), new Vector3f(), new Matrix4f());
		Batch batch = new Batch().at(camera);
		int i = 0;
		while (i < LIVE.size()) {
			Identifier texture = LIVE.get(i).texture();
			batch.out = new BufferBuilder(memory, VertexFormat.Mode.QUADS, DefaultVertexFormat.PARTICLE);
			for (; i < LIVE.size() && LIVE.get(i).texture().equals(texture); i++) {
				Element e = LIVE.get(i);
				if (e.delay <= 0) e.draw(batch);
			}
			MeshData mesh = batch.out.build();
			if (mesh != null) draw(mesh, texture, transform, main, depthCopy);
		}
		info.rotate();
	}

	private static void draw(MeshData mesh, Identifier texture, GpuBufferSlice transform, RenderTarget main, GpuTextureView depthCopy) {
		try (mesh) {
			AbstractTexture tex = Minecraft.getInstance().getTextureManager().getTexture(texture);
			GpuBuffer vertices = DefaultVertexFormat.PARTICLE.uploadImmediateVertexBuffer(mesh.vertexBuffer());
			RenderSystem.AutoStorageIndexBuffer seq = RenderSystem.getSequentialBuffer(VertexFormat.Mode.QUADS);
			GpuBuffer indices = seq.getBuffer(mesh.drawState().indexCount());
			try (RenderPass pass = RenderSystem.getDevice().createCommandEncoder()
				.createRenderPass(() -> "Full Stop vfx", main.getColorTextureView(), OptionalInt.empty(), main.getDepthTextureView(), OptionalDouble.empty())) {
				pass.setPipeline(PIPELINE);
				RenderSystem.bindDefaultUniforms(pass);
				pass.setUniform("DynamicTransforms", transform);
				pass.setUniform("VfxInfo", info.currentBuffer());
				pass.bindTexture("Sampler0", tex.getTextureView(), RenderSystem.getSamplerCache().getClampToEdge(FilterMode.LINEAR));
				pass.bindTexture("SceneDepth", depthCopy, RenderSystem.getSamplerCache().getClampToEdge(FilterMode.NEAREST));
				pass.setVertexBuffer(0, vertices);
				pass.setIndexBuffer(indices, seq.type());
				pass.drawIndexed(0, 0, mesh.drawState().indexCount(), 1);
			}
		}
	}
}
