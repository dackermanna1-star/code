package net.alicemod.mixin;

import net.alicemod.world.AliceEvents;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.stats.Stat;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(ServerPlayer.class)
abstract class ServerPlayerMixin {
	@Inject(method = "awardStat(Lnet/minecraft/stats/Stat;I)V", at = @At("TAIL"))
	private void alice$noticeStat(Stat<?> stat, int amount, CallbackInfo info) {
		AliceEvents.onStat((ServerPlayer) (Object) this, stat, amount);
	}
}
