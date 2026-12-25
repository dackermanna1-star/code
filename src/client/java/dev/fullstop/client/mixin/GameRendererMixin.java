package dev.fullstop.client.mixin;

import dev.fullstop.client.vfx.CameraFx;
import dev.fullstop.client.vfx.PostFx;
import net.minecraft.client.Camera;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.renderer.GameRenderer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(GameRenderer.class)
abstract class GameRendererMixin {
	@Inject(method = "getFov", at = @At("RETURN"), cancellable = true)
	private void fullstop$kick(Camera camera, float partial, boolean world, CallbackInfoReturnable<Float> cir) {
		if (world) cir.setReturnValue(CameraFx.fov(cir.getReturnValueF()));
	}

	@Inject(method = "renderLevel", at = @At("TAIL"))
	private void fullstop$screenEffects(DeltaTracker delta, CallbackInfo ci) {
		PostFx.screen();
	}
}
