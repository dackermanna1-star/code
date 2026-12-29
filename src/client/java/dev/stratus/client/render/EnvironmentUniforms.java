package dev.stratus.client.render;

import com.mojang.blaze3d.buffers.GpuBuffer;
import com.mojang.blaze3d.buffers.Std140Builder;
import com.mojang.blaze3d.buffers.Std140SizeCalculator;
import com.mojang.blaze3d.systems.RenderSystem;
import dev.stratus.client.StratusClient;
import dev.stratus.client.config.StratusConfig;
import dev.stratus.client.lightning.LightningDirector;
import dev.stratus.client.sim.Signal;
import dev.stratus.client.sim.WeatherSimulator;
import dev.stratus.client.sim.WeatherSnapshot;
import dev.stratus.client.sim.WindSimulator;
import dev.stratus.client.surface.SurfaceMap;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.MappableRingBuffer;
import net.minecraft.core.BlockPos;
import net.minecraft.util.ARGB;
import net.minecraft.util.Mth;
import net.minecraft.world.attribute.EnvironmentAttributeProbe;
import net.minecraft.world.attribute.EnvironmentAttributes;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix4f;
import org.joml.Vector3f;

/**
 * Computes and uploads the {@code StratusEnv} uniform block declared in {@code env.glsl}.
 *
 * <p>The block is written once per frame, before any terrain is drawn, and shared by every shader of the mod.
 */
public final class EnvironmentUniforms implements AutoCloseable {
	private static final int VEC4_COUNT = 21;
	private static final int SIZE = size();

	private final MappableRingBuffer buffer = new MappableRingBuffer(() -> "Stratus environment UBO",
			GpuBuffer.USAGE_UNIFORM | GpuBuffer.USAGE_MAP_WRITE, SIZE);

	private final Matrix4f viewProjection = new Matrix4f();
	private final Matrix4f inverseViewProjection = new Matrix4f();
	private final Matrix4f previousViewProjection = new Matrix4f();
	private final Matrix4f reprojection = new Matrix4f();
	private final Vector3f cameraVelocity = new Vector3f();
	private Vec3 previousPosition = Vec3.ZERO;
	private float previousSeconds;
	private boolean hasPrevious;
	private int frameIndex;
	private float previousFlash;

	private double rainDriftX;
	private double rainDriftZ;
	private double snowDriftX;
	private double snowDriftZ;

	private static int size() {
		Std140SizeCalculator calculator = new Std140SizeCalculator().putMat4f().putMat4f();
		for (int i = 0; i < VEC4_COUNT; i++) {
			calculator.putVec4();
		}

		return calculator.putMat4f().get();
	}

	/** Discards temporal state, for example after a dimension change or when the buffers were resized. */
	public void invalidateHistory() {
		this.hasPrevious = false;
	}

	public GpuBuffer current() {
		return this.buffer.currentBuffer();
	}

	public Matrix4f viewProjection() {
		return this.viewProjection;
	}

	/** Uploads a block in which every effect is neutral, so terrain renders exactly like vanilla. */
	public void uploadNeutral(FrameContext frame) {
		this.updateMatrices(frame);
		this.buffer.rotate();
		try (GpuBuffer.MappedView mapped = RenderSystem.getDevice().createCommandEncoder().mapBuffer(this.buffer.currentBuffer(), false, true)) {
			Std140Builder out = Std140Builder.intoBuffer(mapped.data());
			out.putMat4f(this.viewProjection).putMat4f(this.inverseViewProjection);
			for (int i = 0; i < VEC4_COUNT; i++) {
				out.putVec4(0.0F, 0.0F, 0.0F, 0.0F);
			}

			out.putMat4f(this.reprojection);
		}

		this.finishFrame(frame);
	}

