package net.alicemod.mixin;

import net.alicemod.brain.AliceBrain;
import net.alicemod.world.AliceManager;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.level.ServerExplosion;
import net.minecraft.world.phys.Vec3;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(ServerExplosion.class)
abstract class ServerExplosionMixin {
	@Shadow
	@Final
	private ServerLevel level;

	@Shadow
	@Final
	private Vec3 center;

	@Inject(method = "explode", at = @At("TAIL"))
	private void alice$noticeExplosion(CallbackInfoReturnable<Integer> info) {
		AliceBrain brain = AliceManager.of(this.level.getServer()).brain();
		if (brain != null && brain.level() == this.level) {
			brain.noticing().onNoise(BlockPos.containing(this.center), "explosion");
		}
	}
}
