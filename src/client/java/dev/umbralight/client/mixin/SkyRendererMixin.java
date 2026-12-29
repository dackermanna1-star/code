package dev.umbralight.client.mixin;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import net.minecraft.client.renderer.SkyRenderer;
import net.minecraft.world.level.MoonPhase;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import dev.umbralight.client.config.UmbraConfig;
import dev.umbralight.client.engine.LightingEngine;

/** Leans the path of sun, moon and stars so that it matches the direction light comes from. */
@Mixin(SkyRenderer.class)
abstract class SkyRendererMixin {
	@Inject(
		method = "renderSunMoonAndStars",
		at = @At(value = "INVOKE", target = "Lcom/mojang/blaze3d/vertex/PoseStack;pushPose()V", ordinal = 0, shift = At.Shift.AFTER)
	)
	private void umbralight$tilt(PoseStack poseStack, float sunAngle, float moonAngle, float starAngle, MoonPhase moonPhase, float rainBrightness,
			float starBrightness, CallbackInfo ci) {
		if (LightingEngine.get().isActive()) {
			poseStack.mulPose(Axis.XP.rotationDegrees(UmbraConfig.get().sunPathTilt));
		}
	}
}
