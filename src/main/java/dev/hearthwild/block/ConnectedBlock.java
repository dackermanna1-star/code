package dev.hearthwild.block;

import com.mojang.serialization.MapCodec;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.tags.BlockTags;
import net.minecraft.util.RandomSource;
import net.minecraft.world.item.context.BlockPlaceContext;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.LevelReader;
import net.minecraft.world.level.ScheduledTickAccess;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Mirror;
import net.minecraft.world.level.block.PipeBlock;
import net.minecraft.world.level.block.Rotation;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.pathfinder.PathComputationType;

/** Six-way connecting blocks: tree limbs, pipes, ducts and cables. */
public class ConnectedBlock extends PipeBlock {
	private final double radius;
	private final boolean limb;

	public ConnectedBlock(double radius, boolean limb, Properties properties) {
		super((float) (radius * 2), properties);
		this.radius = radius;
		this.limb = limb;
		BlockState s = defaultBlockState();
		for (Direction d : Direction.values()) {
			s = s.setValue(PROPERTY_BY_DIRECTION.get(d), false);
		}
		registerDefaultState(s);
	}

	@Override
	protected MapCodec<? extends PipeBlock> codec() {
		return simpleCodec(p -> new ConnectedBlock(radius, limb, p));
	}

	@Override
	protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> builder) {
		builder.add(NORTH, EAST, SOUTH, WEST, UP, DOWN);
	}

	private boolean connects(BlockState other, LevelReader level, BlockPos pos, Direction dir) {
		if (limb) {
			return other.is(BlockTags.LOGS);
		}
		return other.getBlock() instanceof ConnectedBlock c && !c.limb || other.isFaceSturdy(level, pos, dir.getOpposite());
	}

	@Override
	public BlockState getStateForPlacement(BlockPlaceContext context) {
		BlockState s = defaultBlockState();
		for (Direction d : Direction.values()) {
			BlockPos p = context.getClickedPos().relative(d);
			s = s.setValue(PROPERTY_BY_DIRECTION.get(d), connects(context.getLevel().getBlockState(p), context.getLevel(), p, d));
		}
		return s;
	}

	@Override
	protected BlockState updateShape(BlockState state, LevelReader level, ScheduledTickAccess ticks, BlockPos pos, Direction dir, BlockPos otherPos, BlockState other, RandomSource random) {
		return state.setValue(PROPERTY_BY_DIRECTION.get(dir), connects(other, level, otherPos, dir));
	}

	@Override
	protected BlockState rotate(BlockState state, Rotation rotation) {
		BlockState s = state;
		for (Direction d : Direction.Plane.HORIZONTAL) {
			s = s.setValue(PROPERTY_BY_DIRECTION.get(rotation.rotate(d)), state.getValue(PROPERTY_BY_DIRECTION.get(d)));
		}
		return s;
	}

	@Override
	protected BlockState mirror(BlockState state, Mirror mirror) {
		BlockState s = state;
		for (Direction d : Direction.Plane.HORIZONTAL) {
			s = s.setValue(PROPERTY_BY_DIRECTION.get(mirror.mirror(d)), state.getValue(PROPERTY_BY_DIRECTION.get(d)));
		}
		return s;
	}

	@Override
	protected boolean isPathfindable(BlockState state, PathComputationType type) {
		return false;
	}

	@Override
	protected boolean propagatesSkylightDown(BlockState state) {
		return true;
	}
}
