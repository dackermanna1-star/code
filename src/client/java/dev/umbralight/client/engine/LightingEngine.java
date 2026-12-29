package dev.umbralight.client.engine;

import net.minecraft.client.Camera;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix4fc;
import org.joml.Vector3f;
import org.jspecify.annotations.Nullable;

import dev.umbralight.Umbralight;
import dev.umbralight.client.compat.IrisCompat;
import dev.umbralight.client.compat.StratusCompat;
import dev.umbralight.client.config.Quality;
import dev.umbralight.client.config.UmbraConfig;
import dev.umbralight.client.engine.dynamic.DynamicLights;
import dev.umbralight.client.engine.dynamic.FlashlightBeams;
import dev.umbralight.client.engine.volume.VoxelVolume;
import dev.umbralight.client.gl.BlankTextures;
import dev.umbralight.client.gl.FrameUniforms;
import dev.umbralight.client.shader.ShaderHooks;

/**
 * Owns all lighting state and runs it once per frame: before the world is drawn it updates the voxel volume, the sky, the
 * moving lights and the shadow map and publishes them to the patched world shaders; afterwards it draws flashlight haze.
 *
 * <p>Whenever the engine cannot run (switched off, incompatible shaders, an Iris shader pack, an error), it publishes the
 * passthrough state, with which the patched shaders behave like the originals. Render thread only.
 */
public final class LightingEngine {
	private static final LightingEngine INSTANCE = new LightingEngine();
	/** Radius of the sun's penumbra in blocks. */
	private static final float SHADOW_SOFTNESS = 0.07F;

	private final SkyModel sky = new SkyModel();
	private final AdaptiveQuality adaptive = new AdaptiveQuality();
	private final DynamicLights dynamicLights = new DynamicLights();
	private final FlashlightBeams flashlights = new FlashlightBeams();
	private @Nullable FrameUniforms uniforms;
	private @Nullable BlankTextures blanks;
	private @Nullable VoxelVolume volume;
	private @Nullable SkyShadowMap shadowMap;
	private @Nullable BeamPass beamPass;
	private @Nullable ClientLevel level;
	private @Nullable LevelSections sections;
	private @Nullable Quality builtQuality;
	private boolean active;
	private @Nullable String broken;
	private @Nullable String announced;
	/** Smoothed processor time that preparing a frame takes, for the debug screen. */
	private float prepareMillis;
	private long lastFrame;
	private float seconds;

	private LightingEngine() {
	}

	public static LightingEngine get() {
		return INSTANCE;
	}

	/** Makes sure something valid is bound to the reserved slots. Called when the first patched shader is linked. */
	public void prepareBindings() {
		if (this.uniforms == null) {
			this.uniforms = new FrameUniforms();
			this.blanks = new BlankTextures();
			this.blanks.bind();
		}
	}

	/** True while the world is drawn with Umbralight's lighting. */
	public boolean isActive() {
		return this.active;
	}

	public boolean hasFailed() {
		return this.broken != null || ShaderHooks.hasFailed();
	}

	/** Why the player sees vanilla lighting although the engine is switched on, or null if there is no such problem. */
	public @Nullable Component problem() {
		if (this.broken != null) {
			return Component.translatable("message.umbralight.problem", this.broken);
		}
		if (ShaderHooks.failure() != null) {
			return Component.translatable("message.umbralight.problem", ShaderHooks.failure());
		}
		return IrisCompat.isShaderPackActive() ? Component.translatable("message.umbralight.shader_pack") : null;
	}

	/** Tells the player once per problem, because vanilla lighting alone does not explain itself. */
	private void announceProblem(Minecraft minecraft) {
		Component problem = UmbraConfig.get().enabled ? this.problem() : null;
		String text = problem == null ? null : problem.getString();
		if (text != null && !text.equals(this.announced)) {
			minecraft.gui.getChat().addMessage(problem.copy().withColor(0xFFB060));
		}
		this.announced = text;
	}

	/** Multiplier for vanilla's sky-driven colours such as fog and clouds. */
	public float atmosphere() {
		return this.active ? this.sky.atmosphere : 1.0F;
	}

	/** Direction towards the sun or moon that lights the world, or null while the engine is off or has none. */
	public @Nullable Vector3f keyDirection() {
		return this.active && this.sky.keyDirection.lengthSquared() > 0.5F ? this.sky.keyDirection : null;
	}

	/** Multiplier for land that another mod draws with vanilla's light, beyond the area this engine lights. */
	public float distantLight() {
		return this.active ? this.sky.distantLight : 1.0F;
	}

	public float waterLight() {
		return this.active ? this.sky.waterLight : 1.0F;
	}

