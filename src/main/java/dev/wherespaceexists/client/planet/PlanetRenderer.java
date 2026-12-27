package dev.wherespaceexists.client.planet;

import com.mojang.blaze3d.buffers.GpuBuffer;
import com.mojang.blaze3d.buffers.GpuBufferSlice;
import com.mojang.blaze3d.buffers.Std140Builder;
import com.mojang.blaze3d.pipeline.RenderPipeline;
import com.mojang.blaze3d.pipeline.RenderTarget;
import com.mojang.blaze3d.platform.NativeImage;
import com.mojang.blaze3d.systems.CommandEncoder;
import com.mojang.blaze3d.systems.RenderPass;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.textures.FilterMode;
import com.mojang.blaze3d.textures.GpuSampler;
import com.mojang.blaze3d.textures.GpuTextureView;
import com.mojang.blaze3d.textures.TextureFormat;
import com.mojang.blaze3d.vertex.VertexFormat;
import dev.wherespaceexists.PlanetGeometry;
import dev.wherespaceexists.client.GpuImages;
import dev.wherespaceexists.client.PlanetPipelines;
import dev.wherespaceexists.client.sky.AirModel;
import dev.wherespaceexists.client.sky.CloudMap;
import dev.wherespaceexists.terrain.TileLayout;
import dev.wherespaceexists.terrain.TilePayload;
import net.minecraft.client.Camera;
import net.minecraft.client.CloudStatus;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.client.renderer.GameRenderer;
import net.minecraft.client.renderer.MappableRingBuffer;
import net.minecraft.client.renderer.state.SkyRenderState;
import net.minecraft.util.ARGB;
import net.minecraft.util.Mth;
import net.minecraft.util.Util;
import net.minecraft.world.attribute.EnvironmentAttributes;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.chunk.LevelChunk;
import net.minecraft.world.level.material.FogType;
import net.minecraft.world.phys.Vec3;
import org.joml.FrustumIntersection;
import org.joml.Matrix4f;
import org.joml.Matrix4fc;
import org.joml.Vector3f;
import org.jspecify.annotations.Nullable;
import org.lwjgl.system.MemoryUtil;

import java.nio.ByteBuffer;
import java.util.LinkedHashSet;
import java.util.OptionalDouble;
import java.util.OptionalInt;
import java.util.Set;
import java.util.concurrent.CompletableFuture;

/** Draws the planet, its air and everything beyond it. All methods run on the render thread. */
public final class PlanetRenderer {
	private static final PlanetRenderer INSTANCE = new PlanetRenderer();

	private static final int FRAME_BYTES = 3 * 64 + 9 * 16 + 8 * 16;
	private static final int PATCH_CELLS = 32;
	private static final int LAND_INDICES = PATCH_CELLS * PATCH_CELLS * 6;
	/** A top and two walls for each cell. */
	private static final int BLOCK_INDICES = PATCH_CELLS * PATCH_CELLS * 18;
	private static final int PATCHES_PER_RING = PlanetRings.VISIBLE * TileLayout.TILE / PATCH_CELLS;
	/** Limited by the smallest uniform block every OpenGL driver must accept. */
	private static final int PATCHES_PER_DRAW = 500;
	private static final int BATCH_BYTES = PATCHES_PER_DRAW * 32;
	/** Batches start on this boundary, which satisfies every driver's alignment rule. */
	private static final int BATCH_STRIDE = Mth.roundToward(BATCH_BYTES, 256);
	private static final int MAX_BATCHES = 8;
	/** Rings drawn as individual blocks. The rest are far enough away to be smooth. */
	private static final int BLOCKY_RINGS = 2;
	/** Where, in cells from the camera, a ring starts melting into the next. */
	private static final float MELT_START = 136.0F;
	private static final int STARS = 5000;
	private static final double TALLEST_LAND = 320.0 - PlanetGeometry.SEA_LEVEL;

	private final CompletableFuture<AirModel> airModel = CompletableFuture.supplyAsync(AirModel::new, Util.backgroundExecutor());
	private final CompletableFuture<CloudMap> cloudMap = CompletableFuture.supplyAsync(CloudMap::new, Util.backgroundExecutor());
	private final ExploredChunks explored = new ExploredChunks();
	private final TileStore store = new TileStore(this.explored);
	private final Set<Long> toCapture = new LinkedHashSet<>();
	private @Nullable Gpu gpu;
	private @Nullable ClientLevel level;
	private @Nullable BlockColorSampler colors;
	private @Nullable BiomePalette palette;
	private long lastFrame;
	private final Matrix4f viewProjection = new Matrix4f();
	private Vec3 camera = Vec3.ZERO;
	private double altitude;
	private float chunkFade;
	private boolean enabled = true;
	private boolean drewThisFrame;
	private int finest;

