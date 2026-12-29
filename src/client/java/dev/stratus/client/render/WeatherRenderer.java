package dev.stratus.client.render;

import com.mojang.blaze3d.buffers.GpuBuffer;
import com.mojang.blaze3d.pipeline.RenderPipeline;
import com.mojang.blaze3d.pipeline.RenderTarget;
import com.mojang.blaze3d.platform.NativeImage;
import com.mojang.blaze3d.systems.GpuDevice;
import com.mojang.blaze3d.systems.RenderPass;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.textures.FilterMode;
import com.mojang.blaze3d.textures.GpuSampler;
import com.mojang.blaze3d.textures.GpuTexture;
import com.mojang.blaze3d.textures.GpuTextureView;
import com.mojang.blaze3d.textures.TextureFormat;
import com.mojang.blaze3d.vertex.MeshData;
import com.mojang.blaze3d.vertex.VertexFormat;
import dev.stratus.client.StratusClient;
import dev.stratus.client.config.StratusConfig;
import dev.stratus.client.sim.NoiseField;
import dev.stratus.client.sim.Signal;
import dev.stratus.client.sim.WeatherSnapshot;
import dev.stratus.client.surface.SurfaceMap;
import net.minecraft.client.CloudStatus;
import net.minecraft.client.Minecraft;
import net.minecraft.world.level.material.FogType;
import org.jspecify.annotations.Nullable;
import org.lwjgl.system.MemoryUtil;

import java.nio.ByteBuffer;
import java.util.OptionalDouble;
import java.util.OptionalInt;

/**
 * Owns the GPU resources of the mod and draws all passes that run after the world itself:
 * puddle reflections, atmosphere, lightning bolts, footprints, precipitation and splashes.
 *
 * <p>The order matters. Fog is composited over the finished scene using its depth, and transparent weather that has no
 * depth of its own follows afterwards and fades with distance in its own shader.
 */
public final class WeatherRenderer implements AutoCloseable {
	private static final int BASE_RAIN_DROPS = 13000;
	private static final int BASE_SNOW_FLAKES = 11000;
	private static final int BASE_SPLASHES = 2600;
	private static final int VERTICES_PER_QUAD = 6;

	private final StratusClient mod;
	private final EnvironmentUniforms uniforms = new EnvironmentUniforms();
	private final AdaptiveQuality quality = new AdaptiveQuality();
	private final GpuTexture noiseTexture;
	private final GpuTextureView noiseView;
	private final ColorTarget atmosphere = new ColorTarget("Stratus atmosphere");
	private final ColorTarget[] resolved = {new ColorTarget("Stratus atmosphere history A"), new ColorTarget("Stratus atmosphere history B")};
	private final ColorTarget sceneCopy = new ColorTarget("Stratus scene copy");
	private final BoltRenderer bolts = new BoltRenderer();
	private final FootprintRenderer footprints = new FootprintRenderer();

	private int historyIndex;
	private @Nullable FrameContext frame;
	private boolean active;

	public WeatherRenderer(StratusClient mod) {
		this.mod = mod;
		GpuDevice device = RenderSystem.getDevice();
		this.noiseTexture = device.createTexture("Stratus noise", GpuTexture.USAGE_COPY_DST | GpuTexture.USAGE_TEXTURE_BINDING, TextureFormat.RGBA8,
				NoiseField.SIZE, NoiseField.SIZE, 1, 1);
		this.noiseView = device.createTextureView(this.noiseTexture);
		byte[] noise = NoiseField.createTextureData();
		ByteBuffer upload = MemoryUtil.memAlloc(noise.length);
		try {
			upload.put(noise).flip();
			device.createCommandEncoder().writeToTexture(this.noiseTexture, upload, NativeImage.Format.RGBA, 0, 0, 0, 0, NoiseField.SIZE, NoiseField.SIZE);
		} finally {
			MemoryUtil.memFree(upload);
		}
	}

	/** Called before the level is drawn. {@code active} is false in dimensions without weather. */
	public void beginFrame(FrameContext context, boolean active) {
		this.frame = context;
		this.active = active;
		if (active) {
			this.quality.onFrame();
			this.uniforms.upload(context, this.mod, this.quality);
		} else {
			this.uniforms.uploadNeutral(context);
		}
	}

	/** Supplies the inputs that the replaced terrain shaders expect in addition to the vanilla ones. */
	public void bindTerrainInputs(RenderPass pass) {
		pass.setUniform(StratusPipelines.ENV_UNIFORM, this.uniforms.current());
		GpuSampler repeat = RenderSystem.getSamplerCache().getRepeat(FilterMode.LINEAR);
		pass.bindTexture(StratusPipelines.NOISE_SAMPLER, this.noiseView, repeat);
		pass.bindTexture(StratusPipelines.TOP_SAMPLER, this.mod.surfaceMap().topView(), repeat);
		pass.bindTexture(StratusPipelines.GROUND_SAMPLER, this.mod.surfaceMap().groundView(), repeat);
	}

