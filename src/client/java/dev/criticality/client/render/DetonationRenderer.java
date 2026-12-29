package dev.criticality.client.render;

import com.mojang.blaze3d.buffers.GpuBufferSlice;
import com.mojang.blaze3d.pipeline.RenderTarget;
import com.mojang.blaze3d.systems.CommandEncoder;
import com.mojang.blaze3d.systems.RenderPass;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.textures.FilterMode;
import com.mojang.blaze3d.textures.GpuSampler;
import com.mojang.blaze3d.textures.GpuTextureView;
import dev.criticality.Criticality;
import dev.criticality.client.config.ClientConfig;
import dev.criticality.client.config.QualityPreset;
import dev.criticality.client.sim.ClientDetonation;
import dev.criticality.client.sim.CloudState;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.OptionalDouble;
import java.util.OptionalInt;
import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.resources.Identifier;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix4f;
import org.joml.Matrix4fc;
import org.joml.Vector4f;
import org.joml.Vector4fc;

/**
 * Draws all detonations into the finished world image, right after Minecraft's level renderer and before the hand.
 *
 * <p>Order per frame: volumetrics at reduced resolution into a float target, bloom of that target, one full resolution
 * composite which also refracts and relights the scene, and finally crisp particles. Nothing runs and no target is
 * allocated while there is no detonation.
 */
public final class DetonationRenderer implements AutoCloseable {
	/** Matches {@code MAX_DETONATIONS} in {@code composite.fsh}. */
	private static final int MAX = 4;
	private static final int FRAME_FLOATS = 2 * 16 + 9 * 4;
	private static final float HAZE = 0.00022F;
	private static final long RELEASE_AFTER_NANOS = 15_000_000_000L;
	private static final Identifier NOISE = Criticality.id("textures/effect/noise_volume.png");
	private static final Identifier SMOKE = Criticality.id("textures/effect/smoke_puffs.png");
	private static final Identifier FLAMES = Criticality.id("textures/effect/flames.png");

	/** One detonation together with everything prepared for drawing it this frame. */
	private static final class Entry {
		ClientDetonation detonation;
		CloudState state;
		float distance;
		boolean volumeVisible;
		GpuBufferSlice uniforms;
		GpuTextureView groundMap;
		final List<ParticleRenderer.Draw> behind = new ArrayList<>();
		final List<ParticleRenderer.Draw> front = new ArrayList<>();
		final List<ParticleRenderer.Draw> motes = new ArrayList<>();
	}

	private final AdaptiveQuality adaptive = new AdaptiveQuality();
	private final SceneLighting lighting = new SceneLighting();
	private final ParticleRenderer particles = new ParticleRenderer();
	private final List<Entry> entries = new ArrayList<>();
	private final List<Entry> pool = new ArrayList<>();
	private final float[] frame = new float[FRAME_FLOATS];
	private final float[] scene = new float[MAX * DetonationUniforms.FLOATS];
	private final float[] single = new float[DetonationUniforms.FLOATS];
	private final float[] bloom = new float[4];
	private final Matrix4f viewProjection = new Matrix4f();
	private final Matrix4f inverse = new Matrix4f();
	private final Vector4f plane = new Vector4f();

	private Pipelines pipelines;
	private RenderTargets targets;
	private UniformArena arena;
	private CanopyMap canopy;
	private long lastUse;
	private boolean failed;

	/** Compiles the shaders ahead of time. Safe to call repeatedly. */
	public void prepare() {
		if (pipelines == null && !failed) {
			pipelines = new Pipelines(HdrTexture.floatSupported());
			failed = !pipelines.isValid();
			// Loads the textures now instead of in the first frame of a detonation.
			for (Identifier id : List.of(NOISE, SMOKE, FLAMES)) {
				Minecraft.getInstance().getTextureManager().getTexture(id);
			}
		}
	}

	/** Resource packs may replace the shaders. */
	public void onResourceReload() {
		pipelines = null;
		failed = false;
	}

	public AdaptiveQuality adaptive() {
		return adaptive;
	}

	public boolean isFailed() {
		return failed;
	}