	/**
	 * What the last frame cost. Read by the automated tests.
	 *
	 * @param logicMillis time spent deciding what to draw, before any of it is handed to the graphics driver
	 */
	public record Stats(int patches, int draws, long triangles, double logicMillis, int tilesReceived, int tilesWaiting, boolean settled) {
	}

	private Stats stats = new Stats(0, 0, 0L, 0.0, 0, 0, false);

	/** Everything that lives on the graphics card. */
	private static final class Gpu {
		final GpuImages.Image transmittance;
		final GpuImages.Image multiScatter;
		final GpuImages.Image skyView = GpuImages.createHalfFloat("sky", 192, 288, null);
		final GpuImages.Image clouds;
		final PlanetRings rings;
		final ChunkCoverage coverage = new ChunkCoverage();
		final MappableRingBuffer frame = new MappableRingBuffer(() -> "Where Space Exists / frame", GpuBuffer.USAGE_UNIFORM | GpuBuffer.USAGE_MAP_WRITE, FRAME_BYTES);
		final MappableRingBuffer patches = new MappableRingBuffer(() -> "Where Space Exists / patches", GpuBuffer.USAGE_UNIFORM | GpuBuffer.USAGE_MAP_WRITE, BATCH_STRIDE * MAX_BATCHES);
		final GpuBuffer landIndices = createLandIndices();
		final GpuBuffer blockIndices = createBlockIndices();
		GpuImages.@Nullable Image planetDepth;
		GpuImages.@Nullable Image planetColor;
		GpuImages.@Nullable Image cloudColor;
		int width;
		int height;

		Gpu(AirModel air, CloudMap clouds, TileStore store) {
			var sunlight = air.sunlightPixels();
			var bounce = air.bouncePixels();
			this.transmittance = GpuImages.createHalfFloat("sunlight", AirModel.SUNLIGHT_WIDTH, AirModel.SUNLIGHT_HEIGHT, sunlight);
			this.multiScatter = GpuImages.createHalfFloat("bounced light", AirModel.BOUNCE_SIZE, AirModel.BOUNCE_SIZE, bounce);
			MemoryUtil.memFree(sunlight);
			MemoryUtil.memFree(bounce);
			this.clouds = GpuImages.create("cloud map", TextureFormat.RGBA8, CloudMap.SIZE, CloudMap.SIZE, CloudMap.MIP_LEVELS);
			CommandEncoder encoder = RenderSystem.getDevice().createCommandEncoder();
			for (int mip = 0; mip < CloudMap.MIP_LEVELS; mip++) {
				ByteBuffer pixels = clouds.pixels(mip);
				encoder.writeToTexture(this.clouds.texture(), pixels, NativeImage.Format.RGBA, mip, 0, 0, 0, CloudMap.SIZE >> mip, CloudMap.SIZE >> mip);
				MemoryUtil.memFree(pixels);
			}
			this.rings = new PlanetRings(store);
		}

		void resize(int width, int height) {
			if (this.width == width && this.height == height) {
				return;
			}
			this.width = width;
			this.height = height;
			if (this.planetDepth != null) {
				this.planetDepth.close();
				this.cloudColor.close();
			}
			if (this.planetColor != null) {
				this.planetColor.close();
				this.planetColor = null;
			}
			this.planetDepth = GpuImages.create("planet depth", TextureFormat.DEPTH32, width, height, 1);
			this.cloudColor = GpuImages.create("clouds", TextureFormat.RGBA8, Math.max(1, (width + 1) / 2), Math.max(1, (height + 1) / 2), 1);
		}

		/** Only needed while real chunks are dissolving into the planet, so only allocated then. */
		GpuImages.Image planetColor() {
			if (this.planetColor == null) {
				this.planetColor = GpuImages.create("planet colour", TextureFormat.RGBA8, this.width, this.height, 1);
			}
			return this.planetColor;
		}

		private static GpuBuffer createLandIndices() {
			ByteBuffer indices = MemoryUtil.memAlloc(LAND_INDICES * 2);
			int row = PATCH_CELLS + 1;
			for (int z = 0; z < PATCH_CELLS; z++) {
				for (int x = 0; x < PATCH_CELLS; x++) {
					int a = x + z * row;
					indices.putShort((short) a).putShort((short) (a + row + 1)).putShort((short) (a + 1));
					indices.putShort((short) a).putShort((short) (a + row)).putShort((short) (a + row + 1));
				}
			}
			return upload("land", indices);
		}

		private static GpuBuffer createBlockIndices() {
			ByteBuffer indices = MemoryUtil.memAlloc(BLOCK_INDICES * 2);
			int row = PATCH_CELLS * 2 + 1;
			for (int z = 0; z < PATCH_CELLS * 2; z++) {
				for (int x = 0; x < PATCH_CELLS * 2; x++) {
					if ((x & z & 1) != 0) {
						// Where two walls meet there is only a vertical line, with nothing to fill.
						continue;
					}
					int a = x + z * row;
					indices.putShort((short) a).putShort((short) (a + row + 1)).putShort((short) (a + 1));
					indices.putShort((short) a).putShort((short) (a + row)).putShort((short) (a + row + 1));
				}
			}
			return upload("block", indices);
		}

