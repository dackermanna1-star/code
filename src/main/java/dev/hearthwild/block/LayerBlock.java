package dev.hearthwild.block;

import com.mojang.serialization.MapCodec;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.tags.FluidTags;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.LevelReader;
import net.minecraft.world.level.ScheduledTickAccess;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.shapes.VoxelShape;

/** Thin ground layers: leaf litter, pebbles, stains, debris, duckweed. */
public class LayerBlock extends ShapedBlock {
	private final boolean floating;

	public LayerBlock(VoxelShape shape, boolean floating, Properties properties) {
		super(shape, properties);
		this.floating = floating;
	}

	@Override
	protected MapCodec<? extends Block> codec() {
		return simpleCodec(p -> new LayerBlock(shape, floating, p));
	}

	@Override
	protected boolean canSurvive(BlockState state, LevelReader level, BlockPos pos) {
		BlockPos below = pos.below();
		BlockState ground = level.getBlockState(below);
		return floating ? level.getFluidState(below).is(FluidTags.WATER) && level.getFluidState(pos).isEmpty() : Block.isFaceFull(ground.getCollisionShape(level, below), Direction.UP);
	}

	@Override
	protected BlockState updateShape(BlockState state, LevelReader level, ScheduledTickAccess ticks, BlockPos pos, Direction dir, BlockPos otherPos, BlockState other, RandomSource random) {
		return dir == Direction.DOWN && !state.canSurvive(level, pos) ? Blocks.AIR.defaultBlockState() : state;
	}

	@Override
	protected boolean propagatesSkylightDown(BlockState state) {
		return state.getFluidState().isEmpty();
	}

	/** Same, with a direction (road markings). */
	public static final class Facing extends PropBlock {
		public Facing(VoxelShape shape, Properties properties) {
			super(shape, properties);
		}

		@Override
		protected boolean canSurvive(BlockState state, LevelReader level, BlockPos pos) {
			return Block.isFaceFull(level.getBlockState(pos.below()).getCollisionShape(level, pos.below()), Direction.UP);
		}

		@Override
		protected BlockState updateShape(BlockState state, LevelReader level, ScheduledTickAccess ticks, BlockPos pos, Direction dir, BlockPos otherPos, BlockState other, RandomSource random) {
			return dir == Direction.DOWN && !state.canSurvive(level, pos) ? Blocks.AIR.defaultBlockState() : state;
		}
	}
}
