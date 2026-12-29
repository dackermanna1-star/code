package dev.upheaval.server;

import dev.upheaval.config.UpheavalConfig;
import dev.upheaval.config.UpheavalConfig.WorldDamage;
import dev.upheaval.core.FastRandom;
import dev.upheaval.registry.RubbleBlock;
import dev.upheaval.world.Materials;
import java.util.function.LongConsumer;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.shapes.CollisionContext;
import org.jspecify.annotations.Nullable;

/** Puts what is left of falling debris back into the world, letting it slump into heaps rather than stack in towers. */
final class Depositor {
    private static final Direction[] SIDES = {Direction.NORTH, Direction.EAST, Direction.SOUTH, Direction.WEST};
    private static final int MAX_DROP = 48;

    private final ServerLevel level;
    private final FastRandom rng;
    private final LongConsumer placed;

    /** @param placed told about every whole block put down, because it may lose its footing again */
    Depositor(ServerLevel level, FastRandom rng, LongConsumer placed) {
        this.placed = placed;
        this.level = level;
        this.rng = rng;
    }

    static boolean enabled() {
        return UpheavalConfig.world().worldDamage == WorldDamage.FULL;
    }

    /** Sets a whole block down at or near a position. Returns false if there was no room for it. */
    boolean block(BlockPos at, BlockState state) {
        BlockPos pos = this.rest(at, 2);
        if (pos == null || !state.canSurvive(this.level, pos) || !Protection.canAffect(this.level, pos, this.level.getBlockState(pos))) {
            return false;
        }
        if (!this.level.isUnobstructed(state, pos, CollisionContext.empty())) {
            return false;
        }
        this.placed.accept(pos.asLong());
        return this.level.setBlock(pos, state, Block.UPDATE_ALL);
    }

    /** Adds loose rubble to the ground under a position. */
    void rubble(BlockPos at, RubbleBlock.@Nullable Kind kind, int layers) {
        if (kind == null || layers <= 0 || !enabled() || !UpheavalConfig.world().rubblePiles) {
            return;
        }
        BlockPos pos = this.rest(at, 1);
        if (pos == null) {
            return;
        }
        BlockPos below = pos.below();
        BlockState under = this.level.getBlockState(below);
        if (under.getBlock() instanceof RubbleBlock pile && pile.kind == kind && under.getValue(RubbleBlock.LAYERS) < RubbleBlock.MAX_LAYERS) {
            this.heap(below, under, under.getValue(RubbleBlock.LAYERS) + layers);
            return;
        }
        BlockState here = this.level.getBlockState(pos);
        if (here.getBlock() instanceof RubbleBlock) {
            this.heap(pos, here, here.getValue(RubbleBlock.LAYERS) + layers);
            return;
        }
        BlockState fresh = Materials.rubbleBlock(kind).defaultBlockState();
        if (fresh.canSurvive(this.level, pos)) {
            this.heap(pos, fresh, layers);
        }
    }

    private void heap(BlockPos pos, BlockState pile, int layers) {
        BlockState next = pile.setValue(RubbleBlock.LAYERS, Math.min(layers, RubbleBlock.MAX_LAYERS));
        if (Protection.canAffect(this.level, pos, this.level.getBlockState(pos)) && this.level.isUnobstructed(next, pos, CollisionContext.empty())) {
            this.level.setBlock(pos, next, Block.UPDATE_ALL);
        }
    }

    /**
     * Finds the free cell where something dropped at {@code at} ends up: straight down to the first support, then
     * sideways while a neighbouring column is lower, which keeps heaps near a natural angle of repose.
     */
    private @Nullable BlockPos rest(BlockPos at, int steepness) {
        BlockPos.MutableBlockPos p = at.mutable();
        for (int up = 0; up < 4 && !this.free(p); up++) {
            p.move(Direction.UP);
        }
        if (!this.free(p)) {
            return null;
        }
        this.drop(p);
        BlockPos.MutableBlockPos side = new BlockPos.MutableBlockPos();
        for (int hop = 0; hop < 3; hop++) {
            int start = this.rng.nextInt(4);
            boolean moved = false;
            for (int k = 0; k < 4 && !moved; k++) {
                side.setWithOffset(p, SIDES[start + k & 3]);
                if (this.free(side)) {
                    int y = side.getY();
                    this.drop(side);
                    if (y - side.getY() >= steepness) {
                        p.set(side);
                        moved = true;
                    }
                }
            }
            if (!moved) {
                break;
            }
        }
        return this.level.isInWorldBounds(p) ? p.immutable() : null;
    }

    private void drop(BlockPos.MutableBlockPos p) {
        for (int i = 0; i < MAX_DROP; i++) {
            p.move(Direction.DOWN);
            if (!this.free(p)) {
                break;
            }
        }
        p.move(Direction.UP);
    }

    private boolean free(BlockPos p) {
        if (!this.level.isInWorldBounds(p) || !this.level.isLoaded(p)) {
            return false;
        }
        BlockState s = this.level.getBlockState(p);
        return s.isAir() || s.canBeReplaced() && !(s.getBlock() instanceof RubbleBlock);
    }
}
