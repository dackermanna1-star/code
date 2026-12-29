package dev.hearthwild.mixin;

import dev.hearthwild.block.Puddles;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Rain that reaches the ground can leave a puddle. Runs with vanilla's own snow and ice accumulation. */
@Mixin(ServerLevel.class)
abstract class ServerLevelMixin {
	@Inject(method = "tickPrecipitation", at = @At("TAIL"))
	private void hearthwild$puddles(BlockPos column, CallbackInfo ci) {
		Puddles.rainAt((ServerLevel) (Object) this, column);
	}
}
