package dev.hearthwild.block;

import com.mojang.serialization.MapCodec;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.VoxelShape;

/** A plain block with a custom outline. */
public class ShapedBlock extends Block {
	protected final VoxelShape shape;

	public ShapedBlock(VoxelShape shape, Properties properties) {
		super(properties);
		this.shape = shape;
	}

	@Override
	protected MapCodec<? extends Block> codec() {
		return simpleCodec(p -> new ShapedBlock(shape, p));
	}

	@Override
	protected VoxelShape getShape(BlockState state, BlockGetter level, BlockPos pos, CollisionContext context) {
		return shape;
	}
}
