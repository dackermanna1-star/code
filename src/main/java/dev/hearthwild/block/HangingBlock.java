package dev.hearthwild.block;

import com.mojang.serialization.MapCodec;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.tags.BlockTags;
import net.minecraft.util.RandomSource;
import net.minecraft.world.item.context.BlockPlaceContext;
import net.minecraft.world.level.LevelReader;
import net.minecraft.world.level.ScheduledTickAccess;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.VineBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.block.state.properties.BooleanProperty;
import net.minecraft.world.phys.shapes.VoxelShape;
import org.jspecify.annotations.Nullable;

/** Columns that taper at one end: hanging strands grow down from a support, cacti grow up from the ground. */
public class HangingBlock extends ShapedBlock {
	public static final BooleanProperty TIP = BooleanProperty.create("tip");
	private final Direction root;

	public HangingBlock(VoxelShape shape, Direction root, Properties properties) {
		super(shape, properties);
		this.root = root;
		registerDefaultState(defaultBlockState().setValue(TIP, true));
	}

	@Override
	protected MapCodec<? extends Block> codec() {
		return simpleCodec(p -> new HangingBlock(shape, root, p));
	}

	@Override
	protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> builder) {
		builder.add(TIP);
	}

	@Override
	protected boolean canSurvive(BlockState state, LevelReader level, BlockPos pos) {
		BlockPos p = pos.relative(root);
		BlockState s = level.getBlockState(p);
		return s.is(this) || s.is(BlockTags.LEAVES) || s.is(BlockTags.LOGS) || s.isFaceSturdy(level, p, root.getOpposite());
	}

	@Override
	public @Nullable BlockState getStateForPlacement(BlockPlaceContext context) {
		return defaultBlockState().setValue(TIP, !context.getLevel().getBlockState(context.getClickedPos().relative(root.getOpposite())).is(this));
	}

	@Override
	protected BlockState updateShape(BlockState state, LevelReader level, ScheduledTickAccess ticks, BlockPos pos, Direction dir, BlockPos otherPos, BlockState other, RandomSource random) {
		if (dir == root && !state.canSurvive(level, pos)) {
			return Blocks.AIR.defaultBlockState();
		}
		return dir == root.getOpposite() ? state.setValue(TIP, !other.is(this)) : state;
	}

	@Override
	protected boolean propagatesSkylightDown(BlockState state) {
		return true;
	}

	/** Wall climber that keeps the extent it was given; it does not overrun buildings the way vanilla vines do. */
	public static final class Climber extends VineBlock {
		public Climber(Properties properties) {
			super(properties);
		}

		@Override
		protected boolean isRandomlyTicking(BlockState state) {
			return false;
		}
	}
}