		private static GpuBuffer upload(String name, ByteBuffer indices) {
			GpuBuffer buffer = RenderSystem.getDevice().createBuffer(() -> "Where Space Exists / " + name + " indices", GpuBuffer.USAGE_INDEX, indices.flip());
			MemoryUtil.memFree(indices);
			return buffer;
		}
	}

	private PlanetRenderer() {
	}

	public static PlanetRenderer get() {
		return INSTANCE;
	}

	/** Turning the planet off brings back the vanilla sky and fog, for comparison. */
	public void setEnabled(boolean enabled) {
		this.enabled = enabled;
	}

	public Stats stats() {
		return this.stats;
	}

	// ---- Following the world -------------------------------------------------------------------------------------

	public void setLevel(@Nullable ClientLevel level) {
		if (level == this.level) {
			return;
		}
		this.level = level;
		this.store.clear();
		this.explored.clear();
		this.toCapture.clear();
		this.colors = null;
		this.palette = null;
		if (this.gpu != null) {
			this.gpu.rings.reset(level == null ? 63 : level.getSeaLevel());
			this.gpu.coverage.clear();
		}
	}

	/** Textures changed, so every colour taken from them is out of date. */
	public void forgetColors() {
		ClientLevel current = this.level;
		this.setLevel(null);
		this.setLevel(current);
	}

	public void receive(TilePayload tile) {
		if (this.palette != null) {
			this.store.receive(tile, this.palette, Minecraft.getInstance());
		}
	}

	public void chunkChanged(int chunkX, int chunkZ) {
		this.toCapture.add(ChunkPos.asLong(chunkX, chunkZ));
	}

	private void captureChunks(PlanetRings rings) {
		long deadline = System.nanoTime() + 1_500_000L;
		var iterator = this.toCapture.iterator();
		while (iterator.hasNext() && System.nanoTime() < deadline) {
			long key = iterator.next();
			iterator.remove();
			LevelChunk chunk = this.level.getChunkSource().getChunkNow(ChunkPos.getX(key), ChunkPos.getZ(key));
			if (chunk != null && !chunk.isEmpty()) {
				this.explored.capture(this.level, chunk, this.colors);
				this.store.paintExplored(chunk.getPos().x, chunk.getPos().z, rings::markChanged);
			}
		}
	}

	// ---- Drawing -------------------------------------------------------------------------------------------------

	/** Whether the planet stands in for the vanilla sky, fog and clouds right now. */
	public boolean isActive(@Nullable ClientLevel level, Camera camera) {
		if (!this.enabled || level == null || level.dimension() != Level.OVERWORLD || !this.airModel.isDone() || !this.cloudMap.isDone()) {
			return false;
		}
		if (camera.getFluidInCamera() != FogType.NONE) {
			return false;
		}
		return !(camera.entity() instanceof net.minecraft.world.entity.LivingEntity entity)
				|| !entity.hasEffect(MobEffects.BLINDNESS) && !entity.hasEffect(MobEffects.DARKNESS);
	}

	/** Whether the planet was drawn this frame, or is about to be. */
	public boolean isDrawing() {
		Minecraft minecraft = Minecraft.getInstance();
		return this.isActive(minecraft.level, minecraft.gameRenderer.getMainCamera());
	}

	/** Whether the planet has completely taken over from real chunks. */
	public boolean hidesChunks() {
		return this.isDrawing() && chunkFade(Minecraft.getInstance().gameRenderer.getMainCamera().position().y) >= 1.0F;
	}

	/** Distance at which vanilla's straight-line fog would reach full strength, chosen to track real haze nearby. */
	public float hazeDistance(double worldY) {
		double altitude = PlanetGeometry.altitude(worldY);
		double km = PlanetGeometry.earthAltitudeKm(altitude);
		double density = 0.0136 * Math.exp(-km / 8.0) + 0.0044 * Math.exp(-km / 1.2);
		return (float) Math.min(1.25 / (density * PlanetGeometry.kilometresPerBlock(altitude)), 1.0E7);
	}

	/** 0 while real chunks are fully visible, 1 once only the planet is drawn. */
	public static float chunkFade(double worldY) {
		float t = (float) Mth.clamp((PlanetGeometry.altitude(worldY) - PlanetGeometry.CHUNK_FADE_START)
				/ (PlanetGeometry.CHUNK_FADE_END - PlanetGeometry.CHUNK_FADE_START), 0.0, 1.0);
		return t * t * (3.0F - 2.0F * t);
	}