	/** Ray-marched clouds replace the vanilla layer unless the player switched clouds off altogether. */
	public boolean volumetricClouds() {
		StratusConfig config = StratusConfig.get();
		return config.enabled && config.clouds == StratusConfig.CloudMode.VOLUMETRIC && config.fogQuality != StratusConfig.FogQuality.OFF
				&& Minecraft.getInstance().options.getCloudsType() != CloudStatus.OFF;
	}

	public AdaptiveQuality quality() {
		return this.quality;
	}

	public void invalidateHistory() {
		this.uniforms.invalidateHistory();
	}

	/** Draws every overlay pass. Runs inside the frame graph after all vanilla world passes. */
	public void renderOverlays() {
		FrameContext context = this.frame;
		if (!this.active || context == null) {
			return;
		}

		StratusConfig config = StratusConfig.get();
		RenderTarget main = Minecraft.getInstance().getMainRenderTarget();
		WeatherSnapshot weather = context.weather();
		boolean submerged = context.camera().getFluidInCamera() != FogType.NONE;

		this.footprints.render(this, main, context);
		if (config.reflections == StratusConfig.ReflectionMode.SCREEN_SPACE && config.wetSurfaces && this.mod.ownsTerrainShader() && weather.get(Signal.PUDDLES) * config.puddleAmount > 0.03F
				&& !submerged) {
			this.renderPuddleReflections(main);
		}

		if (config.fogQuality != StratusConfig.FogQuality.OFF && !submerged) {
			this.renderAtmosphere(main, config.fogQuality.downscale);
		}

		this.bolts.render(this, main, context, this.mod.lightning());
		if (!submerged) {
			this.renderPrecipitation(main, context, config, weather);
		}
	}

	private void renderPuddleReflections(RenderTarget main) {
		this.sceneCopy.ensureSize(Math.max(main.width / 2, 1), Math.max(main.height / 2, 1));
		GpuSampler linear = RenderSystem.getSamplerCache().getClampToEdge(FilterMode.LINEAR);
		GpuSampler nearest = RenderSystem.getSamplerCache().getClampToEdge(FilterMode.NEAREST);
		try (RenderPass pass = this.colorPass("Stratus scene copy", this.sceneCopy.view())) {
			this.bindPipeline(pass, StratusPipelines.SCENE_COPY);
			pass.bindTexture("SceneSampler", main.getColorTextureView(), linear);
			pass.draw(0, 3);
		}

		try (RenderPass pass = this.colorPass("Stratus puddle reflections", main.getColorTextureView())) {
			this.bindPipeline(pass, StratusPipelines.PUDDLE_REFLECTION);
			pass.bindTexture(StratusPipelines.DEPTH_SAMPLER, main.getDepthTextureView(), nearest);
			pass.bindTexture("SceneSampler", this.sceneCopy.view(), linear);
			this.bindMaps(pass);
			pass.draw(0, 3);
		}
	}

	private void renderAtmosphere(RenderTarget main, int downscale) {
		int width = Math.max((main.width + downscale - 1) / downscale, 1);
		int height = Math.max((main.height + downscale - 1) / downscale, 1);
		boolean recreated = this.atmosphere.ensureSize(width, height);
		recreated |= this.resolved[0].ensureSize(width, height);
		recreated |= this.resolved[1].ensureSize(width, height);
		if (recreated) {
			// The history sampled below is undefined for this one frame.
			this.uniforms.invalidateHistory();
			for (ColorTarget target : this.resolved) {
				RenderSystem.getDevice().createCommandEncoder().clearColorTexture(target.view().texture(), 0);
			}
		}

		GpuSampler nearest = RenderSystem.getSamplerCache().getClampToEdge(FilterMode.NEAREST);
		GpuSampler linear = RenderSystem.getSamplerCache().getClampToEdge(FilterMode.LINEAR);
		try (RenderPass pass = this.colorPass("Stratus atmosphere", this.atmosphere.view())) {
			this.bindPipeline(pass, StratusPipelines.ATMOSPHERE);
			pass.bindTexture(StratusPipelines.DEPTH_SAMPLER, main.getDepthTextureView(), nearest);
			this.bindMaps(pass);
			pass.draw(0, 3);
		}

		ColorTarget history = this.resolved[this.historyIndex];
		this.historyIndex ^= 1;
		ColorTarget output = this.resolved[this.historyIndex];
		try (RenderPass pass = this.colorPass("Stratus atmosphere resolve", output.view())) {
			this.bindPipeline(pass, StratusPipelines.ATMOSPHERE_RESOLVE);
			pass.bindTexture(StratusPipelines.DEPTH_SAMPLER, main.getDepthTextureView(), nearest);
			pass.bindTexture("CurrentSampler", this.atmosphere.view(), nearest);
			pass.bindTexture("HistorySampler", history.view(), linear);
			pass.draw(0, 3);
		}

		try (RenderPass pass = this.colorPass("Stratus atmosphere composite", main.getColorTextureView())) {
			this.bindPipeline(pass, StratusPipelines.ATMOSPHERE_COMPOSITE);
			pass.bindTexture(StratusPipelines.DEPTH_SAMPLER, main.getDepthTextureView(), nearest);
			pass.bindTexture("AtmosphereSampler", output.view(), nearest);
			pass.draw(0, 3);
		}
	}

