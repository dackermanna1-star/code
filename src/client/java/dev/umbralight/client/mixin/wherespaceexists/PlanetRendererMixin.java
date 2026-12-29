package dev.umbralight.client.mixin.wherespaceexists;

import org.joml.Vector3f;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;

import com.llamalad7.mixinextras.injector.ModifyReturnValue;

import dev.umbralight.client.engine.LightingEngine;

/** The mod Where Space Exists draws the land beyond the loaded chunks. At night it has to be as dark as the chunks. */
@Pseudo
@Mixin(targets = "dev.wherespaceexists.client.planet.PlanetRenderer", remap = false)
abstract class PlanetRendererMixin {
	@ModifyReturnValue(method = "skyLight", at = @At("RETURN"), remap = false)
	private static Vector3f umbralight$darken(Vector3f light) {
		return new Vector3f(light).mul(LightingEngine.get().distantLight());
	}
}
