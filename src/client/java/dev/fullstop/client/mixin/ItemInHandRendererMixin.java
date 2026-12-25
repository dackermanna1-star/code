package dev.fullstop.client.mixin;

import com.mojang.blaze3d.vertex.PoseStack;
import dev.fullstop.client.render.FirstPerson;
import dev.fullstop.client.vfx.CameraFx;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.client.renderer.ItemInHandRenderer;
import net.minecraft.client.renderer.SubmitNodeCollector;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(ItemInHandRenderer.class)
abstract class ItemInHandRendererMixin {
	@Inject(method = "renderHandsWithItems", at = @At("HEAD"), cancellable = true)
	private void fullstop$fists(float partial, PoseStack pose, SubmitNodeCollector out, LocalPlayer player, int light, CallbackInfo ci) {
		if (CameraFx.cinematic(partial)) {
			ci.cancel();
			return;
		}
		if (!FirstPerson.render(pose, out, player, partial, light)) return;
		Minecraft.getInstance().gameRenderer.getFeatureRenderDispatcher().renderAllFeatures();
		Minecraft.getInstance().renderBuffers().bufferSource().endBatch();
		ci.cancel();
	}
}
