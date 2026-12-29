package dev.umbralight.client.mixin;

import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.LevelChunk;
import org.jspecify.annotations.Nullable;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

import dev.umbralight.client.engine.LightingEngine;

/** Reports block changes in the client's world, so that light is only recomputed where something happened. */
@Mixin(LevelChunk.class)
abstract class LevelChunkMixin {
	@Shadow
	@Final
	Level level;

	@Inject(method = "setBlockState", at = @At("RETURN"))
	private void umbralight$changed(BlockPos pos, BlockState state, int flags, CallbackInfoReturnable<@Nullable BlockState> cir) {
		if (cir.getReturnValue() != null && this.level instanceof ClientLevel clientLevel) {
			LightingEngine.get().blockChanged(clientLevel, pos);
		}
	}
}
