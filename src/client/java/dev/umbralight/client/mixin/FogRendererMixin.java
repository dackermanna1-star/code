package dev.umbralight.client.mixin;

import com.llamalad7.mixinextras.injector.ModifyReturnValue;
import net.minecraft.client.Camera;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.fog.FogRenderer;
import net.minecraft.world.level.material.FogType;
import org.joml.Vector4f;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

import dev.umbralight.client.engine.LightingEngine;

/** Haze and water only have the colour that light gives them, so they darken with the sky. */
@Mixin(FogRenderer.class)
abstract class FogRendererMixin {
	@ModifyReturnValue(method = "computeFogColor", at = @At("RETURN"))
	private Vector4f umbralight$darken(Vector4f color, Camera camera, float partialTick, ClientLevel level, int renderDistance, float darkenWorld) {
		LightingEngine engine = LightingEngine.get();
		FogType type = camera.getFluidInCamera();
		float light = switch (type) {
			case NONE, ATMOSPHERIC, POWDER_SNOW -> engine.atmosphere();
			case WATER -> engine.waterLight();
			default -> 1.0F;
		};
		return light == 1.0F ? color : new Vector4f(color.x * light, color.y * light, color.z * light, color.w);
	}
}
