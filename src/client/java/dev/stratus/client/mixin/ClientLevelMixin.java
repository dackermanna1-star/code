package dev.stratus.client.mixin;

import dev.stratus.client.StratusClient;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.block.state.BlockState;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(ClientLevel.class)
abstract class ClientLevelMixin {
	@Inject(method = "sendBlockUpdated", at = @At("HEAD"))
	private void stratus$updateSurfaceMap(BlockPos pos, BlockState oldState, BlockState newState, int flags, CallbackInfo ci) {
		StratusClient.get().onBlockChanged((ClientLevel) (Object) this, pos, oldState.getLightEmission() != newState.getLightEmission());
	}
}
