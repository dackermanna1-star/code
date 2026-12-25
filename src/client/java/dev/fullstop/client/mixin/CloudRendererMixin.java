package dev.fullstop.client.mixin;

import com.llamalad7.mixinextras.sugar.Local;
import dev.fullstop.client.vfx.CloudHole;
import net.minecraft.client.CloudStatus;
import net.minecraft.client.renderer.CloudRenderer;
import net.minecraft.world.phys.Vec3;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.ModifyVariable;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(CloudRenderer.class)
abstract class CloudRendererMixin {
	@Shadow
	private CloudRenderer.TextureData texture;

	@Inject(method = "render", at = @At("HEAD"))
	private void fullstop$prepare(int color, CloudStatus status, float height, Vec3 camera, long time, float partial, CallbackInfo ci) {
		if (this.texture != null) CloudHole.prepare(camera, time, partial, this.texture.width());
	}

	@Inject(method = "tryBuildCell", at = @At("HEAD"), cancellable = true)
	private void fullstop$punchThrough(CallbackInfo ci, @Local(argsOnly = true, ordinal = 2) int x, @Local(argsOnly = true, ordinal = 4) int z) {
		if (CloudHole.open(x, z)) ci.cancel();
	}

	@ModifyVariable(method = "buildExtrudedCell", at = @At("HEAD"), argsOnly = true)
	private long fullstop$cutEdges(long cell, @Local(argsOnly = true, ordinal = 0) int x, @Local(argsOnly = true, ordinal = 1) int z) {
		return CloudHole.walls(cell, x, z);
	}
}
