package dev.hearthwild.block;

import net.minecraft.core.BlockPos;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.level.block.state.properties.BooleanProperty;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.shapes.VoxelShape;

/** A light that can be switched by hand. */
public final class LampBlock {
	public static final BooleanProperty LIT = BlockStateProperties.LIT;

	private LampBlock() {
	}

	static InteractionResult toggle(BlockState state, Level level, BlockPos pos) {
		if (!level.isClientSide()) {
			boolean lit = !state.getValue(LIT);
			level.setBlock(pos, state.setValue(LIT, lit), Block.UPDATE_ALL);
			level.playSound(null, pos, SoundEvents.LEVER_CLICK, SoundSource.BLOCKS, 0.3F, lit ? 0.75F : 0.6F);
		}
		return InteractionResult.SUCCESS;
	}

	/** Free-standing or ceiling-hung lamp. */
	public static final class Standing extends PropBlock {
		public Standing(VoxelShape north, Properties properties) {
			super(north, properties);
			registerDefaultState(defaultBlockState().setValue(LIT, true));
		}

		@Override
		protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> builder) {
			super.createBlockStateDefinition(builder.add(LIT));
		}

		@Override
		protected InteractionResult useWithoutItem(BlockState state, Level level, BlockPos pos, Player player, BlockHitResult hit) {
			return toggle(state, level, pos);
		}
	}

	/** Lamp on a wall bracket. */
	public static final class Wall extends MountedBlock {
		public Wall(VoxelShape north, Properties properties) {
			super(north, properties);
			registerDefaultState(defaultBlockState().setValue(LIT, true));
		}

		@Override
		protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> builder) {
			super.createBlockStateDefinition(builder.add(LIT));
		}

		@Override
		protected InteractionResult useWithoutItem(BlockState state, Level level, BlockPos pos, Player player, BlockHitResult hit) {
			return toggle(state, level, pos);
		}
	}
}
