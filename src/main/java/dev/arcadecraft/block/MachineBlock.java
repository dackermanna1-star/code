package dev.arcadecraft.block;

import dev.arcadecraft.block.entity.MachineBlockEntity;
import dev.arcadecraft.machine.MachineLayout;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.util.RandomSource;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.context.BlockPlaceContext;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.LevelReader;
import net.minecraft.world.level.ScheduledTickAccess;
import net.minecraft.world.level.block.BaseEntityBlock;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.Mirror;
import net.minecraft.world.level.block.Rotation;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.entity.BlockEntityTicker;
import net.minecraft.world.level.block.entity.BlockEntityType;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.level.block.state.properties.EnumProperty;
import net.minecraft.world.level.block.state.properties.IntegerProperty;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.VoxelShape;
import org.jspecify.annotations.Nullable;

/**
 * A machine made of several blocks. Every block of the machine is the same {@link Block} with a
 * different {@code part}; only part 0 has a block entity and a loot drop.
 */
public abstract class MachineBlock extends BaseEntityBlock {
	public static final EnumProperty<Direction> FACING = BlockStateProperties.HORIZONTAL_FACING;

	private final MachineLayout layout;

	protected MachineBlock(BlockBehaviour.Properties properties, MachineLayout layout) {
		super(properties);
		this.layout = layout;
		registerDefaultState(stateDefinition.any().setValue(FACING, Direction.SOUTH).setValue(partProperty(), 0));
	}

	/** Called from the super constructor, so implementations must return a static constant. */
	protected abstract IntegerProperty partProperty();

	protected abstract BlockEntityType<? extends MachineBlockEntity> blockEntityType();

	public final MachineLayout layout() {
		return layout;
	}

	public final int part(BlockState state) {
		return state.getValue(partProperty());
	}

	public final BlockPos controllerPos(BlockState state, BlockPos pos) {
		return layout.controllerPos(pos, state.getValue(FACING), part(state));
	}

	/** Finds the machine a block belongs to, or null when it is incomplete. */
	public final @Nullable MachineBlockEntity machineAt(BlockGetter level, BlockState state, BlockPos pos) {
		return level.getBlockEntity(controllerPos(state, pos)) instanceof MachineBlockEntity machine ? machine : null;
	}

	@Override
	protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> builder) {
		builder.add(FACING, partProperty());
	}

	@Override
	public @Nullable BlockEntity newBlockEntity(BlockPos pos, BlockState state) {
		return part(state) == 0 ? blockEntityType().create(pos, state) : null;
	}

	@Override
	public <T extends BlockEntity> @Nullable BlockEntityTicker<T> getTicker(Level level, BlockState state, BlockEntityType<T> type) {
		if (part(state) != 0 || type != blockEntityType()) {
			return null;
		}
		return level.isClientSide()
				? (tickLevel, pos, tickState, entity) -> ((MachineBlockEntity) entity).clientTick()
				: (tickLevel, pos, tickState, entity) -> ((MachineBlockEntity) entity).serverTick((ServerLevel) tickLevel);
	}

	@Override
	public @Nullable BlockState getStateForPlacement(BlockPlaceContext context) {
		Direction facing = context.getHorizontalDirection().getOpposite();
		int placed = layout.placementPart();
		BlockPos controller = layout.controllerPos(context.getClickedPos(), facing, placed);
		Level level = context.getLevel();
		for (int part = 0; part < layout.size(); part++) {
			BlockPos pos = layout.partPos(controller, facing, part);
			if (level.isOutsideBuildHeight(pos) || !level.getWorldBorder().isWithinBounds(pos) || !level.getBlockState(pos).canBeReplaced(context)) {
				return null;
			}
		}
		return defaultBlockState().setValue(FACING, facing).setValue(partProperty(), placed);
	}

	@Override
	public void setPlacedBy(Level level, BlockPos pos, BlockState state, @Nullable LivingEntity placer, ItemStack stack) {
		if (level.isClientSide()) {
			return;
		}
		BlockPos controller = controllerPos(state, pos);
		for (int part = 0; part < layout.size(); part++) {
			if (part != part(state)) {
				// Neighbour updates wait until the machine is complete, otherwise parts would see gaps and break.
				level.setBlock(layout.partPos(controller, state.getValue(FACING), part), state.setValue(partProperty(), part),
						Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE);
			}
		}
		if (level.getBlockEntity(controller) instanceof MachineBlockEntity machine) {
			machine.onPlaced(placer instanceof ServerPlayer player ? player : null);
		}
	}

	@Override
	protected BlockState updateShape(BlockState state, LevelReader level, ScheduledTickAccess ticks, BlockPos pos, Direction direction, BlockPos neighborPos, BlockState neighborState, RandomSource random) {
		int neighbour = layout.neighbour(part(state), state.getValue(FACING), direction);
		if (neighbour >= 0 && !(neighborState.is(this) && part(neighborState) == neighbour && neighborState.getValue(FACING) == state.getValue(FACING))) {
			return Blocks.AIR.defaultBlockState();
		}
		return state;
	}

	@Override
	public BlockState playerWillDestroy(Level level, BlockPos pos, BlockState state, Player player) {
		if (!level.isClientSide() && player.preventsBlockDrops() && part(state) != 0) {
			// Creative players should not get a drop from the controller when it collapses.
			BlockPos controller = controllerPos(state, pos);
			if (level.getBlockState(controller).is(this)) {
				level.setBlock(controller, Blocks.AIR.defaultBlockState(), Block.UPDATE_ALL | Block.UPDATE_SUPPRESS_DROPS);
			}
		}
		return super.playerWillDestroy(level, pos, state, player);
	}

	@Override
	protected InteractionResult useItemOn(ItemStack stack, BlockState state, Level level, BlockPos pos, Player player, InteractionHand hand, BlockHitResult hit) {
		MachineBlockEntity machine = machineAt(level, state, pos);
		if (machine != null && machine.acceptsItem(stack)) {
			if (player instanceof ServerPlayer serverPlayer) {
				machine.insertItem(serverPlayer, stack);
			}
			return InteractionResult.SUCCESS;
		}
		return super.useItemOn(stack, state, level, pos, player, hand, hit);
	}

	@Override
	protected InteractionResult useWithoutItem(BlockState state, Level level, BlockPos pos, Player player, BlockHitResult hit) {
		MachineBlockEntity machine = machineAt(level, state, pos);
		if (machine == null) {
			return InteractionResult.PASS;
		}
		if (player instanceof ServerPlayer serverPlayer) {
			if (player.isSecondaryUseActive()) {
				machine.openOperatorPanel(serverPlayer);
			} else {
				machine.interact(serverPlayer);
			}
		}
		return InteractionResult.SUCCESS;
	}

	@Override
	protected VoxelShape getShape(BlockState state, BlockGetter level, BlockPos pos, CollisionContext context) {
		return layout.shape(state.getValue(FACING), part(state));
	}

	@Override
	protected BlockState rotate(BlockState state, Rotation rotation) {
		return state.setValue(FACING, rotation.rotate(state.getValue(FACING)));
	}

	@Override
	protected BlockState mirror(BlockState state, Mirror mirror) {
		// Mirroring would swap left and right parts; rotating keeps the machine intact for symmetric placement.
		return layout.width() == 1 ? state.rotate(mirror.getRotation(state.getValue(FACING))) : state;
	}
}
