package dev.crumplezone.client.mixin;

import com.mojang.blaze3d.vertex.PoseStack;
import dev.crumplezone.world.CarEntity;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.client.renderer.ItemInHandRenderer;
import net.minecraft.client.renderer.SubmitNodeCollector;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Both hands on the wheel. */
@Mixin(ItemInHandRenderer.class)
abstract class ItemInHandRendererMixin {
	@Inject(method = "renderHandsWithItems", at = @At("HEAD"), cancellable = true)
	private void crumplezone$driving(float partial, PoseStack poses, SubmitNodeCollector out, LocalPlayer player, int light, CallbackInfo ci) {
		if (player.getVehicle() instanceof CarEntity car && car.seatOf(player) == 0) {
			ci.cancel();
		}
	}
}