	/** Forgets the traced volume. It is rebuilt over the next frames. */
	public void rebuild() {
		if (this.volume != null) {
			this.volume.close();
			this.volume = null;
		}
		if (this.shadowMap != null) {
			this.shadowMap.close();
			this.shadowMap = null;
		}
		this.builtQuality = null;
		if (this.blanks != null) {
			this.blanks.bind();
		}
	}

	/** Tries again after an error, for example when resources were reloaded. */
	public void recover() {
		this.broken = null;
		this.rebuild();
	}

	public void blockChanged(ClientLevel level, BlockPos pos) {
		if (this.volume != null && level == this.level) {
			this.volume.markChanged(pos.getX(), pos.getY(), pos.getZ());
		}
	}

	public void chunkLoaded(ClientLevel level, int chunkX, int chunkZ) {
		if (this.volume != null && level == this.level) {
			this.volume.markChunkLoaded(chunkX, chunkZ);
		}
	}

	/** Decides which entities give off light. */
	public void tick(Minecraft minecraft) {
		if (minecraft.level != null && minecraft.player != null) {
			this.announceProblem(minecraft);
		}
		if (!this.active || minecraft.level == null || minecraft.isPaused()) {
			return;
		}
		Vec3 camera = minecraft.gameRenderer.getMainCamera().position();
		UmbraConfig config = UmbraConfig.get();
		this.dynamicLights.beginTick();
		this.flashlights.beginTick();
		for (Entity entity : minecraft.level.entitiesForRendering()) {
			if (config.dynamicLights) {
				this.dynamicLights.consider(entity, camera);
			}
			if (entity instanceof LivingEntity living) {
				this.flashlights.consider(living, camera);
			}
		}
		this.dynamicLights.endTick(this.adaptive.dynamicLights(config.quality));
	}

	/** Runs before anything of the world is drawn. */
	public void beginFrame(Minecraft minecraft, Camera camera, DeltaTracker deltaTracker) {
		this.prepareBindings();
		UmbraConfig config = UmbraConfig.get();
		boolean run = config.enabled && !this.hasFailed() && minecraft.level != null && minecraft.player != null && !IrisCompat.isShaderPackActive();
		if (!run) {
			this.deactivate();
			return;
		}
		try {
			long start = System.nanoTime();
			this.drawWorldWith(minecraft, minecraft.level, camera, deltaTracker, config);
			this.prepareMillis += ((System.nanoTime() - start) * 1.0E-6F - this.prepareMillis) * 0.05F;
			this.active = true;
		} catch (RuntimeException e) {
			this.broken = e.toString();
			Umbralight.LOGGER.error("The lighting engine stopped because of an error; vanilla lighting is used instead", e);
			this.deactivate();
		}
	}

	private void deactivate() {
		if (this.active || this.volume != null) {
			this.active = false;
			this.rebuild();
			this.dynamicLights.clear();
			this.flashlights.clear();
			this.level = null;
			this.sections = null;
		}
		this.uniforms.bindPassthrough();
	}

