package dev.wherespaceexists.client.mixin;

import com.llamalad7.mixinextras.sugar.Local;
import dev.wherespaceexists.client.planet.PlanetRenderer;
import net.minecraft.client.Camera;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.fog.FogData;
import net.minecraft.client.renderer.fog.FogRenderer;
import org.joml.Vector3f;
import org.joml.Vector4f;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/** Vanilla fog exists to hide the edge of the world. There is no edge any more, so only natural haze is left. */
@Mixin(FogRenderer.class)
abstract class FogRendererMixin {
	@Inject(method = "setupFog", at = @At(value = "INVOKE", target = "Lcom/mojang/blaze3d/systems/RenderSystem;getDevice()Lcom/mojang/blaze3d/systems/GpuDevice;"))
	private void wherespaceexists$openTheHorizon(Camera camera, int renderDistance, DeltaTracker delta, float darken, ClientLevel level,
			CallbackInfoReturnable<Vector4f> cir, @Local Vector4f color, @Local FogData fog) {
		PlanetRenderer planet = PlanetRenderer.get();
		if (!planet.isActive(level, camera)) {
			return;
		}
		Vector3f horizon = planet.horizonColor(level, camera, delta.getGameTimeDeltaPartialTick(false));
		color.set(horizon.x, horizon.y, horizon.z, 1.0F);
		fog.environmentalStart = 0.0F;
		fog.environmentalEnd = planet.hazeDistance(camera.position().y);
		fog.renderDistanceStart = Float.MAX_VALUE;
		fog.renderDistanceEnd = Float.MAX_VALUE;
	}
}
