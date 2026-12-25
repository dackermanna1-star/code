package dev.fullstop.mixin;

import dev.fullstop.Hero;
import dev.fullstop.HeroServer;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.player.Player;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(Player.class)
abstract class PlayerMixin {
	/** Bare-handed hero attacks skip damage maths entirely. */
	@Inject(method = "attack", at = @At("HEAD"), cancellable = true)
	private void fullstop$onePunch(Entity target, CallbackInfo ci) {
		Player self = (Player) (Object) this;
		if (!Hero.is(self) || !self.getMainHandItem().isEmpty() || !target.isAttackable()) return;
		if (self instanceof ServerPlayer sp) HeroServer.jab(sp, target);
		ci.cancel();
	}
}
