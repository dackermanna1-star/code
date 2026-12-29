package dev.upheaval.server;

import java.util.ArrayList;
import java.util.List;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.block.state.BlockState;

/** What one vanilla explosion was about to destroy, recorded before it does so. */
public final class BlastContext {
    final List<BlockPos> positions = new ArrayList<>();
    final List<BlockState> states = new ArrayList<>();
    /** Subset thrown out as heavy chunks; these never reach vanilla's drop logic, so nothing is duplicated. */
    final List<BlockPos> thrown = new ArrayList<>();
    final List<BlockState> thrownStates = new ArrayList<>();
}
