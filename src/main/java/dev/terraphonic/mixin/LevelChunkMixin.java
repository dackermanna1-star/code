package dev.terraphonic.mixin;

import dev.terraphonic.Terraphonic;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.LevelChunk;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/** Keeps the acoustic model in step with the world, block by block. */
@Mixin(LevelChunk.class)
abstract class LevelChunkMixin {
	@Shadow
	@Final
	Level level;

	@Inject(method = "setBlockState", at = @At("RETURN"))
	private void terraphonic$changed(BlockPos pos, BlockState state, int flags, CallbackInfoReturnable<BlockState> cir) {
		BlockState before = cir.getReturnValue();
		if (before != null && level.isClientSide()) {
			Terraphonic.engine().blockChanged(pos.getX(), pos.getY(), pos.getZ());
			Terraphonic.rewriter().blockChanged(pos.getX(), pos.getY(), pos.getZ(), before, state);
		}
	}
}
