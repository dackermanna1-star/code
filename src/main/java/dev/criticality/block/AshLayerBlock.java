package dev.criticality.block;

import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.block.SnowLayerBlock;
import net.minecraft.world.level.block.state.BlockState;

/** Settled ash. Stacks like snow but is washed away by rain instead of melting in light. */
public final class AshLayerBlock extends SnowLayerBlock {
	public AshLayerBlock(Properties properties) {
		super(properties);
	}

	@Override
	protected void randomTick(BlockState state, ServerLevel level, BlockPos pos, RandomSource random) {
		if (level.isRainingAt(pos)) {
			int layers = state.getValue(LAYERS);
			if (layers > 1) {
				level.setBlockAndUpdate(pos, state.setValue(LAYERS, layers - 1));
			} else {
				level.removeBlock(pos, false);
			}
		}
	}
}
