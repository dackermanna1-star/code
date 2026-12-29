package dev.hearthwild.block;

import com.mojang.serialization.MapCodec;
import java.util.Map;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.item.context.BlockPlaceContext;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.HorizontalDirectionalBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.pathfinder.PathComputationType;
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.Shapes;
import net.minecraft.world.phys.shapes.VoxelShape;

/** A directional object. Its front faces {@code facing}; shapes are authored facing north. */
public class PropBlock extends HorizontalDirectionalBlock {
	protected final Map<Direction, VoxelShape> shapes;

	public PropBlock(VoxelShape north, Properties properties) {
		super(properties);
		this.shapes = Shapes.rotateHorizontal(north);
		registerDefaultState(defaultBlockState().setValue(FACING, Direction.NORTH));
	}

	/** Builds a shape from boxes in sixteenths. */
	public static VoxelShape shape(double[][] boxes) {
		if (boxes == null) {
			return Shapes.block();
		}
		VoxelShape s = Shapes.empty();
		for (double[] b : boxes) {
			s = Shapes.or(s, Block.box(b[0], b[1], b[2], b[3], b[4], b[5]));
		}
		return s;
	}

	@Override
	protected MapCodec<? extends HorizontalDirectionalBlock> codec() {
		return simpleCodec(p -> new PropBlock(shapes.get(Direction.NORTH), p));
	}

	@Override
	protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> builder) {
		builder.add(FACING);
	}

	@Override
	public BlockState getStateForPlacement(BlockPlaceContext context) {
		return defaultBlockState().setValue(FACING, context.getHorizontalDirection().getOpposite());
	}

	@Override
	protected VoxelShape getShape(BlockState state, BlockGetter level, BlockPos pos, CollisionContext context) {
		return shapes.get(state.getValue(FACING));
	}

	@Override
	protected boolean isPathfindable(BlockState state, PathComputationType type) {
		return false;
	}
}
