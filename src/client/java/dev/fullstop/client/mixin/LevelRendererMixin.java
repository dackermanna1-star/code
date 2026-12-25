package dev.fullstop.client.mixin;

import com.mojang.blaze3d.buffers.GpuBufferSlice;
import com.mojang.blaze3d.resource.GraphicsResourceAllocator;
import dev.fullstop.TimeStop;
import dev.fullstop.client.render.HeroLook;
import dev.fullstop.client.vfx.Frame;
import dev.fullstop.client.vfx.PostFx;
import net.minecraft.client.Camera;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.world.entity.Entity;
import org.joml.Matrix4f;
import org.joml.Vector4f;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.ModifyVariable;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(LevelRenderer.class)
abstract class LevelRendererMixin {
	@Inject(method = "renderLevel", at = @At("HEAD"))
	private void fullstop$begin(GraphicsResourceAllocator pool, DeltaTracker delta, boolean outline, Camera camera, Matrix4f view, Matrix4f projection, Matrix4f culling, GpuBufferSlice fog, Vector4f fogColor, boolean thin, CallbackInfo ci) {
		HeroLook.inWorld = true;
		Frame.begin(delta);
	}

	@Inject(method = "renderLevel", at = @At("RETURN"))
	private void fullstop$effects(GraphicsResourceAllocator pool, DeltaTracker delta, boolean outline, Camera camera, Matrix4f view, Matrix4f projection, Matrix4f culling, GpuBufferSlice fog, Vector4f fogColor, boolean thin, CallbackInfo ci) {
		HeroLook.inWorld = false;
		PostFx.world(view, projection, camera);
	}

	/** A paused creature must also stop sliding between its last two positions. */
	@ModifyVariable(method = "extractEntity", at = @At("HEAD"), argsOnly = true)
	private float fullstop$holdStill(float partial, Entity entity) {
		return TimeStop.isFrozen(entity) ? 1 : partial;
	}
}
