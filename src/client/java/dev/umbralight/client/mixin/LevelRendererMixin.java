package dev.umbralight.client.mixin;

import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.util.ARGB;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyArg;

import dev.umbralight.client.engine.LightingEngine;

/** Clouds have no light source of their own at night. */
@Mixin(LevelRenderer.class)
abstract class LevelRendererMixin {
	@ModifyArg(
		method = "renderLevel",
		at = @At(
			value = "INVOKE",
			target = "Lnet/minecraft/client/renderer/LevelRenderer;addCloudsPass(Lcom/mojang/blaze3d/framegraph/FrameGraphBuilder;Lnet/minecraft/client/CloudStatus;Lnet/minecraft/world/phys/Vec3;JFIF)V"
		),
		index = 5
	)
	private int umbralight$darkenClouds(int color) {
		float light = LightingEngine.get().atmosphere();
		return light == 1.0F ? color : ARGB.scaleRGB(color, light);
	}
}
