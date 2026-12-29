package dev.hearthwild.block;

import com.mojang.serialization.MapCodec;
import net.minecraft.core.Direction;
import net.minecraft.world.level.block.FenceBlock;
import net.minecraft.world.level.block.IronBarsBlock;
import net.minecraft.world.level.block.state.BlockState;

/** Railings, balustrades and wire fences: they join each other and anything solid, but not farm fences. */
public class RailingBlock extends FenceBlock {
	public RailingBlock(Properties properties) {
		super(properties);
	}

	@Override
	@SuppressWarnings("unchecked")
	public MapCodec<FenceBlock> codec() {
		return (MapCodec<FenceBlock>) (MapCodec<?>) simpleCodec(RailingBlock::new);
	}

	@Override
	public boolean connectsTo(BlockState state, boolean sturdy, Direction dir) {
		return state.getBlock() instanceof RailingBlock || state.getBlock() instanceof IronBarsBlock || super.connectsTo(state, sturdy, dir);
	}
}
