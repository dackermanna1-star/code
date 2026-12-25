package dev.arcadecraft.block.entity;

import dev.arcadecraft.ArcadeCraft;
import dev.arcadecraft.block.MachineBlock;
import dev.arcadecraft.config.ArcadeConfig;
import dev.arcadecraft.machine.MachineLayout;
import dev.arcadecraft.registry.ModItems;
import dev.arcadecraft.registry.ModSounds;
import dev.arcadecraft.sim.Difficulty;
import java.util.UUID;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.HolderLookup;
import net.minecraft.core.UUIDUtil;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.chat.Component;
import net.minecraft.network.protocol.Packet;
import net.minecraft.network.protocol.game.ClientGamePacketListener;
import net.minecraft.network.protocol.game.ClientboundBlockEntityDataPacket;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.server.permissions.Permissions;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.ProblemReporter;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.entity.BlockEntityType;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.storage.TagValueOutput;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/** State shared by every machine: ownership, operator settings, earnings and the coin box. */
public abstract class MachineBlockEntity extends BlockEntity {
	private @Nullable UUID owner;
	private Difficulty difficulty = Difficulty.NORMAL;
	private int price;
	private int coins;
	private int plays;
	private int ticketsPaid;
	/** Machine age in ticks on this side; drives idle animations. */
	protected int age;

	protected MachineBlockEntity(BlockEntityType<?> type, BlockPos pos, BlockState state) {
		super(type, pos, state);
	}

	// --- geometry ---

	public final Direction facing() {
		return getBlockState().getValue(MachineBlock.FACING);
	}

	public final MachineLayout layout() {
		return ((MachineBlock) getBlockState().getBlock()).layout();
	}

	/** World position of a machine-space pixel coordinate. */
	public final Vec3 toWorld(double x, double y, double z) {
		return MachineLayout.toWorld(worldPosition, facing(), x, y, z);
	}

	// --- interaction ---

	/** Runs once after the whole machine has been placed. */
	public void onPlaced(@Nullable ServerPlayer placer) {
		owner = placer == null ? null : placer.getUUID();
		difficulty = ArcadeConfig.get().defaultDifficulty();
		price = ArcadeConfig.get().general.defaultPrice;
		sync();
	}

	public abstract void interact(ServerPlayer player);

	/** Whether using this item on the machine should feed it in instead of playing. */
	public boolean acceptsItem(ItemStack stack) {
		return false;
	}

	public void insertItem(ServerPlayer player, ItemStack stack) {
	}

	public abstract void openOperatorPanel(ServerPlayer player);

	/** The owner runs the machine; server operators may service any machine. */
	public final boolean canOperate(Player player) {
		return player.getUUID().equals(owner) || player.permissions().hasPermission(Permissions.COMMANDS_GAMEMASTER)
				|| owner == null && player.hasInfiniteMaterials();
	}

	protected final void deny(ServerPlayer player, String message, Object... arguments) {
		player.displayClientMessage(Component.translatable(message, arguments), true);
		play(ModSounds.DENIED, 0.4F, 1);
	}

	// --- ticking ---

	public void serverTick(ServerLevel level) {
		age++;
	}

	public void clientTick() {
		age++;
	}

	public final int age() {
		return age;
	}

	// --- settings ---

	public final Difficulty difficulty() {
		return difficulty;
	}

	public final void setDifficulty(Difficulty difficulty) {
		this.difficulty = difficulty;
		sync();
	}

	public final int price() {
		return price;
	}

	public final void setPrice(int price) {
		this.price = Math.clamp(price, 0, ArcadeConfig.MAX_PRICE);
		sync();
	}

	public final int coins() {
		return coins;
	}

	public final int plays() {
		return plays;
	}

	public final int ticketsPaid() {
		return ticketsPaid;
	}

	protected final void countPlay() {
		plays++;
		setChanged();
	}

	protected final void countTickets(int amount) {
		ticketsPaid += amount;
		setChanged();
	}

	/** Takes the price from the player's inventory. Creative players play for free. */
	protected final boolean charge(ServerPlayer player) {
		if (price == 0 || player.hasInfiniteMaterials()) {
			return true;
		}
		var inventory = player.getInventory();
		if (inventory.countItem(ModItems.ARCADE_TOKEN) < price) {
			return false;
		}
		inventory.clearOrCountMatchingItems(stack -> stack.is(ModItems.ARCADE_TOKEN), price, player.inventoryMenu.getCraftSlots());
		coins += price;
		setChanged();
		play(ModSounds.COIN_INSERT, 0.8F, 1);
		return true;
	}