	private void drawWorldWith(Minecraft minecraft, ClientLevel level, Camera camera, DeltaTracker deltaTracker, UmbraConfig config) {
		long now = System.nanoTime();
		float frameSeconds = Mth.clamp((now - this.lastFrame) * 1.0E-9F, 0.0F, 0.25F);
		this.lastFrame = now;
		this.adaptive.update(frameSeconds, config);
		if (!minecraft.isPaused()) {
			this.seconds = (this.seconds + frameSeconds) % 3600.0F;
		}
		float partialTick = deltaTracker.getGameTimeDeltaPartialTick(true);
		Vec3 eye = camera.position();
		Quality quality = config.quality;

		if (level != this.level) {
			this.level = level;
			this.sections = new LevelSections(level);
			this.rebuild();
			this.sky.reset();
			this.dynamicLights.clear();
			this.flashlights.clear();
		}
		if (this.volume == null || quality != this.builtQuality) {
			this.rebuild();
			this.volume = new VoxelVolume(quality.volumeWidth, quality.volumeHeight, quality.bounceLight);
			this.builtQuality = quality;
		}
		VoxelVolume volume = this.volume;
		volume.update(this.sections, eye);

		float artificialLight = this.dynamicLights.cameraLight() + this.flashlights.cameraLight();
		this.sky.update(SkyConditions.read(level, camera, minecraft.player, partialTick), frameSeconds, artificialLight, config);
		boolean shadows = config.skyShadows && volume.isReady() && this.sky.keyColor.lengthSquared() > 0.0F;
		if (shadows && this.shadowMap == null) {
			this.shadowMap = new SkyShadowMap(quality.shadowResolution, volume);
		}
		boolean shadowsUsable = shadows && this.shadowMap.isUsable();

		FrameUniforms uniforms = this.uniforms;
		float first = this.noise(0.0F) * config.flicker;
		float second = this.noise(41.0F) * config.flicker;
		this.dynamicLights.write(uniforms, camera, partialTick, frameSeconds, first, config.blockLight);
		int points = this.dynamicLights.count();
		float haze = 1.0F + 0.9F * StratusCompat.rain(level, partialTick);
		int bounces = Math.max(1, quality.flashlightBounces - this.adaptive.reduction());
		this.flashlights.write(
			uniforms, points, level, camera, partialTick, frameSeconds, this.seconds, bounces, true, this.adaptive.beamShadows(quality), haze
		);
		uniforms.mode(true, this.flashlights.count(), points + this.flashlights.bounceCount(), this.adaptive.raySteps(quality));
		uniforms.key(this.sky.keyDirection, this.sky.keyColor, shadowsUsable);
		uniforms.ambient(this.sky.skyAmbient, this.sky.baseAmbient, this.sky.exposure);
		uniforms.tone(config.nightColorLoss, 1.0F / 255.0F, config.blockLight, this.sky.darkness);
		uniforms.flicker(first, second, this.sky.nightVision, this.seconds);
		volume.writeUniforms(uniforms, eye, this.sky.darkHaze);
		if (shadowsUsable) {
			this.shadowMap.writeUniforms(uniforms, eye, SHADOW_SOFTNESS);
		}
		uniforms.uploadAndBind();
		volume.bind();
		if (shadows) {
			this.shadowMap.bind();
			// May finish a new map. It is bound together with its matching transform in the next frame.
			this.shadowMap.advance(this.sky.keyDirection, eye, volume);
		} else {
			this.blanks.bindShadow();
		}
	}

	/** Restless but smooth variation of a flame, mostly within plus or minus eight percent. */
	private float noise(float offset) {
		float t = this.seconds + offset;
		return 0.034F * Mth.sin(t * 6.1F + 2.0F * Mth.sin(t * 1.3F))
			+ 0.026F * Mth.sin(t * 11.7F + 1.7F * Mth.sin(t * 2.9F))
			+ 0.016F * Mth.sin(t * 23.3F)
			- 0.030F * (float) Math.pow(0.5F + 0.5F * Mth.sin(t * 0.9F + 3.0F * Mth.sin(t * 0.37F)), 6.0);
	}

	/** Runs after the world and before the first-person hand is drawn. */
	public void afterWorld(Minecraft minecraft, Matrix4fc view, Matrix4fc projection) {
		UmbraConfig config = UmbraConfig.get();
		if (!this.active || this.flashlights.count() == 0 || config.beamHaze <= 0.0F) {
			return;
		}
		if (this.beamPass == null) {
			this.beamPass = new BeamPass();
		}
		// Daylight drowns out the little light that dust scatters.
		float density = config.beamHaze / (1.0F + 30.0F * this.sky.daylight);
		this.beamPass.draw(minecraft.getMainRenderTarget(), view, projection, density, this.seconds, this.adaptive.beamSteps(config.quality));
	}

	/** Runs after the first-person hand. The user interface must look like vanilla. */
	public void endFrame() {
		if (this.uniforms != null) {
			this.uniforms.bindPassthrough();
		}
	}

	/** Extra lines for the debug screen. */
	public String describe() {
		if (!this.active) {
			return this.hasFailed() ? "off (error, see log)" : IrisCompat.isShaderPackActive() ? "off (Iris shader pack active)" : "off";
		}
		String volumeState = this.volume == null ? "none" : (this.volume.isBusy() ? "updating" : "idle") + " (" + this.volume.statistics() + ")";
		return UmbraConfig.get().quality.name().toLowerCase(java.util.Locale.ROOT) + (this.adaptive.reduction() > 0 ? " -" + this.adaptive.reduction() : "")
			+ ", volume " + volumeState + ", lights " + this.dynamicLights.count() + ", beams " + this.flashlights.count()
			+ String.format(java.util.Locale.ROOT, ", exposure %.2f, daylight %.3f, setup %.2f ms", this.sky.exposure, this.sky.daylight, this.prepareMillis);
	}

	/** True once the area around the camera is fully lit. Used by automated tests. */
	public boolean isSettled() {
		return this.active && this.volume != null && this.volume.isReady() && !this.volume.isBusy() && (this.shadowMap == null || this.shadowMap.isUsable() || this.sky.keyColor.lengthSquared() == 0.0F);
	}
}
