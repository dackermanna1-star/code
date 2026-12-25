package com.casinocraft.block;

import com.casinocraft.block.entity.MachineBlockEntity;
import com.casinocraft.currency.Denomination;
import java.util.Map;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.network.chat.Component;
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
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.level.block.state.properties.EnumProperty;
import net.minecraft.world.level.block.state.properties.IntegerProperty;
import net.minecraft.world.level.pathfinder.PathComputationType;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.Shapes;
import net.minecraft.world.phys.shapes.VoxelShape;
import org.jspecify.annotations.Nullable;

/** A gambling machine that spans several blocks. All parts share one block and one {@link MachineBlockEntity}. */
public abstract class MachineBlock extends BaseEntityBlock {
	public static final EnumProperty<Direction> FACING = BlockStateProperties.HORIZONTAL_FACING;

	private final Footprint footprint;
	private final Map<Direction, VoxelShape>[] shapes;

	/**
	 * @param outline boxes in machine space ({@code u0, v0, w0, u1, v1, w1}) that make up the solid parts of the machine
	 */
	@SuppressWarnings("unchecked")
	protected MachineBlock(Properties properties, Footprint footprint, double[][] outline) {
		super(properties);
		this.footprint = footprint;
		this.shapes = new Map[footprint.parts()];
		for (int part = 0; part < this.shapes.length; part++) {
			this.shapes[part] = Shapes.rotateHorizontal(this.partShape(outline, part));
		}
		this.registerDefaultState(this.stateDefinition.any().setValue(FACING, Direction.NORTH).setValue(this.partProperty(), 0));
	}

	/** The property that numbers the parts. Must return a static constant, as it is read by the super constructor. */
	public abstract IntegerProperty partProperty();

	protected abstract BlockEntityType<? extends MachineBlockEntity> blockEntityType();

	public final Footprint footprint() {
		return this.footprint;
	}

	/** Outline of one part for a machine facing north, whose right hand side points west. */
	private VoxelShape partShape(double[][] outline, int part) {
		double offsetU = this.footprint.column(part) * 16;
		double offsetV = this.footprint.row(part) * 16;
		double offsetW = this.footprint.layer(part) * 16;
		VoxelShape shape = Shapes.empty();
		for (double[] box : outline) {
			double u0 = Math.max(box[0] - offsetU, 0);
			double v0 = Math.max(box[1] - offsetV, 0);
			double w0 = Math.max(box[2] - offsetW, 0);
			double u1 = Math.min(box[3] - offsetU, 16);
			double v1 = Math.min(box[4] - offsetV, 16);
			double w1 = Math.min(box[5] - offsetW, 16);
			if (u0 < u1 && v0 < v1 && w0 < w1) {
				shape = Shapes.or(shape, Block.box(16 - u1, v0, w0, 16 - u0, v1, w1));
			}
		}
		return shape;
	}

