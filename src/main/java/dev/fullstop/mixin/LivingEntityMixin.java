package dev.fullstop.mixin;

import dev.fullstop.Hero;
import dev.fullstop.TimeStop;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.level.material.FluidState;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(LivingEntity.class)
abstract class LivingEntityMixin {
	/** At a dead sprint, water (or lava) is just a slightly noisy floor. */
	@Inject(method = "canStandOnFluid", at = @At("HEAD"), cancellable = true)
	private void fullstop$runOnWater(FluidState fluid, CallbackInfoReturnable<Boolean> cir) {
		LivingEntity self = (LivingEntity) (Object) this;
		if (self.isSprinting() && !self.isShiftKeyDown() && Hero.is(self)) cir.setReturnValue(true);
	}

	/** Players inside someone else's Comma cannot act either. */
	@Inject(method = "isImmobile", at = @At("HEAD"), cancellable = true)
	private void fullstop$frozenInTime(CallbackInfoReturnable<Boolean> cir) {
		if (TimeStop.isFrozen((LivingEntity) (Object) this)) cir.setReturnValue(true);
	}
}
