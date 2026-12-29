package dev.hearthwild.mixin;

import net.minecraft.world.level.block.LeavesBlock;
import net.minecraft.world.level.block.state.BlockState;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/** Lets daylight through the thin outer foliage of a crown, so large trees cast dappled shade instead of darkness. */
@Mixin(LeavesBlock.class)
abstract class LeavesBlockMixin {
	@Inject(method = "getLightBlock", at = @At("HEAD"), cancellable = true)
	private void hearthwild$thinCanopy(BlockState state, CallbackInfoReturnable<Integer> cir) {
		if (state.getValue(LeavesBlock.DISTANCE) > 2) {
			cir.setReturnValue(0);
		}
	}
}
