package dev.stratus.client;

import com.mojang.blaze3d.platform.InputConstants;
import dev.stratus.Stratus;
import dev.stratus.client.audio.SoundscapeDirector;
import dev.stratus.client.config.StratusConfig;
import dev.stratus.client.config.StratusOptionsScreen;
import dev.stratus.client.detail.DetailParticles;
import dev.stratus.client.detail.FootprintTracker;
import dev.stratus.client.lightning.LightningDirector;
import dev.stratus.client.render.FrameContext;
import dev.stratus.client.render.StratusPipelines;
import dev.stratus.client.render.StratusTerrainInputs;
import dev.stratus.client.render.WeatherRenderer;
import dev.stratus.client.sim.Signal;
import dev.stratus.client.sim.WeatherSimulator;
import dev.stratus.client.sim.WeatherSnapshot;
import dev.stratus.client.surface.SurfaceMap;
import dev.stratus.network.WeatherForecastPayload;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.command.v2.ClientCommandRegistrationCallback;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientLifecycleEvents;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.fabricmc.fabric.api.resource.v1.ResourceLoader;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Camera;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.core.BlockPos;
import net.minecraft.resources.Identifier;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.resources.Resource;
import net.minecraft.server.packs.resources.ResourceManager;
import net.minecraft.server.packs.resources.ResourceManagerReloadListener;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix4f;
import org.joml.Vector4f;
import org.jspecify.annotations.Nullable;

/** Client entry point. Owns the subsystems and forwards the few game events they need. */
public final class StratusClient implements ClientModInitializer {
	private static StratusClient instance;

	private final WeatherSimulator simulator = new WeatherSimulator();
	private final LightningDirector lightning = new LightningDirector();
	private final SoundscapeDirector soundscape = new SoundscapeDirector();
	private final DetailParticles particles = new DetailParticles();
	private final FootprintTracker footprints = new FootprintTracker();
	private @Nullable SurfaceMap surfaceMap;
	private @Nullable WeatherRenderer renderer;
	private @Nullable ClientLevel currentLevel;
	private boolean dimensionHasWeather;
	private volatile boolean ownsTerrainShader;

	public static StratusClient get() {
		return instance;
	}

	@Override
	public void onInitializeClient() {
		instance = this;
		StratusConfig.get();
		StratusPipelines.bootstrap();
		ClientTickEvents.END_CLIENT_TICK.register(this::tick);
		ClientLifecycleEvents.CLIENT_STOPPING.register(client -> this.close());
		ClientPlayNetworking.registerGlobalReceiver(WeatherForecastPayload.TYPE, (payload, context) -> this.simulator.acceptForecast(payload));
		ClientCommandRegistrationCallback.EVENT.register(new StratusCommands(this));
		ResourceLoader.get(PackType.CLIENT_RESOURCES).registerReloader(Stratus.id("terrain_shader_check"),
				(ResourceManagerReloadListener) this::checkTerrainShader);

		KeyMapping options = KeyBindingHelper.registerKeyBinding(new KeyMapping("key.stratus.options", InputConstants.UNKNOWN.getValue(), KeyMapping.Category.MISC));
		ClientTickEvents.END_CLIENT_TICK.register(client -> {
			while (options.consumeClick()) {
				client.setScreen(new StratusOptionsScreen(client.screen));
			}
		});
	}

	/**
	 * Chunk meshes may only carry extra data if the shader that reads them can take it out again. A resource pack that
	 * replaces the terrain shader, or a mod that draws terrain on its own, therefore turns off the surface effects
	 * instead of breaking the lighting.
	 */
	private void checkTerrainShader(ResourceManager resources) {
		String owner = FabricLoader.getInstance().isModLoaded("sodium") ? "sodium" : null;
		for (String extension : new String[] {".vsh", ".fsh"}) {
			Identifier file = StratusTerrainInputs.TERRAIN_SHADER.withPath(path -> "shaders/" + path + extension);
			String pack = resources.getResource(file).map(Resource::sourcePackId).orElse("nobody");
			if (owner == null && !pack.contains(Stratus.MOD_ID)) {
				owner = pack;
			}
		}

		this.ownsTerrainShader = owner == null;
		if (owner != null) {
			Stratus.LOGGER.warn("Terrain is drawn by '{}'. Swaying plants, wet surfaces, puddles and snow dusting are disabled.", owner);
		}
	}

