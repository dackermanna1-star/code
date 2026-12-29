package dev.upheaval.server;

import dev.upheaval.api.DestructionCallback;
import dev.upheaval.config.UpheavalConfig;
import dev.upheaval.world.Materials;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.level.block.state.BlockState;

/** Single place that answers "may this mod touch that block?". */
final class Protection {
    private Protection() {
    }

    static boolean levelEnabled(ServerLevel level) {
        UpheavalConfig.World cfg = UpheavalConfig.world();
        return cfg.enabled && (cfg.protectedDimensions.isEmpty() || !cfg.protectedDimensions.contains(level.dimension().identifier().toString()));
    }

    static boolean canAffect(ServerLevel level, BlockPos pos, BlockState state) {
        if (Materials.of(state).immovable() || !level.getWorldBorder().isWithinBounds(pos)) {
            return false;
        }
        UpheavalConfig.World cfg = UpheavalConfig.world();
        if (cfg.protectSpawnRadius > 0) {
            BlockPos spawn = level.getRespawnData().pos();
            if (level.getRespawnData().dimension() == level.dimension()
                && Math.max(Math.abs(pos.getX() - spawn.getX()), Math.abs(pos.getZ() - spawn.getZ())) <= cfg.protectSpawnRadius) {
                return false;
            }
        }
        return DestructionCallback.EVENT.invoker().canAffect(level, pos, state);
    }

    /** Like {@link #canAffect}, but also refuses blocks whose contents would be lost. */
    static boolean canMove(ServerLevel level, BlockPos pos, BlockState state) {
        return !Materials.hasContents(state) && canAffect(level, pos, state);
    }
}
