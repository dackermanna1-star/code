package dev.crumplezone.client.mixin;

import com.mojang.blaze3d.vertex.PoseStack;
import dev.crumplezone.client.Riders;
import net.minecraft.client.renderer.entity.LivingEntityRenderer;
import net.minecraft.client.renderer.entity.state.LivingEntityRenderState;
import net.minecraft.world.entity.LivingEntity;
import org.joml.Quaternionf;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(LivingEntityRenderer.class)
abstract class LivingEntityRendererMixin {
	@Inject(method = "extractRenderState(Lnet/minecraft/world/entity/LivingEntity;Lnet/minecraft/client/renderer/entity/state/LivingEntityRenderState;F)V", at = @At("TAIL"))
	private void crumplezone$takeSeat(LivingEntity entity, LivingEntityRenderState state, float partial, CallbackInfo info) {
		Riders.seat(entity, state);
	}

	@Inject(method = "setupRotations", at = @At("HEAD"))
	private void crumplezone$lean(LivingEntityRenderState state, PoseStack stack, float body, float scale, CallbackInfo info) {
		Quaternionf lean = state.getData(Riders.LEAN);

		if (lean != null) {
			stack.mulPose(lean);
		}
	}
}