	/**
	 * @param projection level projection, including view bobbing and camera shake
	 * @param view       camera rotation; positions are relative to the camera
	 * @param fog        fog colour of this frame
	 */
	public void render(List<ClientDetonation> active, Matrix4fc projection, Matrix4fc view, Camera camera, Vector4fc fog, float partialTick) {
		Minecraft minecraft = Minecraft.getInstance();
		if (active.isEmpty() || minecraft.level == null) {
			adaptive.idle();
			if (targets != null && System.nanoTime() - lastUse > RELEASE_AFTER_NANOS) {
				release();
			}
			return;
		}
		prepare();
		if (failed) {
			return;
		}
		ClientConfig config = ClientConfig.get();
		projection.mul(view, viewProjection);
		viewProjection.invert(inverse);
		Vec3 eye = camera.position();
		collect(active, eye, config, partialTick);
		if (entries.isEmpty()) {
			adaptive.idle();
			return;
		}
		long now = System.nanoTime();
		lastUse = now;
		adaptive.frame(config, now);
		QualityPreset quality = adaptive.effective(config);

		RenderTarget main = minecraft.getMainRenderTarget();
		if (targets == null) {
			targets = new RenderTargets();
			arena = new UniformArena();
			canopy = new CanopyMap();
		}
		targets.resize(main.width, main.height, quality);
		canopy.update(minecraft.level, eye);
		lighting.update(minecraft.level, camera, fog, partialTick);

		arena.begin();
		GpuBufferSlice frameBlock = writeFrame(config, quality, main, eye, partialTick);
		writeDetonations(config, quality, eye, partialTick);
		GpuBufferSlice sceneBlock = arena.add(scene, scene.length);
		GpuBufferSlice[] bloomBlocks = writeBloom();
		arena.upload();
		GpuTextureView canopyView = canopy.texture.upload();

		drawVolumes(frameBlock, main);
		drawBloom(bloomBlocks);
		drawComposite(frameBlock, sceneBlock, main);
		drawMotes(frameBlock, main, canopyView);
		arena.finish();
		pool.addAll(entries);
		entries.clear();
	}

	private void collect(List<ClientDetonation> active, Vec3 eye, ClientConfig config, float partialTick) {
		for (ClientDetonation d : active) {
			float distance = (float) d.info.groundZero().distanceTo(eye);
			if (distance > config.renderDistance) {
				continue;
			}
			Entry e = pool.isEmpty() ? new Entry() : pool.removeLast();
			e.detonation = d;
			e.distance = distance;
			e.state = d.evaluate(partialTick, config);
			e.behind.clear();
			e.front.clear();
			e.motes.clear();
			entries.add(e);
		}
		entries.sort(Comparator.comparingDouble(e -> e.distance));
		while (entries.size() > MAX) {
			pool.add(entries.removeLast());
		}
		// Far to near, so that nearer clouds cover farther ones.
		entries.sort(Comparator.comparingDouble(e -> -e.distance));
	}

	private GpuBufferSlice writeFrame(ClientConfig config, QualityPreset quality, RenderTarget main, Vec3 eye, float partialTick) {
		inverse.get(frame, 0);
		viewProjection.get(frame, 16);
		int i = 32;
		i = put(frame, i, targets.volume.width, targets.volume.height, main.width, main.height);
		i = put(frame, i, lighting.direction.x, lighting.direction.y, lighting.direction.z, lighting.strength);
		i = put(frame, i, lighting.color.x, lighting.color.y, lighting.color.z, lighting.rain);
		i = put(frame, i, lighting.sky.x, lighting.sky.y, lighting.sky.z, Minecraft.getInstance().options.getEffectiveRenderDistance() * 16.0F);
		i = put(frame, i, lighting.ground.x, lighting.ground.y, lighting.ground.z, lighting.night);
		// Rain shortens the view.
		i = put(frame, i, lighting.haze.x, lighting.haze.y, lighting.haze.z, HAZE * (1.0F + 2.5F * lighting.rain));
		float seconds = (float) ((Minecraft.getInstance().level.getGameTime() % 72_000L + partialTick) / 20.0);
		i = put(frame, i, seconds, 0.0F, entries.size(), 1.0F);
		i = put(frame, i, quality.steps(), quality.lightTaps(), quality.detail(), quality.shadowTaps());
		put(frame, i, config.flashIntensity, config.distortion, config.bloom, config.terrainLight);
		return arena.add(frame, FRAME_FLOATS);
	}

