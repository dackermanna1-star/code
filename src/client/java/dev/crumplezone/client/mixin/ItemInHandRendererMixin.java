package dev.crumplezone.client.mixin;

import com.mojang.blaze3d.vertex.PoseStack;
import dev.crumplezone.entity.CarEntity;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.client.renderer.ItemInHandRenderer;
import net.minecraft.client.renderer.SubmitNodeCollector;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(ItemInHandRenderer.class)
abstract class ItemInHandRendererMixin {
	/** The driver's hands are busy. */
	@Inject(method = "renderHandsWithItems", at = @At("HEAD"), cancellable = true)
	private void crumplezone$handsOnTheWheel(float partial, PoseStack stack, SubmitNodeCollector collector, LocalPlayer player, int light, CallbackInfo info) {
		if (player.getVehicle() instanceof CarEntity car && car.driver() == player) {
			info.cancel();
		}
	}
}