	private void tick(Minecraft client) {
		ClientLevel level = client.level;
		if (level != this.currentLevel) {
			this.onLevelChanged(level);
		}

		if (level == null || client.player == null) {
			return;
		}

		boolean active = this.isActive(level);
		if (!active || client.isPaused()) {
			if (!active) {
				this.soundscape.fadeOut();
			}

			return;
		}

		Vec3 camera = client.gameRenderer.getMainCamera().position();
		SurfaceMap map = this.surfaceMap();
		map.tick(level, camera);
		this.simulator.tick(level, camera);
		WeatherSnapshot weather = this.simulator.current();
		if (StratusConfig.get().lightning) {
			this.lightning.tick(weather, camera, this.soundscape);
		}

		this.soundscape.tick(level, camera, weather, this.simulator.wind(), map);
		float detail = StratusConfig.get().detailDensity * this.renderer().quality().level();
		this.particles.tick(level, camera, weather, this.simulator.wind(), map, this.soundscape, detail);
		this.footprints.tick(level, camera, weather, map);
	}

	private void onLevelChanged(@Nullable ClientLevel level) {
		this.currentLevel = level;
		this.dimensionHasWeather = level != null && level.canHaveWeather() && level.dimension() != Level.END;
		this.simulator.reset();
		this.lightning.reset();
		this.soundscape.reset();
		this.footprints.reset();
		if (this.surfaceMap != null) {
			this.surfaceMap.reset();
		}

		if (this.renderer != null) {
			this.renderer.invalidateHistory();
		}
	}

	/** Whether the atmosphere replaces vanilla weather visuals in this level. */
	public boolean isActive(ClientLevel level) {
		return level == this.currentLevel && this.dimensionHasWeather && StratusConfig.get().enabled;
	}

	public void beginFrame(ClientLevel level, Camera camera, Matrix4f view, Matrix4f projection, Vector4f fogColor, float partialTick) {
		boolean active = this.isActive(level) && this.simulator.isInitialized();
		this.renderer().beginFrame(new FrameContext(level, camera, camera.position(), view, projection, fogColor, this.simulator.frame(partialTick), partialTick),
				active);
	}

	public void onBlockChanged(ClientLevel level, BlockPos pos, boolean lightChanged) {
		if (this.surfaceMap != null && level == this.currentLevel) {
			this.surfaceMap.markDirty(pos, lightChanged);
		}
	}

	public boolean replacesLightning(ClientLevel level) {
		return StratusConfig.get().lightning && this.isActive(level);
	}

	public void onLightning(double x, double y, double z, long seed) {
		Vec3 listener = Minecraft.getInstance().gameRenderer.getMainCamera().position();
		this.lightning.onServerStrike(new Vec3(x, y, z), seed, this.soundscape, listener, this.simulator.current().get(Signal.CLOUD_BASE));
	}

	public float skyFlash() {
		if (this.currentLevel == null || !this.isActive(this.currentLevel)) {
			return 0.0F;
		}

		return this.lightning.skyFlash(Minecraft.getInstance().gameRenderer.getMainCamera().position(), 0.0F);
	}

	public WeatherSimulator simulator() {
		return this.simulator;
	}

	public LightningDirector lightning() {
		return this.lightning;
	}

	public FootprintTracker footprints() {
		return this.footprints;
	}

	/** Created on first use because the GPU device does not exist yet when mods are initialised. */
	public SurfaceMap surfaceMap() {
		if (this.surfaceMap == null) {
			this.surfaceMap = new SurfaceMap();
		}

		return this.surfaceMap;
	}

	public WeatherRenderer renderer() {
		if (this.renderer == null) {
			this.renderer = new WeatherRenderer(this);
		}

		return this.renderer;
	}

	/** Read from chunk compile threads. */
	public boolean ownsTerrainShader() {
		return this.ownsTerrainShader;
	}

	private void close() {
		if (this.renderer != null) {
			this.renderer.close();
			this.renderer = null;
		}

		if (this.surfaceMap != null) {
			this.surfaceMap.close();
			this.surfaceMap = null;
		}
	}
}
