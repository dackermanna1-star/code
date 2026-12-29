package dev.criticality.block;

import com.mojang.serialization.MapCodec;
import dev.criticality.config.GameplayConfig;
import dev.criticality.entity.NuclearDeviceEntity;
import dev.criticality.network.OpenDeviceScreenPayload;
import dev.criticality.profile.DetonationProfile;
import dev.criticality.registry.ModSounds;
import java.util.EnumMap;
import java.util.Map;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.server.permissions.Permissions;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.context.BlockPlaceContext;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.Explosion;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.BaseEntityBlock;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.HorizontalDirectionalBlock;
import net.minecraft.world.level.block.RenderShape;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.block.state.properties.EnumProperty;
import net.minecraft.world.level.redstone.Orientation;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.Shapes;
import net.minecraft.world.phys.shapes.VoxelShape;
import org.jspecify.annotations.Nullable;

/**
 * A placed nuclear device. Arms on redstone, flint and steel or the remote detonator, and then becomes a
 * {@link NuclearDeviceEntity} with a fuse. Conventional explosions do not set it off: real devices are designed not to
 * go nuclear by accident, and it keeps one detonation from chaining through a stockpile.
 */
public final class NuclearDeviceBlock extends BaseEntityBlock {
	public static final EnumProperty<Direction> FACING = HorizontalDirectionalBlock.FACING;
	private final DeviceBody body;
	private final ResourceKey<DetonationProfile> defaultProfile;
	private final Map<Direction.Axis, VoxelShape> shapes = new EnumMap<>(Direction.Axis.class);

	public NuclearDeviceBlock(Properties properties, DeviceBody body, ResourceKey<DetonationProfile> defaultProfile) {
		super(properties);
		this.body = body;
		this.defaultProfile = defaultProfile;
		registerDefaultState(stateDefinition.any().setValue(FACING, Direction.NORTH));
		// Collision queries only look one block around, which limits how much of a long casing can be solid.
		double half = Math.min(body.length() / 2.0, 1.45);
		double r = body.radius();
		double top = body.upright() ? body.length() : body.lift() + r;
		VoxelShape alongX = body.upright() ? Shapes.box(0.5 - r, 0, 0.5 - r, 0.5 + r, top, 0.5 + r) : Shapes.box(0.5 - half, 0, 0.5 - r, 0.5 + half, top, 0.5 + r);
		VoxelShape alongZ = body.upright() ? alongX : Shapes.box(0.5 - r, 0, 0.5 - half, 0.5 + r, top, 0.5 + half);
		shapes.put(Direction.Axis.X, alongX);
		shapes.put(Direction.Axis.Z, alongZ);
		shapes.put(Direction.Axis.Y, alongX);
	}

	public DeviceBody body() {
		return body;
	}

	public ResourceKey<DetonationProfile> defaultProfile() {
		return defaultProfile;
	}

	@Override
	protected MapCodec<? extends BaseEntityBlock> codec() {
		return simpleCodec(p -> new NuclearDeviceBlock(p, body, defaultProfile));
	}

	@Override
	protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> builder) {
		builder.add(FACING);
	}

	@Override
	public @Nullable BlockState getStateForPlacement(BlockPlaceContext context) {
		return defaultBlockState().setValue(FACING, context.getHorizontalDirection().getOpposite());
	}

	@Override
	protected VoxelShape getShape(BlockState state, BlockGetter level, BlockPos pos, CollisionContext context) {
		return shapes.get(state.getValue(FACING).getAxis());
	}

	@Override
	protected RenderShape getRenderShape(BlockState state) {
		return RenderShape.INVISIBLE;
	}

	@Override
	public BlockEntity newBlockEntity(BlockPos pos, BlockState state) {
		return new NuclearDeviceBlockEntity(pos, state);
	}

	@Override
	protected void onPlace(BlockState state, Level level, BlockPos pos, BlockState oldState, boolean movedByPiston) {
		super.onPlace(state, level, pos, oldState, movedByPiston);
		if (!oldState.is(this)) {
			checkRedstone(level, pos);
		}
	}

	@Override
	protected void neighborChanged(BlockState state, Level level, BlockPos pos, Block neighbor, @Nullable Orientation orientation, boolean movedByPiston) {
		checkRedstone(level, pos);
	}

	private static void checkRedstone(Level level, BlockPos pos) {
		if (level instanceof ServerLevel server && GameplayConfig.get().redstoneIgnition && level.hasNeighborSignal(pos)) {
			arm(server, pos, null);
		}
	}

	@Override
	protected InteractionResult useItemOn(ItemStack stack, BlockState state, Level level, BlockPos pos, Player player, InteractionHand hand, BlockHitResult hit) {
		if (!stack.is(Items.FLINT_AND_STEEL) && !stack.is(Items.FIRE_CHARGE)) {
			return super.useItemOn(stack, state, level, pos, player, hand, hit);
		}
		if (!mayIgnite(player)) {
			player.displayClientMessage(Component.translatable("message.criticality.not_allowed"), true);
			return InteractionResult.FAIL;
		}
		if (level instanceof ServerLevel server && arm(server, pos, player)) {
			if (stack.is(Items.FLINT_AND_STEEL)) {
				stack.hurtAndBreak(1, player, hand.asEquipmentSlot());
			} else {
				stack.consume(1, player);
			}
		}
		return InteractionResult.SUCCESS;
	}

	@Override
	protected InteractionResult useWithoutItem(BlockState state, Level level, BlockPos pos, Player player, BlockHitResult hit) {
		if (player instanceof ServerPlayer server && level.getBlockEntity(pos) instanceof NuclearDeviceBlockEntity device) {
			ServerPlayNetworking.send(server, new OpenDeviceScreenPayload(pos, device.settings(), mayConfigure(server)));
		}
		return InteractionResult.SUCCESS;
	}

	public static boolean mayIgnite(Player player) {
		return player.isCreative() || GameplayConfig.get().survivalIgnition;
	}

	public static boolean mayConfigure(ServerPlayer player) {
		return player.isCreative() || GameplayConfig.get().everyoneCanConfigure || player.permissions().hasPermission(Permissions.COMMANDS_GAMEMASTER);
	}

	/** Replaces the block with a live device. Returns false if there is no device at {@code pos}. */
	public static boolean arm(ServerLevel level, BlockPos pos, @Nullable LivingEntity igniter) {
		BlockState state = level.getBlockState(pos);
		if (!(state.getBlock() instanceof NuclearDeviceBlock) || !(level.getBlockEntity(pos) instanceof NuclearDeviceBlockEntity device)) {
			return false;
		}
		DeviceSettings settings = device.settings();
		// Removed first: the entity must not collide with, or be armed twice by, the block it came from.
		level.removeBlock(pos, false);
		NuclearDeviceEntity live = NuclearDeviceEntity.armed(level, pos, state, settings, igniter);
		level.addFreshEntity(live);
		level.playSound(null, pos, ModSounds.DEVICE_ARM, SoundSource.BLOCKS, 1.5F, 1.0F);
		return true;
	}

	@Override
	public boolean dropFromExplosion(Explosion explosion) {
		return false;
	}
}
