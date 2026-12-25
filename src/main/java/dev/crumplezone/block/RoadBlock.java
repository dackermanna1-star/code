package dev.crumplezone.block;

import com.mojang.serialization.MapCodec;
import net.minecraft.core.BlockPos;
import net.minecraft.world.item.context.BlockPlaceContext;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.HorizontalDirectionalBlock;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.VoxelShape;

/** Road furniture that only needs a direction and perhaps an outline: line markings, barriers, cones, tyre stacks. */
public final class RoadBlock extends HorizontalDirectionalBlock {
	public static final MapCodec<RoadBlock> CODEC = simpleCodec(p -> new RoadBlock(p, null, null));
	private final VoxelShape alongZ;
	private final VoxelShape alongX;

	/** Shapes are for facing north or south, and east or west; null for a full block. */
	public RoadBlock(BlockBehaviour.Properties properties, VoxelShape alongZ, VoxelShape alongX) {
		super(properties);
		this.alongZ = alongZ;
		this.alongX = alongX;
		this.registerDefaultState(this.stateDefinition.any().setValue(FACING, net.minecraft.core.Direction.NORTH));
	}

	@Override
	protected MapCodec<? extends HorizontalDirectionalBlock> codec() {
		return CODEC;
	}

	@Override
	protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> builder) {
		builder.add(FACING);
	}

	@Override
	public BlockState getStateForPlacement(BlockPlaceContext context) {
		return this.defaultBlockState().setValue(FACING, context.getHorizontalDirection());
	}

	@Override
	protected VoxelShape getShape(BlockState state, BlockGetter level, BlockPos pos, CollisionContext context) {
		if (this.alongZ == null) {
			return super.getShape(state, level, pos, context);
		}

		return state.getValue(FACING).getAxis() == net.minecraft.core.Direction.Axis.Z ? this.alongZ : this.alongX;
	}
}
