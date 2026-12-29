package dev.upheaval.api;

import net.fabricmc.fabric.api.event.Event;
import net.fabricmc.fabric.api.event.EventFactory;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.level.block.state.BlockState;

/**
 * Lets land-claim and protection mods veto individual block changes. Called on the server thread before Upheaval moves,
 * breaks, cracks or deposits a block. Results are not cached, so handlers should be cheap.
 */
@FunctionalInterface
public interface DestructionCallback {
    Event<DestructionCallback> EVENT = EventFactory.createArrayBacked(DestructionCallback.class, listeners -> (level, pos, state) -> {
        for (DestructionCallback listener : listeners) {
            if (!listener.canAffect(level, pos, state)) {
                return false;
            }
        }
        return true;
    });

    /** @return false to protect the block */
    boolean canAffect(ServerLevel level, BlockPos pos, BlockState state);
}
