package com.casinocraft.client.mixin;

import com.casinocraft.client.MachineCamera;
import com.llamalad7.mixinextras.injector.ModifyReturnValue;
import com.llamalad7.mixinextras.injector.v2.WrapWithCondition;
import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.Camera;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.client.renderer.GameRenderer;
import net.minecraft.client.renderer.ItemInHandRenderer;
import net.minecraft.client.renderer.SubmitNodeCollector;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

/** Field of view and hidden hands for {@link MachineCamera}. */
@Mixin(GameRenderer.class)
abstract class GameRendererMixin {
	@ModifyReturnValue(method = "getFov", at = @At("RETURN"))
	private float casinocraft$frameMachine(float fov, Camera camera, float partialTick, boolean useFovSetting) {
		return useFovSetting ? MachineCamera.fov(fov, partialTick) : fov;
	}

	@WrapWithCondition(
		method = "renderItemInHand",
		at = @At(value = "INVOKE", target = "Lnet/minecraft/client/renderer/ItemInHandRenderer;renderHandsWithItems(FLcom/mojang/blaze3d/vertex/PoseStack;Lnet/minecraft/client/renderer/SubmitNodeCollector;Lnet/minecraft/client/player/LocalPlayer;I)V")
	)
	private boolean casinocraft$hideHands(ItemInHandRenderer renderer, float partialTick, PoseStack poseStack, SubmitNodeCollector collector, LocalPlayer player, int light) {
		return !MachineCamera.isActive();
	}
}
