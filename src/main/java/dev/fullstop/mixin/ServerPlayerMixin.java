package dev.fullstop.mixin;

import dev.fullstop.Hero;
import dev.fullstop.HeroServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.tags.DamageTypeTags;
import net.minecraft.world.damagesource.DamageSource;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(ServerPlayer.class)
abstract class ServerPlayerMixin {
	/** /kill and the void still work. Nothing else does. */
	@Inject(method = "hurtServer", at = @At("HEAD"), cancellable = true)
	private void fullstop$shrugOff(ServerLevel level, DamageSource source, float amount, CallbackInfoReturnable<Boolean> cir) {
		ServerPlayer self = (ServerPlayer) (Object) this;
		if (Hero.is(self) && !source.is(DamageTypeTags.BYPASSES_INVULNERABILITY) && HeroServer.shrugOff(self, source)) cir.setReturnValue(false);
	}
}
