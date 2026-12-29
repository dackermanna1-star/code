package dev.stratus.client.mixin;

import com.mojang.blaze3d.buffers.GpuBufferSlice;
import com.mojang.blaze3d.framegraph.FrameGraphBuilder;
import com.mojang.blaze3d.framegraph.FramePass;
import com.mojang.blaze3d.resource.GraphicsResourceAllocator;
import dev.stratus.client.StratusClient;
import net.minecraft.client.Camera;
import net.minecraft.client.CloudStatus;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.client.renderer.LevelTargetBundle;
import net.minecraft.client.renderer.state.CameraRenderState;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix4f;
import org.joml.Vector4f;
import org.jspecify.annotations.Nullable;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(LevelRenderer.class)
abstract class LevelRendererMixin {
	@Shadow
	@Final
	private LevelTargetBundle targets;

	@Shadow
	private @Nullable ClientLevel level;

	@Inject(method = "renderLevel", at = @At("HEAD"))
	private void stratus$beginFrame(GraphicsResourceAllocator allocator, DeltaTracker deltaTracker, boolean renderOutline, Camera camera, Matrix4f view,
			Matrix4f projection, Matrix4f cullProjection, GpuBufferSlice fog, Vector4f fogColor, boolean renderSky, CallbackInfo ci) {
		if (this.level != null) {
			StratusClient.get().beginFrame(this.level, camera, view, projection, fogColor, deltaTracker.getGameTimeDeltaPartialTick(false));
		}
	}

	@Inject(method = "addCloudsPass", at = @At("HEAD"), cancellable = true)
	private void stratus$replaceClouds(FrameGraphBuilder builder, CloudStatus status, Vec3 camera, long gameTime, float partialTick, int color, float height,
			CallbackInfo ci) {
		StratusClient mod = StratusClient.get();
		if (this.level != null && mod.isActive(this.level) && mod.renderer().volumetricClouds()) {
			ci.cancel();
		}
	}

	/** After every vanilla world pass, including the Fabulous composite, but before debug gizmos and the hand. */
	@Inject(method = "addLateDebugPass", at = @At("HEAD"))
	private void stratus$addAtmospherePass(FrameGraphBuilder builder, CameraRenderState camera, GpuBufferSlice fog, Matrix4f view, CallbackInfo ci) {
		if (this.level != null && StratusClient.get().isActive(this.level)) {
			FramePass pass = builder.addPass("stratus_atmosphere");
			this.targets.main = pass.readsAndWrites(this.targets.main);
			pass.executes(() -> StratusClient.get().renderer().renderOverlays());
		}
	}
}
