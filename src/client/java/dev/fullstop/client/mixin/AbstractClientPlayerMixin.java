package dev.fullstop.client.mixin;

import dev.fullstop.Hero;
import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.util.Mth;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(AbstractClientPlayer.class)
abstract class AbstractClientPlayerMixin {
	/** Vanilla ties field of view to the speed attribute; at these speeds that would be a fisheye. */
	@Inject(method = "getFieldOfViewModifier", at = @At("RETURN"), cancellable = true)
	private void fullstop$sane(boolean firstPerson, float effectScale, CallbackInfoReturnable<Float> cir) {
		if (Hero.is((AbstractClientPlayer) (Object) this) && cir.getReturnValueF() > 1) {
			cir.setReturnValue(1 + 0.24F * (1 - (float) Math.exp(-(cir.getReturnValueF() - 1) * 1.1F)) * Mth.clamp(effectScale, 0, 1));
		}
	}
}