	/** Haze for real chunks, matched to the haze on the planet behind them. */
	public Vector3f horizonColor(ClientLevel level, Camera camera, float partialTick) {
		double sunAngle = Math.toRadians(camera.attributeProbe().getValue(EnvironmentAttributes.SUN_ANGLE, partialTick));
		double lookX = -Math.sin(Math.toRadians(camera.yRot()));
		double sunX = -Math.sin(sunAngle);
		double cosAzimuth = sunX >= 0.0 ? lookX : -lookX;
		double km = PlanetGeometry.earthAltitudeKm(PlanetGeometry.altitude(camera.position().y));
		Vector3f color = this.airModel.join().horizonColor(km, Math.cos(sunAngle), cosAzimuth, exposure(km), 1.0);
		float rain = level.getRainLevel(partialTick) * 0.8F;
		Vector3f grey = skyLight(level, camera, partialTick).mul(0.52F, 0.56F, 0.62F);
		return color.lerp(grey, rain);
	}

	/** The brightness vanilla gives a block under open sky. Mirrors its lightmap shader, so the planet matches chunks. */
	private static Vector3f skyLight(ClientLevel level, Camera camera, float partialTick) {
		Minecraft minecraft = Minecraft.getInstance();
		Vector3f color = ARGB.vector3fFromRGB24(camera.attributeProbe().getValue(EnvironmentAttributes.SKY_LIGHT_COLOR, partialTick));
		color.mul(camera.attributeProbe().getValue(EnvironmentAttributes.SKY_LIGHT_FACTOR, partialTick));
		color.lerp(new Vector3f(0.75F), 0.04F);
		LocalPlayer player = minecraft.player;
		if (player != null && player.hasEffect(MobEffects.NIGHT_VISION)) {
			float brightest = Math.max(color.x, Math.max(color.y, color.z));
			if (brightest < 1.0F) {
				color.lerp(new Vector3f(color).div(brightest), GameRenderer.getNightVisionScale(player, partialTick));
			}
		}
		color.set(Mth.clamp(color.x, 0.0F, 1.0F), Mth.clamp(color.y, 0.0F, 1.0F), Mth.clamp(color.z, 0.0F, 1.0F));
		float brightest = Math.max(color.x, Math.max(color.y, color.z));
		float inverted = 1.0F - brightest;
		float scaled = 1.0F - inverted * inverted * inverted * inverted;
		Vector3f lifted = new Vector3f(color).mul(brightest > 0.0F ? scaled / brightest : 1.0F);
		color.lerp(lifted, minecraft.options.gamma().get().floatValue());
		return color.lerp(new Vector3f(0.75F), 0.04F);
	}

