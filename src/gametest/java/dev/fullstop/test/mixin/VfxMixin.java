package dev.fullstop.test.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import dev.fullstop.client.vfx.Vfx;
import java.util.Arrays;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Reports what the effects cost the CPU each frame, leaving out the draw calls (which a software renderer executes on the spot). */
@Mixin(Vfx.class)
abstract class VfxMixin {
	@Unique
	private static long start, drawing;
	@Unique
	private static int frames, most;
	@Unique
	private static final long[] SAMPLES = new long[60];

	@Inject(method = "render", at = @At("HEAD"))
	private static void begin(CallbackInfo ci) {
		start = System.nanoTime();
		drawing = 0;
	}

	@WrapOperation(method = "render", at = @At(value = "INVOKE", target = "Ldev/fullstop/client/vfx/Vfx;draw(Lcom/mojang/blaze3d/vertex/MeshData;Lnet/minecraft/resources/Identifier;Lcom/mojang/blaze3d/buffers/GpuBufferSlice;Lcom/mojang/blaze3d/pipeline/RenderTarget;Lcom/mojang/blaze3d/textures/GpuTextureView;)V"))
	private static void skipDraw(com.mojang.blaze3d.vertex.MeshData mesh, net.minecraft.resources.Identifier texture, com.mojang.blaze3d.buffers.GpuBufferSlice transform,
			com.mojang.blaze3d.pipeline.RenderTarget main, com.mojang.blaze3d.textures.GpuTextureView depth, Operation<Void> original) {
		long t = System.nanoTime();
		original.call(mesh, texture, transform, main, depth);
		drawing += System.nanoTime() - t;
	}

	@Inject(method = "render", at = @At("TAIL"))
	private static void end(CallbackInfo ci) {
		SAMPLES[frames % 60] = System.nanoTime() - start - drawing;
		most = Math.max(most, Vfx.size());
		if (++frames % 60 == 0) {
			long[] sorted = SAMPLES.clone();
			Arrays.sort(sorted);
			System.out.printf("[fullstop-test] effects: %.2f ms median, %.2f ms 95th percentile, up to %d elements%n", sorted[30] / 1e6, sorted[57] / 1e6, most);
			most = 0;
		}
	}
}
