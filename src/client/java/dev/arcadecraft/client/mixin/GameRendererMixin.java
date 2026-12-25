package dev.arcadecraft.client.mixin;

import com.mojang.blaze3d.vertex.PoseStack;
import dev.arcadecraft.client.camera.FocusCamera;
import dev.arcadecraft.client.game.ClientSessions;
import net.minecraft.client.Camera;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.renderer.GameRenderer;
import org.joml.Matrix4f;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/** Runs game simulations once per rendered frame and adapts the view while a machine has the focus. */
@Mixin(GameRenderer.class)
abstract class GameRendererMixin {
	@Inject(method = "renderLevel", at = @At("HEAD"))
	private void arcadecraft$advanceGames(DeltaTracker deltaTracker, CallbackInfo info) {
		ClientSessions.advanceFrame();
	}

	@Inject(method = "getFov", at = @At("RETURN"), cancellable = true)
	private void arcadecraft$focusFov(Camera camera, float partialTick, boolean useSetting, CallbackInfoReturnable<Float> info) {
		if (FocusCamera.active()) {
			info.setReturnValue(FocusCamera.blendFov(info.getReturnValueF()));
		}
	}

	@Inject(method = "shouldRenderBlockOutline", at = @At("HEAD"), cancellable = true)
	private void arcadecraft$hideOutline(CallbackInfoReturnable<Boolean> info) {
		if (FocusCamera.active()) {
			info.setReturnValue(false);
		}
	}

	@Inject(method = "renderItemInHand", at = @At("HEAD"), cancellable = true)
	private void arcadecraft$hideHand(float partialTick, boolean sleeping, Matrix4f matrix, CallbackInfo info) {
		if (FocusCamera.active()) {
			info.cancel();
		}
	}

	@Inject(method = "bobView", at = @At("HEAD"), cancellable = true)
	private void arcadecraft$steadyView(PoseStack poseStack, float partialTick, CallbackInfo info) {
		if (FocusCamera.active()) {
			info.cancel();
		}
	}
}