	/** Draws the planet and sky. Runs where vanilla would draw its sky. */
	public void drawBackground(ClientLevel level, Camera camera, Matrix4fc view, Matrix4fc projection, SkyRenderState sky, float partialTick) {
		long started = System.nanoTime();
		Minecraft minecraft = Minecraft.getInstance();
		RenderTarget main = minecraft.getMainRenderTarget();
		this.setLevel(level);
		if (this.gpu == null) {
			this.gpu = new Gpu(this.airModel.join(), this.cloudMap.join(), this.store);
			this.gpu.rings.reset(level.getSeaLevel());
		}
		if (this.colors == null) {
			this.colors = new BlockColorSampler();
			this.palette = new BiomePalette(level.registryAccess(), this.colors);
		}
		Gpu gpu = this.gpu;
		gpu.resize(main.width, main.height);

		long now = Util.getNanos();
		float seconds = Mth.clamp((now - this.lastFrame) / 1.0E9F, 0.0F, 0.1F);
		this.lastFrame = now;
		this.camera = camera.position();
		this.altitude = PlanetGeometry.altitude(this.camera.y);
		this.chunkFade = chunkFade(this.camera.y);
		this.drewThisFrame = true;

		this.captureChunks(gpu.rings);
		if (this.chunkFade < 1.0F) {
			boolean loaded = level.getChunkSource().getChunkNow(Mth.floor(this.camera.x) >> 4, Mth.floor(this.camera.z) >> 4) != null;
			gpu.coverage.update(minecraft.levelRenderer, this.explored, this.camera, new Matrix4f(projection).mul(view), loaded,
					minecraft.options.getEffectiveRenderDistance());
		}
		double pixelsPerRadian = main.height * 0.5 * projection.m11();
		this.finest = this.finestVisibleRing(pixelsPerRadian);
		gpu.rings.update(this.camera.x, this.camera.z, this.finest, seconds);

		this.writeFrame(gpu, level, camera, view, projection, sky, partialTick);
		this.collectPatches(gpu);
		long logicNanos = System.nanoTime() - started;
		CommandEncoder encoder = RenderSystem.getDevice().createCommandEncoder();
		GpuSampler smooth = RenderSystem.getSamplerCache().getClampToEdge(FilterMode.LINEAR);
		GpuBuffer frame = gpu.frame.currentBuffer();

		try (RenderPass pass = encoder.createRenderPass(() -> "Sky table", gpu.skyView.view(), OptionalInt.empty())) {
			pass.setPipeline(PlanetPipelines.SKY_TABLE);
			pass.setUniform("PlanetFrame", frame);
			pass.bindTexture("Transmittance", gpu.transmittance.view(), smooth);
			pass.bindTexture("MultiScatter", gpu.multiScatter.view(), smooth);
			pass.draw(0, 3);
		}

		// While chunks dissolve, the planet behind them is needed again later, so it gets a picture of its own.
		boolean separate = this.chunkFade > 0.0F && this.chunkFade < 1.0F;
		GpuTextureView target = separate ? gpu.planetColor().view() : main.getColorTextureView();
		int[] cost = this.drawPlanetAndSky(gpu, encoder, target, smooth);
		if (separate) {
			try (RenderPass pass = encoder.createRenderPass(() -> "Planet copy", main.getColorTextureView(), OptionalInt.empty())) {
				pass.setPipeline(PlanetPipelines.COPY);
				pass.setUniform("PlanetFrame", frame);
				pass.bindTexture("Source", gpu.planetColor().view(), RenderSystem.getSamplerCache().getClampToEdge(FilterMode.NEAREST));
				pass.draw(0, 3);
			}
		}

		if (this.chunkFade < 1.0F) {
			// Lets the planet hide whatever lies beneath it, such as the caves of a chunk that is still half built.
			try (RenderPass pass = encoder.createRenderPass(() -> "Planet surface depth", main.getColorTextureView(), OptionalInt.empty(),
					main.getDepthTextureView(), OptionalDouble.empty())) {
				pass.setPipeline(PlanetPipelines.SURFACE_DEPTH);
				pass.setUniform("PlanetFrame", frame);
				pass.bindTexture("PlanetDepth", gpu.planetDepth.view(), RenderSystem.getSamplerCache().getClampToEdge(FilterMode.NEAREST));
				pass.bindTexture("ChunkMap", gpu.coverage.image.view(), RenderSystem.getSamplerCache().getRepeat(FilterMode.NEAREST));
				pass.draw(0, 3);
			}
		}

		this.stats = new Stats(cost[0], cost[1], cost[2], logicNanos / 1.0E6, this.store.received(), this.store.waiting(),
				gpu.rings.settled(this.finest) && this.toCapture.isEmpty());
	}

	/** Past a certain height the finest rings shrink below a pixel or two. Dropping them is invisible, and free speed. */
	private int finestVisibleRing(double pixelsPerRadian) {
		double distance = Math.max(this.altitude - 200.0, 1.0);
		int ring = 0;
		while (ring < TileLayout.LEVELS - 2 && TileLayout.spacing(ring + 1) / distance * pixelsPerRadian < 2.2) {
			ring++;
		}
		return ring;
	}

