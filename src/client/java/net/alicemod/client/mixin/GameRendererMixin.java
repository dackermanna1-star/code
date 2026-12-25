package net.alicemod.client.mixin;

import net.alicemod.client.ui.DialogueScreen;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.GameRenderer;
import org.joml.Matrix4f;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** The player lowers their hands to talk. */
@Mixin(GameRenderer.class)
abstract class GameRendererMixin {
	@Shadow
	@Final
	private Minecraft minecraft;

	@Inject(method = "renderItemInHand", at = @At("HEAD"), cancellable = true)
	private void alice$lowerHands(float partialTick, boolean sleeping, Matrix4f projection, CallbackInfo info) {
		if (this.minecraft.screen instanceof DialogueScreen) {
			info.cancel();
		}
	}
}
