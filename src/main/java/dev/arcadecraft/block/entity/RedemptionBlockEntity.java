package dev.arcadecraft.block.entity;

import dev.arcadecraft.config.ArcadeConfig;
import dev.arcadecraft.config.PrizeOffer;
import dev.arcadecraft.data.ArcadeSavedData;
import dev.arcadecraft.menu.RedemptionMenu;
import dev.arcadecraft.registry.ModBlockEntities;
import dev.arcadecraft.registry.ModItems;
import dev.arcadecraft.registry.ModSounds;
import java.util.ArrayList;
import java.util.List;
import net.minecraft.ChatFormatting;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;

/** Prize counter: swallows tickets into the player's account and trades them for prizes. */
public final class RedemptionBlockEntity extends MachineBlockEntity {
	public static final int SHELF_SLOTS = 9;
	public static final int EVENT_TICKETS = 1;
	public static final int EVENT_PRIZE = 2;
	private static final int REFRESH_INTERVAL = 200;

	private final List<ItemStack> display = new ArrayList<>();
	private int feedTimer;
	private int fedTickets;
	private int prizeTimer;

	public RedemptionBlockEntity(BlockPos pos, BlockState state) {
		super(ModBlockEntities.REDEMPTION, pos, state);
	}

	@Override
	public void interact(ServerPlayer player) {
		RedemptionMenu.open(player, this);
	}

	@Override
	public void openOperatorPanel(ServerPlayer player) {
		interact(player);
	}

	@Override
	public boolean acceptsItem(ItemStack stack) {
		return stack.is(ModItems.ARCADE_TICKET);
	}

	@Override
	public void insertItem(ServerPlayer player, ItemStack stack) {
		int amount = stack.getCount();
		stack.setCount(0);
		int balance = deposit(player, amount);
		player.displayClientMessage(Component.translatable("message.arcadecraft.tickets_inserted", amount, balance).withStyle(ChatFormatting.GOLD), true);
	}

	/** Credits tickets and plays the feed animation. Returns the new balance. */
	public int deposit(ServerPlayer player, int amount) {
		int balance = ArcadeSavedData.get(player.level().getServer()).deposit(player.getUUID(), amount);
		countTickets(amount);
		play(ModSounds.TICKETS_INSERT, 0.8F, 1);
		level.blockEvent(worldPosition, getBlockState().getBlock(), EVENT_TICKETS, Math.min(amount, 255));
		return balance;
	}

	/** Hands a purchased prize out through the tray. */
	public void dispense(ServerPlayer player, ItemStack prize) {
		countPlay();
		eject(prize, 25.2, 5.5, player.getUUID());
		play(ModSounds.REDEEM, 0.9F, 1);
		level.blockEvent(worldPosition, getBlockState().getBlock(), EVENT_PRIZE, 0);
	}

	@Override
	public boolean triggerEvent(int id, int value) {
		if (id == EVENT_TICKETS) {
			feedTimer = 30;
			fedTickets = value;
			return true;
		}
		if (id == EVENT_PRIZE) {
			prizeTimer = 60;
			return true;
		}
		return super.triggerEvent(id, value);
	}

	@Override
	public void onPlaced(ServerPlayer placer) {
		refreshDisplay();
		super.onPlaced(placer);
	}

	private boolean refreshDisplay() {
		List<ItemStack> items = new ArrayList<>();
		List<PrizeOffer> offers = ArcadeConfig.get().prizeOffers();
		// Fill the shelves with the most valuable prizes.
		offers.stream().sorted((a, b) -> Integer.compare(b.cost(), a.cost())).limit(SHELF_SLOTS).forEach(offer -> items.add(offer.prize()));
		if (ItemStack.listMatches(items, display)) {
			return false;
		}
		display.clear();
		display.addAll(items);
		return true;
	}

	@Override
	public void serverTick(ServerLevel level) {
		super.serverTick(level);
		// Picks up config reloads without tracking every placed machine.
		if (age % REFRESH_INTERVAL == 1 && refreshDisplay()) {
			sync();
		}
	}

	@Override
	public void clientTick() {
		super.clientTick();
		if (feedTimer > 0) {
			feedTimer--;
		}
		if (prizeTimer > 0) {
			prizeTimer--;
		}
	}

	public List<ItemStack> display() {
		return display;
	}

	public int feedTimer() {
		return feedTimer;
	}

	public int fedTickets() {
		return fedTickets;
	}

	public int prizeTimer() {
		return prizeTimer;
	}

	@Override
	protected void saveForClient(ValueOutput output) {
		super.saveForClient(output);
		output.store("Display", ItemStack.OPTIONAL_CODEC.listOf(), display);
	}

	@Override
	protected void loadAdditional(ValueInput input) {
		super.loadAdditional(input);
		input.read("Display", ItemStack.OPTIONAL_CODEC.listOf()).ifPresent(items -> {
			display.clear();
			display.addAll(items);
		});
	}
}
