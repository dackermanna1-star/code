package net.alicemod.mixin;

import net.alicemod.brain.AliceBrain;
import net.alicemod.util.Names;
import net.alicemod.world.AliceManager;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.TamableAnimal;
import net.minecraft.world.entity.player.Player;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(TamableAnimal.class)
abstract class TamableAnimalMixin {
	@Inject(method = "tame", at = @At("TAIL"))
	private void alice$noticeTaming(Player player, CallbackInfo info) {
		if (player instanceof ServerPlayer serverPlayer) {
			AliceBrain brain = AliceManager.of(serverPlayer.level().getServer()).brain();
			if (brain != null) {
				brain.noticing().onTamed(serverPlayer, Names.of(((TamableAnimal) (Object) this).getType()));
			}
		}
	}
}