	private void writeDetonations(ClientConfig config, QualityPreset quality, Vec3 eye, float partialTick) {
		for (int n = 0; n < entries.size(); n++) {
			Entry e = entries.get(n);
			ClientDetonation d = e.detonation;
			Vec3 origin = d.info.groundZero().subtract(eye);
			int at = n * DetonationUniforms.FLOATS;
			DetonationUniforms.write(scene, at, e.state, (float) origin.x, (float) origin.y, (float) origin.z, d.ground.halfExtent(), d.sight(partialTick));
			System.arraycopy(scene, at, single, 0, single.length);
			e.uniforms = arena.add(single, single.length);
			e.groundMap = d.ground.texture.upload();
			e.volumeVisible = e.state.hasVolume() && inView(e.state, origin);
			particles.begin(d, scene, at, eye, canopy, partialTick);
			particles.plumes(d, arena, quality, config, -1.0F, e.behind);
			particles.plumes(d, arena, quality, config, 1.0F, e.front);
			particles.motes(d, e.state, arena, quality, config, eye, partialTick, e.motes);
		}
	}

	/** Tests the bounding sphere against the sides of the view. The far plane is ignored: clouds rise beyond it. */
	private boolean inView(CloudState s, Vec3 origin) {
		float half = (s.boundTop - s.boundBottom) * 0.5F;
		float radius = (float) Math.hypot(s.boundRadius, half);
		float x = (float) origin.x;
		float y = (float) origin.y + s.boundBottom + half;
		float z = (float) origin.z;
		for (int side = Matrix4fc.PLANE_NX; side <= Matrix4fc.PLANE_PY; side++) {
			viewProjection.frustumPlane(side, plane);
			if (plane.x * x + plane.y * y + plane.z * z + plane.w < -radius) {
				return false;
			}
		}
		return true;
	}

	/** Blocks 0..n-1 belong to the downsamples, the rest to the upsamples from coarse to fine. */
	private GpuBufferSlice[] writeBloom() {
		int levels = RenderTargets.BLOOM_LEVELS;
		GpuBufferSlice[] blocks = new GpuBufferSlice[levels * 2 - 1];
		for (int i = 0; i < levels; i++) {
			HdrTexture source = i == 0 ? targets.volume : targets.bloomDown[i - 1];
			put(bloom, 0, 1.0F / source.width, 1.0F / source.height, i == 0 ? 0.9F : 0.0F, 0.0F);
			blocks[i] = arena.add(bloom, 4);
		}
		for (int i = levels - 2; i >= 0; i--) {
			HdrTexture coarser = i == levels - 2 ? targets.bloomDown[levels - 1] : targets.bloomUp[i + 1];
			put(bloom, 0, 1.0F / coarser.width, 1.0F / coarser.height, 0.0F, 0.85F);
			blocks[levels + (levels - 2 - i)] = arena.add(bloom, 4);
		}
		return blocks;
	}

	private void drawVolumes(GpuBufferSlice frameBlock, RenderTarget main) {
		GpuSampler nearest = RenderSystem.getSamplerCache().getClampToEdge(FilterMode.NEAREST);
		GpuSampler linear = RenderSystem.getSamplerCache().getClampToEdge(FilterMode.LINEAR);
		try (RenderPass pass = encoder().createRenderPass(() -> "Criticality volumetrics", targets.volume.view, OptionalInt.of(0))) {
			for (Entry e : entries) {
				drawPlumes(pass, e, e.behind, frameBlock, main, nearest, linear);
				if (e.volumeVisible) {
					pass.setPipeline(pipelines.volume);
					pass.setUniform("CriticalityFrame", frameBlock);
					pass.setUniform("CriticalityDetonation", e.uniforms);
					pass.bindTexture("SceneDepth", main.getDepthTextureView(), nearest);
					pass.bindTexture("GroundMap", e.groundMap, linear);
					pass.bindTexture("NoiseVolume", texture(NOISE), linear);
					pass.draw(0, 3);
				}
				drawPlumes(pass, e, e.front, frameBlock, main, nearest, linear);
			}
		}
	}

	private void drawPlumes(RenderPass pass, Entry e, List<ParticleRenderer.Draw> draws, GpuBufferSlice frameBlock, RenderTarget main, GpuSampler nearest, GpuSampler linear) {
		if (draws.isEmpty()) {
			return;
		}
		pass.setPipeline(pipelines.plume);
		pass.setUniform("CriticalityFrame", frameBlock);
		pass.bindTexture("SceneDepth", main.getDepthTextureView(), nearest);
		pass.bindTexture("GroundMap", e.groundMap, linear);
		pass.bindTexture("SmokePuffs", texture(SMOKE), linear);
		pass.bindTexture("Flames", texture(FLAMES), linear);
		for (ParticleRenderer.Draw draw : draws) {
			draw.run(pass);
		}
	}

