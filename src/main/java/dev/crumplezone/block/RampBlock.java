package dev.crumplezone.block;

import com.mojang.serialization.MapCodec;
import dev.crumplezone.physics.CellType;
import dev.crumplezone.physics.Surface;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.context.BlockPlaceContext;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.HorizontalDirectionalBlock;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.block.state.properties.IntegerProperty;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.Shapes;
import net.minecraft.world.phys.shapes.VoxelShape;

/**
 * One block of a smooth one-in-four ramp that climbs towards its facing. Placing one behind another continues the climb.
 */
public final class RampBlock extends HorizontalDirectionalBlock {
	public static final MapCodec<RampBlock> CODEC = simpleCodec(RampBlock::new);
	public static final IntegerProperty RISE = IntegerProperty.create("rise", 0, 3);
	private static final VoxelShape[] SHAPES = new VoxelShape[16];

	static {
		for (Direction d : Direction.Plane.HORIZONTAL) {
			for (int rise = 0; rise < 4; rise++) {
				VoxelShape shape = Shapes.empty();

				// Steps of a pixel are within what anyone can walk up.
				for (int i = 0; i < 4; i++) {
					double lo = i / 4.0;
					double hi = lo + 0.25;
					double h = (rise * 4 + i + 1) / 16.0;
					VoxelShape step = switch (d) {
						case SOUTH -> Shapes.box(0, 0, lo, 1, h, hi);
						case NORTH -> Shapes.box(0, 0, 1 - hi, 1, h, 1 - lo);
						case EAST -> Shapes.box(lo, 0, 0, hi, h, 1);
						default -> Shapes.box(1 - hi, 0, 0, 1 - lo, h, 1);
					};
					shape = Shapes.or(shape, step);
				}

				SHAPES[d.get2DDataValue() * 4 + rise] = shape;
			}
		}
	}

	public RampBlock(BlockBehaviour.Properties properties) {
		super(properties);
		this.registerDefaultState(this.stateDefinition.any().setValue(FACING, Direction.NORTH).setValue(RISE, 0));
	}

	/** Sloped surface for the car solver. */
	public static CellType cell(BlockState state) {
		double lo = state.getValue(RISE) / 4.0;
		double hi = lo + 0.25;
		return switch (state.getValue(FACING)) {
			case SOUTH -> CellType.slope(lo, lo, hi, hi, Surface.CONCRETE);
			case NORTH -> CellType.slope(hi, hi, lo, lo, Surface.CONCRETE);
			case EAST -> CellType.slope(lo, hi, lo, hi, Surface.CONCRETE);
			default -> CellType.slope(hi, lo, hi, lo, Surface.CONCRETE);
		};
	}

	@Override
	protected MapCodec<? extends HorizontalDirectionalBlock> codec() {
		return CODEC;
	}

	@Override
	protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> builder) {
		builder.add(FACING, RISE);
	}

	@Override
	public BlockState getStateForPlacement(BlockPlaceContext context) {
		Direction facing = context.getHorizontalDirection();
		Level level = context.getLevel();
		BlockPos pos = context.getClickedPos();

		for (Direction d : new Direction[] {facing, facing.getClockWise(), facing.getCounterClockWise(), facing.getOpposite()}) {
			BlockState before = level.getBlockState(pos.relative(d.getOpposite()));

			if (before.is(this) && before.getValue(FACING) == d) {
				return this.defaultBlockState().setValue(FACING, d).setValue(RISE, Math.min(3, before.getValue(RISE) + 1));
			}
		}

		// Beside another ramp, match it so that wide ramps come out level.
		for (Direction d : new Direction[] {facing.getClockWise(), facing.getCounterClockWise()}) {
			BlockState beside = level.getBlockState(pos.relative(d));

			if (beside.is(this) && beside.getValue(FACING).getAxis() != d.getAxis()) {
				return beside;
			}
		}

		return this.defaultBlockState().setValue(FACING, facing);
	}

	@Override
	protected InteractionResult useWithoutItem(BlockState state, Level level, BlockPos pos, Player player, BlockHitResult hit) {
		if (!player.isSecondaryUseActive() || !player.getAbilities().mayBuild) {
			return InteractionResult.PASS;
		}

		if (!level.isClientSide()) {
			level.setBlockAndUpdate(pos, state.cycle(RISE));
		}

		return InteractionResult.SUCCESS;
	}

	@Override
	protected VoxelShape getShape(BlockState state, BlockGetter level, BlockPos pos, CollisionContext context) {
		return SHAPES[state.getValue(FACING).get2DDataValue() * 4 + state.getValue(RISE)];
	}
}
