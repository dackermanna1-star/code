package dev.umbralight.client.engine;

import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.client.renderer.GameRenderer;
import net.minecraft.core.BlockPos;
import net.minecraft.util.Mth;
import net.minecraft.world.attribute.EnvironmentAttributes;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.level.MoonPhase;
import net.minecraft.world.level.dimension.DimensionType;

import dev.umbralight.client.compat.StratusCompat;
import dev.umbralight.client.mixin.ClientLevelAccessor;

/**
 * Everything {@link SkyModel} needs to know about the world and the player at one moment.
 *
 * @param sky what lights the world from above
 * @param sunAngle degrees, 0 at noon
 * @param moonBrightness 0 at new moon, 1 at full moon
 * @param skyColor packed colour and
 * @param skyFactor strength of dimension sky light other than sun and moon
 * @param fogColor packed colour of the haze, used to tint dimension ambient light
 * @param flash lightning, 0 to 1
 * @param skyLevel sky light level at the camera, 0 to 1
 * @param blockLevel block light level at the camera, 0 to 1
 * @param brightness position of vanilla's brightness slider, 0 to 1
 */
record SkyConditions(Sky sky, float sunAngle, float moonAngle, float moonBrightness, float rain, float thunder, int skyColor, float skyFactor,
		float ambientLight, int fogColor, float flash, float nightVision, float darkness, float skyLevel, float blockLevel, float brightness) {
	enum Sky {
		/** Sun, moon and stars, as in the Overworld. */
		CELESTIAL,
		/** Uniform glow, as in the End. */
		GLOW,
		NONE
	}

	static SkyConditions read(ClientLevel level, Camera camera, LocalPlayer player, float partialTick) {
		Minecraft minecraft = Minecraft.getInstance();
		DimensionType dimension = level.dimensionType();
		var attributes = camera.attributeProbe();
		Sky sky = !dimension.hasSkyLight() ? Sky.NONE : dimension.skybox() == DimensionType.Skybox.OVERWORLD ? Sky.CELESTIAL : Sky.GLOW;
		MoonPhase phase = attributes.getValue(EnvironmentAttributes.MOON_PHASE, partialTick);
		int flash = ((ClientLevelAccessor) level).umbralight$getSkyFlashTime();
		boolean flashing = flash > 0 && !minecraft.options.hideLightningFlash().get();
		return new SkyConditions(
			sky,
			attributes.getValue(EnvironmentAttributes.SUN_ANGLE, partialTick),
			attributes.getValue(EnvironmentAttributes.MOON_ANGLE, partialTick),
			DimensionType.MOON_BRIGHTNESS_PER_PHASE[phase.index()],
			StratusCompat.rain(level, partialTick), StratusCompat.thunder(level, partialTick),
			attributes.getValue(EnvironmentAttributes.SKY_LIGHT_COLOR, partialTick),
			attributes.getValue(EnvironmentAttributes.SKY_LIGHT_FACTOR, partialTick),
			dimension.ambientLight(),
			attributes.getValue(EnvironmentAttributes.FOG_COLOR, partialTick),
			Math.max(flashing ? Math.min(1.0F, flash * 0.5F) : 0.0F, StratusCompat.skyFlash(level)),
			nightVision(player, partialTick),
			darkness(player, partialTick, minecraft.options.darknessEffectScale().get().floatValue()),
			brightness(level, LightLayer.SKY, camera, player),
			brightness(level, LightLayer.BLOCK, camera, player),
			minecraft.options.gamma().get().floatValue()
		);
	}

	/** The brighter of camera and player, because a third-person camera can touch a wall, where the level is zero. */
	private static float brightness(ClientLevel level, LightLayer layer, Camera camera, LocalPlayer player) {
		int atCamera = level.getBrightness(layer, camera.blockPosition());
		int atPlayer = level.getBrightness(layer, BlockPos.containing(player.getEyePosition()));
		return Math.max(atCamera, atPlayer) / 15.0F;
	}

	private static float nightVision(LocalPlayer player, float partialTick) {
		if (player.hasEffect(MobEffects.NIGHT_VISION)) {
			return GameRenderer.getNightVisionScale(player, partialTick);
		}
		return player.hasEffect(MobEffects.CONDUIT_POWER) ? player.getWaterVision() : 0.0F;
	}

	private static float darkness(LocalPlayer player, float partialTick, float scale) {
		float strength = player.getEffectBlendFactor(MobEffects.DARKNESS, partialTick) * scale;
		float pulse = Math.max(0.0F, Mth.cos((player.tickCount - partialTick) * Mth.PI * 0.025F));
		return Mth.clamp(strength * (0.55F + 0.45F * pulse), 0.0F, 0.98F);
	}
}
