package net.alicemod.client.mixin;

import net.alicemod.client.camera.ConversationCamera;
import net.minecraft.client.player.AbstractClientPlayer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/** Lets the view close in a little during a conversation. */
@Mixin(AbstractClientPlayer.class)
abstract class AbstractClientPlayerMixin {
	@Inject(method = "getFieldOfViewModifier", at = @At("RETURN"), cancellable = true)
	private void alice$closeIn(boolean firstPerson, float effectScale, CallbackInfoReturnable<Float> cir) {
		float zoom = ConversationCamera.INSTANCE.zoom(effectScale);
		if (zoom != 1.0f) {
			cir.setReturnValue(cir.getReturnValue() * zoom);
		}
	}
}