	private void writeFrame(Gpu gpu, ClientLevel level, Camera camera, Matrix4fc view, Matrix4fc projection, SkyRenderState sky, float partialTick) {
		double radius = PlanetGeometry.radius(this.altitude);
		double km = PlanetGeometry.earthAltitudeKm(this.altitude);
		float flattening = this.flattening();

		// The planet reaches much further than vanilla's far plane, so it swaps in a depth range of its own.
		double oldNear = 0.05;
		double oldFar = Minecraft.getInstance().gameRenderer.getDepthFar();
		double near = Math.max(1.0, (this.altitude - TALLEST_LAND) * 0.35);
		double far = 4.0 * (Math.max(this.altitude, 0.0) + Math.sqrt(Math.max(this.altitude, 1.0) * (2.0 * radius + Math.max(this.altitude, 1.0)))) + 120_000.0;
		double a = (oldFar + oldNear) / (oldNear - oldFar);
		double b = 2.0 * oldFar * oldNear / (oldNear - oldFar);
		double newA = (far + near) / (near - far);
		double newB = 2.0 * far * near / (near - far);
		Matrix4f rangeSwap = new Matrix4f().m22((float) (newB / b)).m32((float) (a * newB / b - newA));
		Matrix4f scene = new Matrix4f(projection).mul(view);
		this.viewProjection.set(rangeSwap).mul(scene);

		double sunAngle = sky.sunAngle;
		double moonAngle = sky.moonAngle;
		int phase = sky.moonPhase.index();
		float moonLight = (float) (0.5 + 0.5 * Math.cos(phase * Math.PI / 4.0)) * (phase >= 1 && phase <= 3 ? -1.0F : 1.0F);
		Vector3f light = skyLight(level, camera, partialTick);
		float inSpace = (float) smoothstep(12.0, 110.0, km);
		float physical = (float) smoothstep(PlanetGeometry.CHUNK_FADE_START * 0.9, PlanetGeometry.CHUNK_FADE_END * 1.3, this.altitude);
		float cloudHeight = camera.attributeProbe().getValue(EnvironmentAttributes.CLOUD_HEIGHT, partialTick);
		boolean clouds = Minecraft.getInstance().options.getCloudsType() != CloudStatus.OFF;
		double drift = (level.getGameTime() + partialTick) * 0.03;
		double seconds = (Util.getMillis() % 3_600_000L) / 1000.0;
		double maskSize = ChunkCoverage.SIZE * 16.0;

		gpu.frame.rotate();
		try (GpuBuffer.MappedView mapped = RenderSystem.getDevice().createCommandEncoder().mapBuffer(gpu.frame.currentBuffer(), false, true)) {
			Std140Builder out = Std140Builder.intoBuffer(mapped.data())
					.putMat4f(this.viewProjection)
					.putMat4f(new Matrix4f(this.viewProjection).invert())
					.putMat4f(scene.invert())
					.putVec4((float) radius, (float) this.altitude, flattening, (float) seconds)
					.putVec4((float) PlanetGeometry.kilometresPerBlock(this.altitude), (float) km, exposure(km), inSpace)
					.putVec4((float) -Math.sin(sunAngle), (float) Math.cos(sunAngle), 0.0F, 1.0F)
					.putVec4((float) -Math.sin(moonAngle), (float) Math.cos(moonAngle), 0.0F, moonLight)
					.putVec4(light.x, light.y, light.z, physical)
					.putVec4(level.getRainLevel(partialTick), (float) ((cloudHeight - PlanetGeometry.SEA_LEVEL) * flattening), 56.0F * flattening, clouds ? 1.0F : 0.0F)
					.putVec4((float) Mth.positiveModulo(this.camera.x + drift, 16384.0), (float) Mth.positiveModulo(this.camera.z, 16384.0),
							1.0F / rangeSwap.m22(), -rangeSwap.m32() / rangeSwap.m22())
					.putVec4((float) Mth.positiveModulo(this.camera.x, maskSize), (float) Mth.positiveModulo(this.camera.z, maskSize), (float) (1.0 / maskSize), this.chunkFade)
					.putVec4(gpu.width, gpu.height, MELT_START, sky.starAngle);
			for (int i = 0; i < 8; i++) {
				if (i < TileLayout.LEVELS) {
					out.putVec4(TileLayout.spacing(i), gpu.rings.rings[i].fade, i < BLOCKY_RINGS ? 1.0F : 0.0F, i < TileLayout.LEVELS - 1 ? 1.0F : 0.0F);
				} else {
					out.putVec4(0.0F, 0.0F, 0.0F, 0.0F);
				}
			}
		}
	}

	/** Eyes adapt to a bright sky on the ground. In space the sunlit planet sets the exposure instead. */
	private static float exposure(double km) {
		return (float) Mth.lerp(smoothstep(3.0, 60.0, km), 14.0, 5.0);
	}

	/** From very high up, mountains keep their shape but stop breaking the smooth line of the horizon. */
	private float flattening() {
		return (float) Mth.lerp(smoothstep(1500.0, 14_000.0, this.altitude), 1.0, 0.4);
	}

	private static double smoothstep(double from, double to, double value) {
		double t = Mth.clamp((value - from) / (to - from), 0.0, 1.0);
		return t * t * (3.0 - 2.0 * t);
	}

	/** Patches waiting to be drawn with one pipeline. */
	private static final class Batch {
		final RenderPipeline pipeline;
		final boolean blocky;
		final boolean masked;
		final it.unimi.dsi.fastutil.floats.FloatArrayList data = new it.unimi.dsi.fastutil.floats.FloatArrayList();

		Batch(RenderPipeline pipeline, boolean blocky, boolean masked) {
			this.pipeline = pipeline;
			this.blocky = blocky;
			this.masked = masked;
		}
	}

	private final Batch[] batches = {
			new Batch(PlanetPipelines.BLOCKS, true, false),
			new Batch(PlanetPipelines.BLOCKS_AROUND_CHUNKS, true, true),
			new Batch(PlanetPipelines.LAND, false, false),
			new Batch(PlanetPipelines.LAND_AROUND_CHUNKS, false, true),
	};

