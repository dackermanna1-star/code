package dev.hearthwild.block;

import com.mojang.serialization.MapCodec;
import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.util.RandomSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.InsideBlockEffectApplier;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.block.state.properties.BooleanProperty;
import net.minecraft.world.phys.shapes.VoxelShape;

/** Standing rainwater. Appears on hard ground while it rains and dries up afterwards. */
public class PuddleBlock extends LayerBlock {
	public static final BooleanProperty FULL = BooleanProperty.create("full");

	public PuddleBlock(VoxelShape shape, Properties properties) {
		super(shape, false, properties);
		registerDefaultState(defaultBlockState().setValue(FULL, false));
	}

	@Override
	protected MapCodec<? extends Block> codec() {
		return simpleCodec(p -> new PuddleBlock(shape, p));
	}

	@Override
	protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> builder) {
		builder.add(FULL);
	}

	@Override
	protected void randomTick(BlockState state, ServerLevel level, BlockPos pos, RandomSource random) {
		if (!level.isRainingAt(pos)) {
			if (state.getValue(FULL)) {
				level.setBlock(pos, state.setValue(FULL, false), Block.UPDATE_CLIENTS);
			} else {
				level.removeBlock(pos, false);
			}
		}
	}

	@Override
	protected void entityInside(BlockState state, Level level, BlockPos pos, Entity entity, InsideBlockEffectApplier effects, boolean moved) {
		if (level.isClientSide() && entity.onGround() && entity.getKnownMovement().horizontalDistanceSqr() > 0.004 && level.random.nextInt(4) == 0) {
			level.addParticle(ParticleTypes.SPLASH, entity.getX(), pos.getY() + 0.1, entity.getZ(), 0, 0.1, 0);
			if (level.random.nextInt(5) == 0) {
				entity.playSound(SoundEvents.PLAYER_SPLASH, 0.06F, 1.5F);
			}
		}
	}
}
