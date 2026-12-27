package dev.wherespaceexists.client.mixin;

import com.llamalad7.mixinextras.injector.wrapmethod.WrapMethod;
import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.mojang.blaze3d.buffers.GpuBufferSlice;
import com.mojang.blaze3d.framegraph.FrameGraphBuilder;
import com.mojang.blaze3d.framegraph.FramePass;
import com.mojang.blaze3d.resource.GraphicsResourceAllocator;
import dev.wherespaceexists.client.planet.PlanetRenderer;
import net.minecraft.client.Camera;
import net.minecraft.client.CloudStatus;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.client.renderer.LevelTargetBundle;
import net.minecraft.client.renderer.state.LevelRenderState;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix4f;
import org.joml.Vector4f;
import org.jspecify.annotations.Nullable;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(LevelRenderer.class)
abstract class LevelRendererMixin {
	@Shadow
	private @Nullable ClientLevel level;
	@Shadow
	@Final
	private LevelTargetBundle targets;
	@Shadow
	@Final
	private LevelRenderState levelRenderState;

	@Unique
	private boolean wherespaceexists$active;
	@Unique
	private final Matrix4f wherespaceexists$view = new Matrix4f();
	@Unique
	private final Matrix4f wherespaceexists$projection = new Matrix4f();
	@Unique
	private float wherespaceexists$partialTick;

	@Inject(method = "renderLevel", at = @At("HEAD"))
	private void wherespaceexists$begin(GraphicsResourceAllocator allocator, DeltaTracker delta, boolean outline, Camera camera, Matrix4f view,
			Matrix4f projection, Matrix4f cullProjection, GpuBufferSlice fog, Vector4f fogColor, boolean sky, CallbackInfo ci) {
		this.wherespaceexists$active = sky && PlanetRenderer.get().isActive(this.level, camera);
		this.wherespaceexists$view.set(view);
		this.wherespaceexists$projection.set(projection);
		this.wherespaceexists$partialTick = delta.getGameTimeDeltaPartialTick(false);
	}

	@WrapMethod(method = "addSkyPass")
	private void wherespaceexists$drawPlanet(FrameGraphBuilder graph, Camera camera, GpuBufferSlice fog, Operation<Void> original) {
		if (!this.wherespaceexists$active) {
			original.call(graph, camera, fog);
			return;
		}
		FramePass pass = graph.addPass("planet");
		this.targets.main = pass.readsAndWrites(this.targets.main);
		pass.executes(() -> PlanetRenderer.get().drawBackground(this.level, camera, this.wherespaceexists$view, this.wherespaceexists$projection,
				this.levelRenderState.skyRenderState, this.wherespaceexists$partialTick));
	}

	@WrapMethod(method = "addCloudsPass")
	private void wherespaceexists$replaceClouds(FrameGraphBuilder graph, CloudStatus status, Vec3 camera, long time, float partialTick, int color,
			float height, Operation<Void> original) {
		if (!this.wherespaceexists$active) {
			original.call(graph, status, camera, time, partialTick, color, height);
		}
	}

	@Inject(method = "renderLevel", at = @At(value = "INVOKE", target = "Lnet/minecraft/client/renderer/LevelRenderer;addLateDebugPass(Lcom/mojang/blaze3d/framegraph/FrameGraphBuilder;Lnet/minecraft/client/renderer/state/CameraRenderState;Lcom/mojang/blaze3d/buffers/GpuBufferSlice;Lorg/joml/Matrix4f;)V"))
	private void wherespaceexists$drawClouds(CallbackInfo ci, @com.llamalad7.mixinextras.sugar.Local FrameGraphBuilder graph) {
		if (this.wherespaceexists$active) {
			FramePass pass = graph.addPass("planet_foreground");
			this.targets.main = pass.readsAndWrites(this.targets.main);
			pass.executes(() -> PlanetRenderer.get().drawForeground());
		}
	}

	@Inject(method = "blockChanged", at = @At("HEAD"))
	private void wherespaceexists$rememberChange(BlockGetter blocks, BlockPos pos, BlockState before, BlockState after, int flags, CallbackInfo ci) {
		PlanetRenderer.get().chunkChanged(pos.getX() >> 4, pos.getZ() >> 4);
	}
}