	private void collectPatches(Gpu gpu) {
		for (Batch batch : this.batches) {
			batch.data.clear();
		}
		FrustumIntersection frustum = new FrustumIntersection(this.viewProjection);
		double radius = PlanetGeometry.radius(this.altitude);
		float flattening = this.flattening();
		// How far away the horizon is, for the eye and for a peak looking back.
		double eyeReach = radius * Math.acos(radius / (radius + Math.max(this.altitude, 2.0)));

		for (PlanetRings.Ring ring : gpu.rings.rings) {
			if (!ring.active) {
				continue;
			}
			PlanetRings.Ring inner = ring.level > 0 ? gpu.rings.rings[ring.level - 1] : null;
			boolean blocky = ring.level < BLOCKY_RINGS;
			int size = PATCH_CELLS * ring.spacing;
			float bounds = size * 0.7072F;
			int firstX = (ring.centerX - PlanetRings.VISIBLE / 2) * TileLayout.TILE;
			int firstZ = (ring.centerZ - PlanetRings.VISIBLE / 2) * TileLayout.TILE;
			for (int j = 0; j < PATCHES_PER_RING; j++) {
				for (int i = 0; i < PATCHES_PER_RING; i++) {
					int texelX = firstX + i * PATCH_CELLS;
					int texelZ = firstZ + j * PATCH_CELLS;
					int blockX = texelX * ring.spacing;
					int blockZ = texelZ * ring.spacing;
					if (inner != null && inner.covers(Math.floorDiv(blockX, inner.span), Math.floorDiv(blockZ, inner.span))) {
						continue;
					}
					double x = blockX - this.camera.x;
					double z = blockZ - this.camera.z;
					double middleX = x + size * 0.5;
					double middleZ = z + size * 0.5;
					double reach = Math.sqrt(middleX * middleX + middleZ * middleZ);
					// Melting into the next ring can shift heights a little beyond this patch's own range.
					double lowest = (ring.lowest(texelX, texelZ) - PlanetGeometry.SEA_LEVEL - 8.0 - ring.spacing) * flattening;
					double highest = (ring.highest(texelX, texelZ) - PlanetGeometry.SEA_LEVEL + 8.0 + ring.spacing) * flattening;
					if (reach - bounds > eyeReach + radius * Math.acos(radius / (radius + Math.max(highest, 1.0)))) {
						continue;
					}
					double angle = reach / radius;
					double across = reach > 1.0E-3 ? Math.sin(angle) * radius / reach : 1.0;
					double sinHalf = Math.sin(angle * 0.5);
					double half = (highest - lowest) * 0.5;
					// Curvature drops the corners of a large patch below its middle.
					double sag = bounds * bounds / radius * 0.5;
					float middleY = (float) (-2.0 * radius * sinHalf * sinHalf - this.altitude + (lowest + highest) * 0.5);
					if (!frustum.testSphere((float) (middleX * across), middleY, (float) (middleZ * across), (float) (Math.sqrt(bounds * bounds + half * half) + sag))) {
						continue;
					}
					boolean masked = false;
					if (this.chunkFade <= 0.0F) {
						ChunkCoverage.Overlap overlap = gpu.coverage.overlap(blockX, blockZ, size);
						if (overlap == ChunkCoverage.Overlap.FULL) {
							continue;
						}
						masked = overlap == ChunkCoverage.Overlap.PARTIAL;
					}
					var data = this.batches[(blocky ? 0 : 2) + (masked ? 1 : 0)].data;
					data.add((float) x);
					data.add((float) z);
					data.add(ring.level);
					data.add(0.0F);
					data.add(Math.floorMod(texelX, PlanetRings.RING_TEXELS));
					data.add(Math.floorMod(texelZ, PlanetRings.RING_TEXELS));
					data.add(Math.floorMod(Math.floorDiv(texelX, 2), PlanetRings.RING_TEXELS));
					data.add(Math.floorMod(Math.floorDiv(texelZ, 2), PlanetRings.RING_TEXELS));
				}
			}
		}
	}