	private void renderPrecipitation(RenderTarget main, FrameContext context, StratusConfig config, WeatherSnapshot weather) {
		float intensity = weather.get(Signal.PRECIPITATION);
		if (intensity <= 0.01F || config.precipitationDensity <= 0.0F) {
			return;
		}

		SurfaceMap map = this.mod.surfaceMap();
		double x = context.position().x;
		double z = context.position().z;
		// Fewer but still visible drops in a drizzle, hence the exponent.
		float amount = (float) Math.pow(intensity, 1.35) * config.precipitationDensity * this.quality.level();
		boolean rain = map.hasPrecipitationNearby(x, z, SurfaceMap.PRECIPITATION_RAIN, 2);
		boolean snow = map.hasPrecipitationNearby(x, z, SurfaceMap.PRECIPITATION_SNOW, 2);
		if (rain) {
			this.drawProcedural(main, StratusPipelines.RAIN, "Stratus rain", Math.round(BASE_RAIN_DROPS * amount));
			if (config.splashes) {
				this.drawProcedural(main, StratusPipelines.SPLASH, "Stratus splashes", Math.round(BASE_SPLASHES * amount));
			}
		}

		if (snow) {
			this.drawProcedural(main, StratusPipelines.SNOW, "Stratus snow", Math.round(BASE_SNOW_FLAKES * amount));
		}
	}

	private void drawProcedural(RenderTarget main, RenderPipeline pipeline, String label, int quads) {
		if (quads <= 0) {
			return;
		}

		try (RenderPass pass = this.worldPass(label, main)) {
			this.bindPipeline(pass, pipeline);
			GpuSampler nearest = RenderSystem.getSamplerCache().getRepeat(FilterMode.NEAREST);
			pass.bindTexture(StratusPipelines.TOP_SAMPLER, this.mod.surfaceMap().topView(), nearest);
			pass.bindTexture(StratusPipelines.GROUND_SAMPLER, this.mod.surfaceMap().groundView(), nearest);
			pass.draw(0, quads * VERTICES_PER_QUAD);
		}
	}

	/** Uploads and draws a small quad mesh with camera-relative positions. Closes the mesh. */
	void drawMesh(RenderTarget main, RenderPipeline pipeline, String label, MeshData mesh) {
		try (mesh) {
			GpuBuffer vertices = pipeline.getVertexFormat().uploadImmediateVertexBuffer(mesh.vertexBuffer());
			RenderSystem.AutoStorageIndexBuffer indices = RenderSystem.getSequentialBuffer(VertexFormat.Mode.QUADS);
			GpuBuffer indexBuffer = indices.getBuffer(mesh.drawState().indexCount());
			try (RenderPass pass = this.worldPass(label, main)) {
				this.bindPipeline(pass, pipeline);
				pass.setVertexBuffer(0, vertices);
				pass.setIndexBuffer(indexBuffer, indices.type());
				pass.drawIndexed(0, 0, mesh.drawState().indexCount(), 1);
			}
		}
	}

	private void bindPipeline(RenderPass pass, RenderPipeline pipeline) {
		pass.setPipeline(pipeline);
		pass.setUniform(StratusPipelines.ENV_UNIFORM, this.uniforms.current());
	}

	private void bindMaps(RenderPass pass) {
		GpuSampler repeat = RenderSystem.getSamplerCache().getRepeat(FilterMode.LINEAR);
		pass.bindTexture(StratusPipelines.NOISE_SAMPLER, this.noiseView, repeat);
		pass.bindTexture(StratusPipelines.TOP_SAMPLER, this.mod.surfaceMap().topView(), repeat);
		pass.bindTexture(StratusPipelines.GROUND_SAMPLER, this.mod.surfaceMap().groundView(), repeat);
	}

	private RenderPass colorPass(String label, GpuTextureView target) {
		return RenderSystem.getDevice().createCommandEncoder().createRenderPass(() -> label, target, OptionalInt.empty());
	}

	private RenderPass worldPass(String label, RenderTarget main) {
		return RenderSystem.getDevice().createCommandEncoder().createRenderPass(() -> label, main.getColorTextureView(), OptionalInt.empty(),
				main.getDepthTextureView(), OptionalDouble.empty());
	}

	@Override
	public void close() {
		this.uniforms.close();
		this.noiseView.close();
		this.noiseTexture.close();
		this.atmosphere.close();
		this.resolved[0].close();
		this.resolved[1].close();
		this.sceneCopy.close();
	}
}
