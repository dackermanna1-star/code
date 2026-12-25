package dev.fullstop.mixin;

import dev.fullstop.TimeStop;
import net.minecraft.world.TickRateManager;
import net.minecraft.world.entity.Entity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/** Vanilla already knows how to not tick an entity (/tick freeze), on both sides. The Comma simply agrees with it locally. */
@Mixin(TickRateManager.class)
abstract class TickRateManagerMixin {
	@Inject(method = "isEntityFrozen", at = @At("HEAD"), cancellable = true)
	private void fullstop$pause(Entity entity, CallbackInfoReturnable<Boolean> cir) {
		if (TimeStop.isFrozen(entity)) cir.setReturnValue(true);
	}
}
