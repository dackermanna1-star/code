package dev.hearthwild.block;

import com.mojang.serialization.MapCodec;
import java.util.Map;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.item.context.BlockPlaceContext;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.RotatedPillarBlock;
import net.minecraft.world.level.block.Rotation;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.level.block.state.properties.EnumProperty;
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.Shapes;
import net.minecraft.world.phys.shapes.VoxelShape;

/** Slender posts and columns along any axis. */
public class AxisBlock extends RotatedPillarBlock {
	private final double radius;
	private final Map<Direction.Axis, VoxelShape> shapes;

	public AxisBlock(double radius, Properties properties) {
		super(properties);
		this.radius = radius;
		this.shapes = Shapes.rotateAllAxis(Block.box(8 - radius, 8 - radius, 0, 8 + radius, 8 + radius, 16));
	}

	@Override
	public MapCodec<? extends RotatedPillarBlock> codec() {
		return simpleCodec(p -> new AxisBlock(radius, p));
	}

	@Override
	protected VoxelShape getShape(BlockState state, BlockGetter level, BlockPos pos, CollisionContext context) {
		return shapes.get(state.getValue(AXIS));
	}

	/** Cap where two roof slopes meet. */
	public static final class Ridge extends Block {
		public static final EnumProperty<Direction.Axis> AXIS = BlockStateProperties.HORIZONTAL_AXIS;
		private static final VoxelShape SHAPE = Block.box(0, 0, 0, 16, 8, 16);

		public Ridge(Properties properties) {
			super(properties);
			registerDefaultState(defaultBlockState().setValue(AXIS, Direction.Axis.X));
		}

		@Override
		protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> builder) {
			builder.add(AXIS);
		}

		@Override
		public BlockState getStateForPlacement(BlockPlaceContext context) {
			return defaultBlockState().setValue(AXIS, context.getHorizontalDirection().getAxis());
		}

		@Override
		protected BlockState rotate(BlockState state, Rotation rotation) {
			boolean quarter = rotation == Rotation.CLOCKWISE_90 || rotation == Rotation.COUNTERCLOCKWISE_90;
			return quarter ? state.setValue(AXIS, state.getValue(AXIS) == Direction.Axis.X ? Direction.Axis.Z : Direction.Axis.X) : state;
		}

		@Override
		protected VoxelShape getShape(BlockState state, BlockGetter level, BlockPos pos, CollisionContext context) {
			return SHAPE;
		}
	}
}