	@Override
	protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> builder) {
		builder.add(FACING, this.partProperty());
	}

	@Override
	protected VoxelShape getShape(BlockState state, BlockGetter level, BlockPos pos, CollisionContext context) {
		return this.shapes[state.getValue(this.partProperty())].get(state.getValue(FACING));
	}

	@Override
	protected boolean isPathfindable(BlockState state, PathComputationType type) {
		return false;
	}

	@Override
	protected BlockState rotate(BlockState state, Rotation rotation) {
		return state.setValue(FACING, rotation.rotate(state.getValue(FACING)));
	}

	@Override
	protected BlockState mirror(BlockState state, Mirror mirror) {
		return state.rotate(mirror.getRotation(state.getValue(FACING)));
	}

	// --- placement and removal ---------------------------------------------------------------------------------------

	private BlockPos mainPos(BlockPos pos, BlockState state) {
		return this.footprint.mainPos(pos, state.getValue(FACING), state.getValue(this.partProperty()));
	}

	@Override
	public @Nullable BlockState getStateForPlacement(BlockPlaceContext context) {
		Level level = context.getLevel();
		int anchor = this.footprint.anchorU();
		BlockState state = this.defaultBlockState().setValue(FACING, context.getHorizontalDirection().getOpposite()).setValue(this.partProperty(), anchor);
		BlockPos main = this.mainPos(context.getClickedPos(), state);
		for (int part = 0; part < this.footprint.parts(); part++) {
			BlockPos pos = this.footprint.partPos(main, state.getValue(FACING), part);
			BlockState partState = state.setValue(this.partProperty(), part);
			if (level.isOutsideBuildHeight(pos) || !level.getWorldBorder().isWithinBounds(pos) || !level.getBlockState(pos).canBeReplaced(context)
				|| !level.isUnobstructed(partState, pos, CollisionContext.empty())) {
				if (context.getPlayer() instanceof ServerPlayer player) {
					player.displayClientMessage(Component.translatable("message.casinocraft.no_space", this.getName(),
						this.footprint.width(), this.footprint.height(), this.footprint.depth()), true);
				}
				return null;
			}
		}
		return state;
	}

	@Override
	public void setPlacedBy(Level level, BlockPos pos, BlockState state, @Nullable LivingEntity placer, ItemStack stack) {
		super.setPlacedBy(level, pos, state, placer, stack);
		if (level.isClientSide()) {
			return;
		}
		BlockPos main = this.mainPos(pos, state);
		for (int part = 0; part < this.footprint.parts(); part++) {
			if (part != state.getValue(this.partProperty())) {
				level.setBlock(this.footprint.partPos(main, state.getValue(FACING), part), state.setValue(this.partProperty(), part), Block.UPDATE_ALL);
			}
		}
	}

	/** Removes a part as soon as one of its neighbours inside the machine is gone. */
	@Override
	protected BlockState updateShape(BlockState state, LevelReader level, ScheduledTickAccess ticks, BlockPos pos, Direction direction,
		BlockPos neighborPos, BlockState neighbor, RandomSource random) {
		int expected = this.footprint.partAt(this.mainPos(pos, state), state.getValue(FACING), neighborPos);
		if (expected >= 0 && neighbor != state.setValue(this.partProperty(), expected)) {
			return Blocks.AIR.defaultBlockState();
		}
		return super.updateShape(state, level, ticks, pos, direction, neighborPos, neighbor, random);
	}

	/** The main part drops the item, so creative players have to remove it silently before the rest falls apart. */
	@Override
	public BlockState playerWillDestroy(Level level, BlockPos pos, BlockState state, Player player) {
		if (!level.isClientSide() && player.preventsBlockDrops() && state.getValue(this.partProperty()) != 0) {
			BlockPos main = this.mainPos(pos, state);
			BlockState mainState = level.getBlockState(main);
			if (mainState == state.setValue(this.partProperty(), 0)) {
				level.setBlock(main, Blocks.AIR.defaultBlockState(), Block.UPDATE_ALL | Block.UPDATE_SUPPRESS_DROPS);
				level.levelEvent(player, 2001, main, Block.getId(mainState));
			}
		}
		return super.playerWillDestroy(level, pos, state, player);
	}

	// --- block entity --------------------------------------------------------------------------------------------------

	@Override
	public @Nullable BlockEntity newBlockEntity(BlockPos pos, BlockState state) {
		return state.getValue(this.partProperty()) == 0 ? this.blockEntityType().create(pos, state) : null;
	}

	@Override
	public <T extends BlockEntity> @Nullable BlockEntityTicker<T> getTicker(Level level, BlockState state, BlockEntityType<T> type) {
		if (state.getValue(this.partProperty()) != 0) {
			return null;
		}
		return createTickerHelper(type, this.blockEntityType(), level.isClientSide()
			? (tickLevel, pos, tickState, machine) -> machine.clientTick(tickLevel)
			: (tickLevel, pos, tickState, machine) -> machine.serverTick((net.minecraft.server.level.ServerLevel) tickLevel));
	}

	/** Block entity of the machine that the given block belongs to. */
	public static @Nullable MachineBlockEntity machineAt(BlockGetter level, BlockPos pos) {
		BlockState state = level.getBlockState(pos);
		if (state.getBlock() instanceof MachineBlock block && level.getBlockEntity(block.mainPos(pos, state)) instanceof MachineBlockEntity machine) {
			return machine;
		}
		return null;
	}

	// --- interaction ---------------------------------------------------------------------------------------------------

	@Override
	protected InteractionResult useItemOn(ItemStack stack, BlockState state, Level level, BlockPos pos, Player player, InteractionHand hand, BlockHitResult hit) {
		if (Denomination.of(stack) == null) {
			return InteractionResult.TRY_WITH_EMPTY_HAND;
		}
		return useMoney(stack, level, pos, player, hit, 1);
	}

	/** Vanilla skips the block while sneaking with an item in hand; machines use that gesture to insert a whole stack. */
	public static InteractionResult onSneakUse(Player player, Level level, InteractionHand hand, BlockHitResult hit) {
		ItemStack stack = player.getItemInHand(hand);
		if (!player.isSecondaryUseActive() || player.isSpectator() || Denomination.of(stack) == null
			|| !(level.getBlockState(hit.getBlockPos()).getBlock() instanceof MachineBlock)) {
			return InteractionResult.PASS;
		}
		return useMoney(stack, level, hit.getBlockPos(), player, hit, stack.getCount());
	}

	private static InteractionResult useMoney(ItemStack stack, Level level, BlockPos pos, Player player, BlockHitResult hit, int count) {
		if (player instanceof ServerPlayer serverPlayer) {
			MachineBlockEntity machine = machineAt(level, pos);
			if (machine != null) {
				machine.useMoney(serverPlayer, stack, count, machine.toMachine(hit.getLocation()));
			}
		}
		return InteractionResult.SUCCESS;
	}

	@Override
	protected InteractionResult useWithoutItem(BlockState state, Level level, BlockPos pos, Player player, BlockHitResult hit) {
		if (player instanceof ServerPlayer serverPlayer) {
			MachineBlockEntity machine = machineAt(level, pos);
			if (machine != null) {
				machine.use(serverPlayer, machine.toMachine(hit.getLocation()));
			}
		}
		return InteractionResult.SUCCESS;
	}
}
