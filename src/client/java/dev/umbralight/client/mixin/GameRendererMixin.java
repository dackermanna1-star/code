package dev.umbralight.client.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import com.mojang.blaze3d.buffers.GpuBufferSlice;
import com.mojang.blaze3d.resource.GraphicsResourceAllocator;
import net.minecraft.client.Camera;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.GameRenderer;
import net.minecraft.client.renderer.LevelRenderer;
import org.joml.Matrix4f;
import org.joml.Vector4f;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import dev.umbralight.client.engine.LightingEngine;

/** Tells the engine when a frame of the world begins, when the world is finished and when the hand is finished. */
@Mixin(GameRenderer.class)
abstract class GameRendererMixin {
	@Shadow
	@Final
	private Minecraft minecraft;
	@Shadow
	@Final
	private Camera mainCamera;

	@Inject(method = "renderLevel", at = @At("HEAD"))
	private void umbralight$beginFrame(DeltaTracker deltaTracker, CallbackInfo ci) {
		LightingEngine.get().beginFrame(this.minecraft, this.mainCamera, deltaTracker);
	}

	@WrapOperation(
		method = "renderLevel",
		at = @At(
			value = "INVOKE",
			target = "Lnet/minecraft/client/renderer/LevelRenderer;renderLevel(Lcom/mojang/blaze3d/resource/GraphicsResourceAllocator;Lnet/minecraft/client/DeltaTracker;ZLnet/minecraft/client/Camera;Lorg/joml/Matrix4f;Lorg/joml/Matrix4f;Lorg/joml/Matrix4f;Lcom/mojang/blaze3d/buffers/GpuBufferSlice;Lorg/joml/Vector4f;Z)V"
		)
	)
	private void umbralight$afterWorld(LevelRenderer renderer, GraphicsResourceAllocator allocator, DeltaTracker deltaTracker, boolean outline, Camera camera,
			Matrix4f view, Matrix4f projection, Matrix4f cullingProjection, GpuBufferSlice fog, Vector4f fogColor, boolean sky, Operation<Void> original) {
		original.call(renderer, allocator, deltaTracker, outline, camera, view, projection, cullingProjection, fog, fogColor, sky);
		LightingEngine.get().afterWorld(this.minecraft, view, projection);
	}

	@Inject(method = "renderLevel", at = @At("RETURN"))
	private void umbralight$endFrame(DeltaTracker deltaTracker, CallbackInfo ci) {
		LightingEngine.get().endFrame();
	}
}
