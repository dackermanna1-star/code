package dev.arcadecraft.block;

import com.mojang.serialization.Codec;
import com.mojang.serialization.MapCodec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import dev.arcadecraft.registry.ModSounds;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.StringRepresentable;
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
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.VoxelShape;

/** Collectible prizes that can be displayed anywhere: squeaky plush toys and the arcade trophy. */
public final class PropBlock extends HorizontalDirectionalBlock {
	private static final VoxelShape PLUSH_SHAPE = Block.box(3.5, 0, 3.5, 12.5, 11, 12.5);
	private static final VoxelShape TROPHY_SHAPE = Block.box(4, 0, 4, 12, 14, 12);

	public enum Kind implements StringRepresentable {
		PLUSH("plush"), TROPHY("trophy");

		public static final Codec<Kind> CODEC = StringRepresentable.fromEnum(Kind::values);
		private final String name;

		Kind(String name) {
			this.name = name;
		}

		@Override
		public String getSerializedName() {
			return name;
		}
	}

	public static final MapCodec<PropBlock> CODEC = RecordCodecBuilder.mapCodec(instance -> instance.group(
			propertiesCodec(), Kind.CODEC.fieldOf("kind").forGetter(block -> block.kind)).apply(instance, PropBlock::new));

	private final Kind kind;

	public PropBlock(BlockBehaviour.Properties properties, Kind kind) {
		super(properties);
		this.kind = kind;
		registerDefaultState(stateDefinition.any().setValue(FACING, Direction.SOUTH));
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
		return defaultBlockState().setValue(FACING, context.getHorizontalDirection().getOpposite());
	}

	@Override
	protected VoxelShape getShape(BlockState state, BlockGetter level, BlockPos pos, CollisionContext context) {
		return kind == Kind.PLUSH ? PLUSH_SHAPE : TROPHY_SHAPE;
	}

	@Override
	protected InteractionResult useWithoutItem(BlockState state, Level level, BlockPos pos, Player player, BlockHitResult hit) {
		if (level instanceof ServerLevel serverLevel) {
			boolean plush = kind == Kind.PLUSH;
			float pitch = 0.9F + level.getRandom().nextFloat() * 0.25F;
			level.playSound(null, pos, plush ? ModSounds.PLUSH_SQUEAK : SoundEvents.NOTE_BLOCK_BELL.value(), SoundSource.BLOCKS, 0.8F, pitch);
			serverLevel.sendParticles(plush ? ParticleTypes.HEART : ParticleTypes.WAX_ON,
					pos.getX() + 0.5, pos.getY() + 0.85, pos.getZ() + 0.5, plush ? 1 : 6, 0.2, 0.15, 0.2, 0);
		}
		return InteractionResult.SUCCESS;
	}
}