	private void drawBloom(GpuBufferSlice[] blocks) {
		GpuSampler linear = RenderSystem.getSamplerCache().getClampToEdge(FilterMode.LINEAR);
		int levels = RenderTargets.BLOOM_LEVELS;
		for (int i = 0; i < levels; i++) {
			HdrTexture source = i == 0 ? targets.volume : targets.bloomDown[i - 1];
			try (RenderPass pass = encoder().createRenderPass(() -> "Criticality bloom down", targets.bloomDown[i].view, OptionalInt.empty())) {
				pass.setPipeline(pipelines.bloomDown);
				pass.setUniform("CriticalityBloom", blocks[i]);
				pass.bindTexture("Source", source.view, linear);
				pass.draw(0, 3);
			}
		}
		for (int i = levels - 2; i >= 0; i--) {
			HdrTexture coarser = i == levels - 2 ? targets.bloomDown[levels - 1] : targets.bloomUp[i + 1];
			try (RenderPass pass = encoder().createRenderPass(() -> "Criticality bloom up", targets.bloomUp[i].view, OptionalInt.empty())) {
				pass.setPipeline(pipelines.bloomUp);
				pass.setUniform("CriticalityBloom", blocks[levels + (levels - 2 - i)]);
				pass.bindTexture("Source", targets.bloomDown[i].view, linear);
				pass.bindTexture("Coarser", coarser.view, linear);
				pass.draw(0, 3);
			}
		}
	}

	private void drawComposite(GpuBufferSlice frameBlock, GpuBufferSlice sceneBlock, RenderTarget main) {
		encoder().copyTextureToTexture(main.getColorTexture(), targets.sceneCopy, 0, 0, 0, 0, 0, main.width, main.height);
		GpuSampler nearest = RenderSystem.getSamplerCache().getClampToEdge(FilterMode.NEAREST);
		GpuSampler linear = RenderSystem.getSamplerCache().getClampToEdge(FilterMode.LINEAR);
		try (RenderPass pass = encoder().createRenderPass(() -> "Criticality composite", main.getColorTextureView(), OptionalInt.empty())) {
			pass.setPipeline(pipelines.composite);
			pass.setUniform("CriticalityFrame", frameBlock);
			pass.setUniform("CriticalityScene", sceneBlock);
			pass.bindTexture("SceneColor", targets.sceneCopyView, linear);
			pass.bindTexture("SceneDepth", main.getDepthTextureView(), nearest);
			pass.bindTexture("Volume", targets.volume.view, linear);
			pass.bindTexture("BloomTex", targets.bloomUp[0].view, linear);
			pass.bindTexture("NoiseVolume", texture(NOISE), linear);
			pass.draw(0, 3);
		}
	}

	private void drawMotes(GpuBufferSlice frameBlock, RenderTarget main, GpuTextureView canopyView) {
		boolean any = false;
		for (Entry e : entries) {
			any |= !e.motes.isEmpty();
		}
		if (!any) {
			return;
		}
		GpuSampler nearest = RenderSystem.getSamplerCache().getClampToEdge(FilterMode.NEAREST);
		GpuSampler linear = RenderSystem.getSamplerCache().getClampToEdge(FilterMode.LINEAR);
		try (RenderPass pass = encoder().createRenderPass(() -> "Criticality particles", main.getColorTextureView(), OptionalInt.empty(),
				main.getDepthTextureView(), OptionalDouble.empty())) {
			for (Entry e : entries) {
				if (e.motes.isEmpty()) {
					continue;
				}
				pass.setPipeline(pipelines.mote);
				pass.setUniform("CriticalityFrame", frameBlock);
				pass.bindTexture("GroundMap", e.groundMap, linear);
				pass.bindTexture("CanopyMap", canopyView, nearest);
				pass.bindTexture("Volume", targets.volume.view, linear);
				for (ParticleRenderer.Draw draw : e.motes) {
					draw.run(pass);
				}
			}
		}
	}

	private static CommandEncoder encoder() {
		return RenderSystem.getDevice().createCommandEncoder();
	}

	private static GpuTextureView texture(Identifier id) {
		return Minecraft.getInstance().getTextureManager().getTexture(id).getTextureView();
	}

	private static int put(float[] dst, int i, float x, float y, float z, float w) {
		dst[i] = x;
		dst[i + 1] = y;
		dst[i + 2] = z;
		dst[i + 3] = w;
		return i + 4;
	}

	/** Frees all GPU memory. The next detonation allocates it again. */
	private void release() {
		if (targets != null) {
			targets.close();
			arena.close();
			canopy.close();
			targets = null;
			arena = null;
			canopy = null;
		}
	}

	@Override
	public void close() {
		release();
	}
}