	/** Empties the coin box into the operator's inventory. */
	public final void collectCoins(ServerPlayer player) {
		give(player, ModItems.ARCADE_TOKEN, coins);
		coins = 0;
		setChanged();
	}

	protected static void give(ServerPlayer player, Item item, int amount) {
		ItemStack template = new ItemStack(item);
		while (amount > 0) {
			int count = Math.min(amount, template.getMaxStackSize());
			player.getInventory().placeItemBackInInventory(template.copyWithCount(count));
			amount -= count;
		}
	}

	// --- world effects ---

	protected final void play(SoundEvent sound, float volume, float pitch) {
		if (level != null) {
			Vec3 center = toWorld(layout().width() * 8, 20, layout().depth() * 16 - 4);
			level.playSound(null, center.x, center.y, center.z, sound, SoundSource.BLOCKS, volume, pitch);
		}
	}

	/** Pops an item out of a slot on the machine's front, reserved for one player for a few seconds. */
	protected final void eject(ItemStack stack, double x, double y, @Nullable UUID target) {
		if (level == null || stack.isEmpty()) {
			return;
		}
		Vec3 from = toWorld(x, y, layout().depth() * 16 + 3);
		Vec3 push = MachineLayout.rotate(0, 0.12, 0.10, facing());
		ItemEntity item = new ItemEntity(level, from.x, from.y - 0.12, from.z, stack, push.x, push.y, push.z);
		item.setPickUpDelay(10);
		item.setTarget(target);
		level.addFreshEntity(item);
	}

	// --- persistence and sync ---

	@Override
	protected void saveAdditional(ValueOutput output) {
		super.saveAdditional(output);
		output.storeNullable("Owner", UUIDUtil.CODEC, owner);
		output.putInt("Coins", coins);
		output.putInt("Plays", plays);
		output.putInt("TicketsPaid", ticketsPaid);
		saveShared(output);
	}

	/** Fields that are both saved to disk and sent to clients. */
	protected void saveShared(ValueOutput output) {
		output.putString("Difficulty", difficulty.id());
		output.putInt("Price", price);
	}

	/** Extra fields only clients need. */
	protected void saveForClient(ValueOutput output) {
	}

	@Override
	protected void loadAdditional(ValueInput input) {
		super.loadAdditional(input);
		owner = input.read("Owner", UUIDUtil.CODEC).orElse(null);
		coins = Math.max(0, input.getIntOr("Coins", 0));
		plays = input.getIntOr("Plays", 0);
		ticketsPaid = input.getIntOr("TicketsPaid", 0);
		difficulty = Difficulty.byId(input.getStringOr("Difficulty", "normal"));
		price = Math.clamp(input.getIntOr("Price", 0), 0, ArcadeConfig.MAX_PRICE);
	}

	@Override
	public final CompoundTag getUpdateTag(HolderLookup.Provider registries) {
		// Unlike the disk format this leaves out server-only fields such as the owner.
		try (ProblemReporter.ScopedCollector problems = new ProblemReporter.ScopedCollector(problemPath(), ArcadeCraft.LOGGER)) {
			TagValueOutput output = TagValueOutput.createWithContext(problems, registries);
			saveShared(output);
			saveForClient(output);
			return output.buildResult();
		}
	}

	@Override
	public final Packet<ClientGamePacketListener> getUpdatePacket() {
		return ClientboundBlockEntityDataPacket.create(this);
	}

	/** Saves the machine and refreshes every client that can see it. */
	public final void sync() {
		setChanged();
		if (level != null && !level.isClientSide()) {
			level.sendBlockUpdated(worldPosition, getBlockState(), getBlockState(), Block.UPDATE_CLIENTS);
		}
	}

	/** Items spilled when the machine is broken. */
	protected void dropContents(ServerLevel level) {
		int remaining = coins;
		coins = 0;
		while (remaining > 0) {
			int count = Math.min(remaining, 64);
			Block.popResource(level, worldPosition, new ItemStack(ModItems.ARCADE_TOKEN, count));
			remaining -= count;
		}
	}

	@Override
	public void preRemoveSideEffects(BlockPos pos, BlockState state) {
		super.preRemoveSideEffects(pos, state);
		if (level instanceof ServerLevel serverLevel) {
			dropContents(serverLevel);
		}
	}
}