	public void upload(FrameContext frame, StratusClient mod, AdaptiveQuality quality) {
		StratusConfig config = StratusConfig.get();
		WeatherSimulator simulator = mod.simulator();
		WindSimulator wind = simulator.wind();
		WeatherSnapshot w = frame.weather();
		SurfaceMap map = mod.surfaceMap();
		Minecraft minecraft = Minecraft.getInstance();
		Vec3 camera = frame.position();
		float partial = frame.partialTick();
		float seconds = simulator.seconds(partial);

		this.updateMatrices(frame);
		this.updateMotion(camera, seconds, w);

		Sky sky = Sky.sample(frame);
		float cover = w.get(Signal.CLOUD_COVER);
		boolean volumetricClouds = mod.renderer().volumetricClouds();
		// Direct light is lost once the deck closes. With vanilla clouds only the weather itself dims it.
		float overcast = Math.max(smoothstep(0.62F, 0.98F, volumetricClouds ? cover : 0.0F), w.get(Signal.BUILD));
		float direct = sky.directStrength * (1.0F - 0.96F * overcast);

		LightningDirector.Illumination flash = mod.lightning().illumination(camera, partial);
		float precipitation = w.get(Signal.PRECIPITATION);
		float rainShare = w.get(Signal.RAIN_SHARE);
		boolean fog = config.fogQuality != StratusConfig.FogQuality.OFF;
		float renderDistance = minecraft.options.getEffectiveRenderDistance() * 16.0F;
		int width = minecraft.getMainRenderTarget().width;
		int height = minecraft.getMainRenderTarget().height;
		BlockPos cameraBlock = BlockPos.containing(camera);
		float blockLight = frame.level().getBrightness(LightLayer.BLOCK, cameraBlock) / 15.0F;
		float depthBelowGround = map.groundHeight(cameraBlock.getX(), cameraBlock.getZ()) - (float) camera.y;
		float caveMist = 0.0045F * smoothstep(6.0F, 18.0F, depthBelowGround) * config.fogDensity;
		// Old frames are useless while lightning changes the light within milliseconds.
		float flashChange = Math.abs(flash.power() - this.previousFlash);
		this.previousFlash = flash.power();
		float history = this.hasPrevious ? 0.84F * (1.0F - Math.min(flashChange * 12.0F, 1.0F)) : 0.0F;
		float jitter = this.frameIndex * 0.61803399F % 1.0F;

		this.buffer.rotate();
		try (GpuBuffer.MappedView mapped = RenderSystem.getDevice().createCommandEncoder().mapBuffer(this.buffer.currentBuffer(), false, true)) {
			Std140Builder.intoBuffer(mapped.data())
					.putMat4f(this.viewProjection)
					.putMat4f(this.inverseViewProjection)
					// StCamera
					.putVec4((float) WindSimulator.wrap(camera.x), (float) camera.y, (float) WindSimulator.wrap(camera.z), seconds)
					// StCameraMotion
					.putVec4(this.cameraVelocity.x, this.cameraVelocity.y, this.cameraVelocity.z, blockLight * blockLight)
					// StWind
					.putVec4(w.get(Signal.WIND_X), w.get(Signal.WIND_Z), w.get(Signal.WIND_SPEED), w.get(Signal.GUSTINESS))
					// StScroll
					.putVec4(wind.gustOffsetX(partial), wind.gustOffsetZ(partial), wind.cloudOffsetX(partial), wind.cloudOffsetZ(partial))
					// StDrift
					.putVec4((float) this.rainDriftX, (float) this.rainDriftZ, (float) this.snowDriftX, (float) this.snowDriftZ)
					// StPrecip
					.putVec4(precipitation, w.get(Signal.FRONT), w.get(Signal.WETNESS), w.get(Signal.PUDDLES))
					// StGround
					.putVec4(w.get(Signal.MUD), w.get(Signal.SNOW_COVER), Math.min(config.effectDistance, SurfaceMap.VALID_RADIUS), map.referenceGround())
					// StMotion
					.putVec4(config.vegetationMotion, config.vegetationDistance, config.waterMotion ? 1.0F : 0.0F, precipitation * rainShare)
					// StSunDir
					.putVec4(sky.direction.x, sky.direction.y, sky.direction.z, direct)
					// StSunColor
					.putVec4(sky.lightColor.x, sky.lightColor.y, sky.lightColor.z, sky.daylight)
					// StZenith
					.putVec4(sky.zenith.x, sky.zenith.y, sky.zenith.z, w.get(Signal.CLOUD_DARKNESS))
					// StHorizon
					.putVec4(sky.horizon.x, sky.horizon.y, sky.horizon.z, renderDistance)
					// StFog
					.putVec4(w.get(Signal.HAZE), w.get(Signal.GROUND_FOG), Math.max(w.get(Signal.GROUND_FOG_HEIGHT), 0.5F), Math.min(renderDistance, 320.0F))
					// StCloud
					.putVec4(cover, w.get(Signal.CLOUD_STRATIFORM), w.get(Signal.CLOUD_BASE), w.get(Signal.CLOUD_THICKNESS))
					// StCloudFx
					.putVec4(1700.0F, volumetricClouds ? 0.24F : 0.0F, volumetricClouds ? 1.0F : 0.0F, config.localizedWeather ? 1.0F : 0.0F)
					// StLightning
					.putVec4(flash.x(), flash.y(), flash.z(), flash.power())
					// StQuality
					.putVec4(quality.scaleSteps(config.fogQuality.fogSteps), quality.scaleSteps(config.fogQuality.cloudSteps),
							config.lightShafts ? 1.0F : 0.0F, config.fogQuality.downscale)
					// StSurfaceFx
					.putVec4(config.wetSurfaces ? 1.0F : 0.0F, config.puddleAmount, config.reflections == StratusConfig.ReflectionMode.OFF ? 0.0F : 1.0F,
							config.snowDusting ? 1.0F : 0.0F)
					// StFogFx
					.putVec4(w.get(Signal.CURTAIN), 1.0F - rainShare, caveMist, fog ? 1.0F : 0.0F)
					// StFrame
					.putVec4(jitter, history, width, height)
					.putMat4f(this.reprojection);
		}

		this.finishFrame(frame);
	}