	private int[] drawPlanetAndSky(Gpu gpu, CommandEncoder encoder, GpuTextureView target, GpuSampler smooth) {
		gpu.patches.rotate();
		GpuBuffer patchBuffer = gpu.patches.currentBuffer();
		int used = 0;
		try (GpuBuffer.MappedView mapped = encoder.mapBuffer(patchBuffer, false, true)) {
			for (Batch batch : this.batches) {
				for (int from = 0; from < batch.data.size() && used < MAX_BATCHES; from += PATCHES_PER_DRAW * 8, used++) {
					int count = Math.min(PATCHES_PER_DRAW * 8, batch.data.size() - from);
					mapped.data().position(used * BATCH_STRIDE);
					mapped.data().asFloatBuffer().put(batch.data.elements(), from, count);
				}
			}
		}

		GpuBuffer frame = gpu.frame.currentBuffer();
		GpuSampler nearest = RenderSystem.getSamplerCache().getClampToEdge(FilterMode.NEAREST);
		GpuSampler tiled = RenderSystem.getSamplerCache().getRepeat(FilterMode.LINEAR, true);
		int patches = 0;
		int draws = 0;
		int triangles = 0;
		try (RenderPass pass = encoder.createRenderPass(() -> "Planet and sky", target, OptionalInt.empty(), gpu.planetDepth.view(), OptionalDouble.of(1.0))) {
			int slot = 0;
			for (Batch batch : this.batches) {
				if (batch.data.isEmpty() || slot >= used) {
					continue;
				}
				pass.setPipeline(batch.pipeline);
				pass.setUniform("PlanetFrame", frame);
				pass.bindTexture("HeightMap", gpu.rings.heights.view(), nearest);
				pass.bindTexture("ColorMap", gpu.rings.colors.view(), nearest);
				pass.bindTexture("Transmittance", gpu.transmittance.view(), smooth);
				pass.bindTexture("SkyView", gpu.skyView.view(), smooth);
				pass.bindTexture("CloudMap", gpu.clouds.view(), tiled);
				if (batch.masked) {
					pass.bindTexture("ChunkMap", gpu.coverage.image.view(), RenderSystem.getSamplerCache().getRepeat(FilterMode.NEAREST));
				}
				pass.setIndexBuffer(batch.blocky ? gpu.blockIndices : gpu.landIndices, VertexFormat.IndexType.SHORT);
				int indices = batch.blocky ? BLOCK_INDICES : LAND_INDICES;
				for (int from = 0; from < batch.data.size() && slot < used; from += PATCHES_PER_DRAW * 8, slot++) {
					int instances = Math.min(PATCHES_PER_DRAW, (batch.data.size() - from) / 8);
					pass.setUniform("Patches", new GpuBufferSlice(patchBuffer, (long) slot * BATCH_STRIDE, BATCH_BYTES));
					pass.drawIndexed(0, 0, indices, instances);
					patches += instances;
					draws++;
					triangles += indices / 3 * instances;
				}
			}

			pass.setPipeline(PlanetPipelines.SKY);
			pass.setUniform("PlanetFrame", frame);
			pass.bindTexture("SkyView", gpu.skyView.view(), smooth);
			pass.bindTexture("CloudMap", gpu.clouds.view(), tiled);
			pass.draw(0, 3);

			pass.setPipeline(PlanetPipelines.STARS);
			pass.setUniform("PlanetFrame", frame);
			pass.bindTexture("SkyView", gpu.skyView.view(), smooth);
			pass.draw(0, STARS * 6);
		}
		return new int[]{patches, draws, triangles};
	}

	/** Draws what belongs in front of real chunks: the planet replacing them, then the clouds. */
	public void drawForeground() {
		if (!this.drewThisFrame || this.gpu == null) {
			return;
		}
		this.drewThisFrame = false;
		Gpu gpu = this.gpu;
		RenderTarget main = Minecraft.getInstance().getMainRenderTarget();
		CommandEncoder encoder = RenderSystem.getDevice().createCommandEncoder();
		GpuSampler nearest = RenderSystem.getSamplerCache().getClampToEdge(FilterMode.NEAREST);
		GpuSampler smooth = RenderSystem.getSamplerCache().getClampToEdge(FilterMode.LINEAR);
		GpuBuffer frame = gpu.frame.currentBuffer();

		if (this.chunkFade > 0.0F && this.chunkFade < 1.0F) {
			try (RenderPass pass = encoder.createRenderPass(() -> "Planet over chunks", main.getColorTextureView(), OptionalInt.empty())) {
				pass.setPipeline(PlanetPipelines.PLANET_OVER_CHUNKS);
				pass.setUniform("PlanetFrame", frame);
				pass.bindTexture("PlanetColor", gpu.planetColor().view(), nearest);
				pass.bindTexture("SceneDepth", main.getDepthTextureView(), nearest);
				pass.draw(0, 3);
			}
		}

		if (Minecraft.getInstance().options.getCloudsType() == CloudStatus.OFF) {
			return;
		}
		try (RenderPass pass = encoder.createRenderPass(() -> "Clouds", gpu.cloudColor.view(), OptionalInt.empty())) {
			pass.setPipeline(PlanetPipelines.CLOUDS);
			pass.setUniform("PlanetFrame", frame);
			pass.bindTexture("SkyView", gpu.skyView.view(), smooth);
			pass.bindTexture("CloudMap", gpu.clouds.view(), RenderSystem.getSamplerCache().getRepeat(FilterMode.LINEAR, true));
			pass.bindTexture("Transmittance", gpu.transmittance.view(), smooth);
			pass.bindTexture("PlanetDepth", gpu.planetDepth.view(), nearest);
			pass.bindTexture("SceneDepth", main.getDepthTextureView(), nearest);
			pass.draw(0, 3);
		}
		try (RenderPass pass = encoder.createRenderPass(() -> "Cloud composite", main.getColorTextureView(), OptionalInt.empty())) {
			pass.setPipeline(PlanetPipelines.CLOUD_COMPOSITE);
			pass.setUniform("PlanetFrame", frame);
			pass.bindTexture("Clouds", gpu.cloudColor.view(), smooth);
			pass.bindTexture("PlanetDepth", gpu.planetDepth.view(), nearest);
			pass.bindTexture("SceneDepth", main.getDepthTextureView(), nearest);
			pass.draw(0, 3);
		}
	}
}
