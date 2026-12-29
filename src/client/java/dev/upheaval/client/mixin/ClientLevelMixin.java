package dev.upheaval.client.mixin;

import dev.upheaval.client.Simulation;
import dev.upheaval.client.fx.Effects;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.level.block.RenderShape;
import net.minecraft.world.level.block.state.BlockState;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Replaces the little textured squares of block breaking with tumbling fragments, grit and dust. */
@Mixin(ClientLevel.class)
public class ClientLevelMixin {
    @Inject(method = "addDestroyBlockEffect", at = @At("HEAD"), cancellable = true)
    private void upheaval$breakIntoFragments(BlockPos pos, BlockState state, CallbackInfo ci) {
        Effects effects = this.upheaval$effects();
        if (effects != null && !state.isAir() && state.shouldSpawnTerrainParticles() && effects.blockBroken(pos, state)) {
            ci.cancel();
        }
    }

    @Inject(method = "addBreakingBlockEffect", at = @At("HEAD"), cancellable = true)
    private void upheaval$chip(BlockPos pos, Direction side, CallbackInfo ci) {
        Effects effects = this.upheaval$effects();
        if (effects == null) {
            return;
        }
        BlockState state = effects.level.getBlockState(pos);
        if (state.getRenderShape() != RenderShape.INVISIBLE && state.shouldSpawnTerrainParticles() && effects.blockHit(pos, state, side)) {
            ci.cancel();
        }
    }

    private Effects upheaval$effects() {
        return Minecraft.getInstance().level == (Object) this ? Simulation.get() : null;
    }
}