	private void updateMatrices(FrameContext frame) {
		this.viewProjection.set(frame.projection()).mul(frame.view());
		this.viewProjection.invert(this.inverseViewProjection);
		Vec3 position = frame.position();
		if (this.hasPrevious && position.distanceToSqr(this.previousPosition) > 256.0) {
			this.hasPrevious = false;
		}

		Vec3 moved = position.subtract(this.previousPosition);
		this.reprojection.set(this.previousViewProjection).translate((float) moved.x, (float) moved.y, (float) moved.z);
	}

	private void updateMotion(Vec3 camera, float seconds, WeatherSnapshot weather) {
		float elapsed = seconds - this.previousSeconds;
		if (!this.hasPrevious || elapsed < 0.0F || elapsed > 0.5F) {
			this.cameraVelocity.zero();
			return;
		}

		if (elapsed > 1.0E-4F) {
			Vec3 moved = camera.subtract(this.previousPosition).scale(1.0 / elapsed);
			float blend = Math.min(elapsed * 10.0F, 1.0F);
			this.cameraVelocity.lerp(new Vector3f(Mth.clamp((float) moved.x, -40.0F, 40.0F), Mth.clamp((float) moved.y, -40.0F, 40.0F),
					Mth.clamp((float) moved.z, -40.0F, 40.0F)), blend);
		}

		// The factors match the horizontal velocities used in precipitation.vsh.
		double windX = weather.get(Signal.WIND_X) * weather.get(Signal.WIND_SPEED) * elapsed;
		double windZ = weather.get(Signal.WIND_Z) * weather.get(Signal.WIND_SPEED) * elapsed;
		this.rainDriftX = WindSimulator.wrap(this.rainDriftX + windX * 0.55);
		this.rainDriftZ = WindSimulator.wrap(this.rainDriftZ + windZ * 0.55);
		this.snowDriftX = WindSimulator.wrap(this.snowDriftX + windX * 0.85);
		this.snowDriftZ = WindSimulator.wrap(this.snowDriftZ + windZ * 0.85);
	}

	private void finishFrame(FrameContext frame) {
		this.previousViewProjection.set(this.viewProjection);
		this.previousPosition = frame.position();
		this.previousSeconds = StratusClient.get().simulator().seconds(frame.partialTick());
		this.hasPrevious = true;
		this.frameIndex++;
	}

	private static float smoothstep(float start, float end, float value) {
		float t = Mth.clamp((value - start) / (end - start), 0.0F, 1.0F);
		return t * t * (3.0F - 2.0F * t);
	}

	@Override
	public void close() {
		this.buffer.close();
	}

	/** Light directions and colours derived from the same environment attributes that drive the vanilla sky. */
	private record Sky(Vector3f direction, float directStrength, Vector3f lightColor, float daylight, Vector3f zenith, Vector3f horizon) {
		static Sky sample(FrameContext frame) {
			EnvironmentAttributeProbe probe = frame.camera().attributeProbe();
			float partial = frame.partialTick();
			float sunAngle = probe.getValue(EnvironmentAttributes.SUN_ANGLE, partial) * Mth.DEG_TO_RAD;
			// The sky renderer rotates "up" by the sun angle around the north-south axis.
			Vector3f direction = new Vector3f(-Mth.sin(sunAngle), Mth.cos(sunAngle), 0.0F);
			float sunHeight = direction.y;
			float daylight = smoothstep(-0.10F, 0.22F, sunHeight);
			float strength;
			Vector3f color;
			if (sunHeight > -0.06F) {
				strength = smoothstep(-0.06F, 0.10F, sunHeight);
				color = new Vector3f(1.0F, 0.52F, 0.26F).lerp(new Vector3f(1.0F, 0.95F, 0.86F), smoothstep(0.02F, 0.42F, sunHeight));
			} else {
				direction.negate();
				strength = 0.16F * smoothstep(0.06F, 0.22F, -sunHeight);
				color = new Vector3f(0.55F, 0.68F, 1.0F);
			}

			// Slight tilt: a sun path exactly in the x-y plane would align shafts with the block grid.
			direction.z = 0.18F;
			direction.normalize();
			Vector3f zenith = ARGB.vector3fFromRGB24(
					StratusClient.get().simulator().overcastTone(probe.getValue(EnvironmentAttributes.SKY_COLOR, partial)));
			Vector3f horizon = new Vector3f(frame.fogColor().x(), frame.fogColor().y(), frame.fogColor().z());
			return new Sky(direction, strength, color, daylight, zenith, horizon);
		}
	}
}
