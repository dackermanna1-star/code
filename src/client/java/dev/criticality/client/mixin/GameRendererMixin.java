package dev.criticality.client.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import com.mojang.blaze3d.buffers.GpuBufferSlice;
import com.mojang.blaze3d.resource.GraphicsResourceAllocator;
import com.mojang.blaze3d.vertex.PoseStack;
import dev.criticality.client.CriticalityClient;
import net.minecraft.client.Camera;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.renderer.GameRenderer;
import net.minecraft.client.renderer.LevelRenderer;
import org.joml.Matrix4f;
import org.joml.Vector4f;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * The two places where the mod touches Minecraft's rendering. Fabric's world render events end before particles, clouds
 * and weather are drawn, which would put all of them on top of the mushroom cloud.
 */
@Mixin(GameRenderer.class)
abstract class GameRendererMixin {
	@WrapOperation(method = "renderLevel", at = @At(value = "INVOKE",
			target = "Lnet/minecraft/client/renderer/LevelRenderer;renderLevel(Lcom/mojang/blaze3d/resource/GraphicsResourceAllocator;Lnet/minecraft/client/DeltaTracker;ZLnet/minecraft/client/Camera;Lorg/joml/Matrix4f;Lorg/joml/Matrix4f;Lorg/joml/Matrix4f;Lcom/mojang/blaze3d/buffers/GpuBufferSlice;Lorg/joml/Vector4f;Z)V"))
	private void criticality$renderDetonations(LevelRenderer renderer, GraphicsResourceAllocator allocator, DeltaTracker deltaTracker, boolean outline, Camera camera,
			Matrix4f view, Matrix4f projection, Matrix4f cullingProjection, GpuBufferSlice fog, Vector4f fogColor, boolean sky, Operation<Void> original) {
		original.call(renderer, allocator, deltaTracker, outline, camera, view, projection, cullingProjection, fog, fogColor, sky);
		CriticalityClient.renderDetonations(projection, view, camera, fogColor, deltaTracker.getGameTimeDeltaPartialTick(false));
	}

	// RETURN rather than TAIL: the method leaves early whenever the player is not being hurt.
	@Inject(method = "bobHurt", at = @At("RETURN"))
	private void criticality$shakeCamera(PoseStack poseStack, float partialTick, CallbackInfo ci) {
		CriticalityClient.shakeCamera(poseStack, partialTick);
	}
}
