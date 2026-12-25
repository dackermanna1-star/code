package dev.fullstop.test.mixin;

import dev.fullstop.test.Pace;
import net.minecraft.server.MinecraftServer;
import net.minecraft.util.Util;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * The client test harness runs server ticks in step with client frames. On a machine without a GPU the server is
 * therefore always "behind", and a server that is behind never loads chunks. Give it a fixed slice of time instead.
 */
@Mixin(MinecraftServer.class)
abstract class MinecraftServerMixin {
	@Unique
	private long sliceStart;

	@Inject(method = "waitUntilNextTick", at = @At("HEAD"))
	private void beginSlice(CallbackInfo ci) {
		this.sliceStart = Util.getNanos();
	}

	@Inject(method = "haveTime", at = @At("RETURN"), cancellable = true)
	private void allowSlice(CallbackInfoReturnable<Boolean> cir) {
		if (Util.getNanos() - this.sliceStart < Pace.slice) cir.setReturnValue(true);
	}
}
