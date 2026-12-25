package dev.arcadecraft.menu;

import dev.arcadecraft.block.entity.ClawMachineBlockEntity;
import dev.arcadecraft.block.entity.GameMachineBlockEntity;
import dev.arcadecraft.registry.ModMenus;
import dev.arcadecraft.registry.ModSounds;
import dev.arcadecraft.sim.Difficulty;
import dev.arcadecraft.sim.PrizePit;
import net.fabricmc.fabric.api.screenhandler.v1.ExtendedScreenHandlerFactory;
import net.minecraft.core.BlockPos;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.chat.Component;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.Container;
import net.minecraft.world.SimpleContainer;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.inventory.AbstractContainerMenu;
import net.minecraft.world.inventory.ContainerData;
import net.minecraft.world.inventory.SimpleContainerData;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.item.ItemStack;
import org.jspecify.annotations.Nullable;

/** Operator panel: difficulty, price, coin box, statistics and, for claw machines, the prize stock. */
public final class OperatorMenu extends AbstractContainerMenu {
	public static final int BUTTON_DIFFICULTY_DOWN = 0;
	public static final int BUTTON_DIFFICULTY_UP = 1;
	public static final int BUTTON_PRICE_DOWN = 2;
	public static final int BUTTON_PRICE_UP = 3;
	public static final int BUTTON_COLLECT = 4;
	public static final int BUTTON_AUTO_RESTOCK = 5;
	public static final int BUTTON_FILL = 6;

	private static final int DATA_DIFFICULTY = 0;
	private static final int DATA_PRICE = 1;
	private static final int DATA_COINS = 2;
	private static final int DATA_PLAYS = 3;
	private static final int DATA_TICKETS = 4;
	private static final int DATA_AUTO_RESTOCK = 5;
	private static final int DATA_WINS = 6;
	private static final int DATA_COUNT = 7;

	public static final int STOCK_X = 26;
	public static final int STOCK_Y = 80;
	public static final int STOCK_COLUMNS = 7;

	private final @Nullable GameMachineBlockEntity machine;
	private final Container stock;
	private final ContainerData data;
	private final boolean claw;

	/** What the client needs before the first sync. */
	public record OpenData(BlockPos pos, boolean claw) {
		public static final StreamCodec<RegistryFriendlyByteBuf, OpenData> STREAM_CODEC = StreamCodec.composite(
				BlockPos.STREAM_CODEC, OpenData::pos, ByteBufCodecs.BOOL, OpenData::claw, OpenData::new);
	}

	public OperatorMenu(int containerId, Inventory inventory, OpenData open) {
		this(containerId, inventory, null, new SimpleContainer(PrizePit.CAPACITY), new SimpleContainerData(DATA_COUNT), open.claw());
	}

	private OperatorMenu(int containerId, Inventory inventory, @Nullable GameMachineBlockEntity machine, Container stock, ContainerData data, boolean claw) {
		super(ModMenus.OPERATOR, containerId);
		this.machine = machine;
		this.stock = stock;
		this.data = data;
		this.claw = claw;
		if (claw) {
			for (int slot = 0; slot < PrizePit.CAPACITY; slot++) {
				addSlot(new StockSlot(stock, slot, STOCK_X + slot % STOCK_COLUMNS * 18, STOCK_Y + slot / STOCK_COLUMNS * 18));
			}
		}
		addStandardInventorySlots(inventory, 8, inventoryTop(claw));
		addDataSlots(data);
	}

	public static int inventoryTop(boolean claw) {
		return claw ? 148 : 92;
	}

	public static void open(ServerPlayer player, GameMachineBlockEntity machine) {
		boolean claw = machine instanceof ClawMachineBlockEntity;
		player.openMenu(new ExtendedScreenHandlerFactory<OpenData>() {
			@Override
			public OpenData getScreenOpeningData(ServerPlayer opener) {
				return new OpenData(machine.getBlockPos(), claw);
			}

			@Override
			public Component getDisplayName() {
				return Component.translatable("container.arcadecraft.operator", machine.getBlockState().getBlock().getName());
			}

			@Override
			public AbstractContainerMenu createMenu(int containerId, Inventory inventory, Player opener) {
				Container stock = machine instanceof ClawMachineBlockEntity clawMachine ? clawMachine : new SimpleContainer(0);
				OperatorMenu menu = new OperatorMenu(containerId, inventory, machine, stock, new MachineData(machine), claw);
				machine.setService(menu);
				return menu;
			}
		});
	}

	@Override
	public boolean clickMenuButton(Player player, int id) {
		if (machine == null || !(player instanceof ServerPlayer serverPlayer) || !machine.canOperate(player)) {
			return false;
		}
		switch (id) {
			case BUTTON_DIFFICULTY_DOWN -> machine.setDifficulty(Difficulty.byIndex(machine.difficulty().ordinal() - 1));
			case BUTTON_DIFFICULTY_UP -> machine.setDifficulty(Difficulty.byIndex(machine.difficulty().ordinal() + 1));
			case BUTTON_PRICE_DOWN -> machine.setPrice(machine.price() - 1);
			case BUTTON_PRICE_UP -> machine.setPrice(machine.price() + 1);
			case BUTTON_COLLECT -> machine.collectCoins(serverPlayer);
			case BUTTON_AUTO_RESTOCK -> {
				if (!(machine instanceof ClawMachineBlockEntity clawMachine)) {
					return false;
				}
				clawMachine.setAutoRestock(!clawMachine.autoRestock());
			}
			case BUTTON_FILL -> {
				// Free prizes from the pool are a creative-only shortcut; survival owners stock by hand.
				if (!(machine instanceof ClawMachineBlockEntity clawMachine) || !player.hasInfiniteMaterials()) {
					return false;
				}
				clawMachine.restock();
			}
			default -> {
				return false;
			}
		}
		player.level().playSound(null, machine.getBlockPos(), ModSounds.BUTTON_CLICK, SoundSource.BLOCKS, 0.5F, 1.2F);
		return true;
	}

	@Override
	public ItemStack quickMoveStack(Player player, int index) {
		Slot slot = slots.get(index);
		if (!slot.hasItem()) {
			return ItemStack.EMPTY;
		}
		ItemStack stack = slot.getItem();
		ItemStack original = stack.copy();
		int stockSize = claw ? PrizePit.CAPACITY : 0;
		boolean moved = index < stockSize
				? moveItemStackTo(stack, stockSize, slots.size(), true)
				: moveItemStackTo(stack, 0, stockSize, false);
		if (!moved) {
			return ItemStack.EMPTY;
		}
		slot.setByPlayer(stack.isEmpty() ? ItemStack.EMPTY : stack);
		return original;
	}

	@Override
	public boolean stillValid(Player player) {
		return machine == null || machine.canOperate(player) && Container.stillValidBlockEntity(machine, player);
	}

	@Override
	public void removed(Player player) {
		super.removed(player);
		if (machine != null && machine.service() == this) {
			machine.setService(null);
		}
	}

	public boolean isClaw() {
		return claw;
	}

	public Difficulty difficulty() {
		return Difficulty.byIndex(data.get(DATA_DIFFICULTY));
	}

	public int price() {
		return data.get(DATA_PRICE);
	}

	public int coins() {
		return data.get(DATA_COINS);
	}

	public int plays() {
		return data.get(DATA_PLAYS);
	}

	public int tickets() {
		return data.get(DATA_TICKETS);
	}

	public boolean autoRestock() {
		return data.get(DATA_AUTO_RESTOCK) != 0;
	}

	public int wins() {
		return data.get(DATA_WINS);
	}

	/** Stock slots bypass the block entity's hopper restrictions. */
	private static final class StockSlot extends Slot {
		private StockSlot(Container container, int slot, int x, int y) {
			super(container, slot, x, y);
		}

		@Override
		public boolean mayPlace(ItemStack stack) {
			return true;
		}
	}

	/** Live view of the machine; values travel as shorts, so counters saturate instead of wrapping. */
	private record MachineData(GameMachineBlockEntity machine) implements ContainerData {
		@Override
		public int get(int index) {
			ClawMachineBlockEntity claw = machine instanceof ClawMachineBlockEntity clawMachine ? clawMachine : null;
			int value = switch (index) {
				case DATA_DIFFICULTY -> machine.difficulty().ordinal();
				case DATA_PRICE -> machine.price();
				case DATA_COINS -> machine.coins();
				case DATA_PLAYS -> machine.plays();
				case DATA_TICKETS -> machine.ticketsPaid();
				case DATA_AUTO_RESTOCK -> claw != null && claw.autoRestock() ? 1 : 0;
				case DATA_WINS -> claw != null ? claw.wins() : 0;
				default -> 0;
			};
			return Math.min(value, Short.MAX_VALUE);
		}

		@Override
		public void set(int index, int value) {
		}

		@Override
		public int getCount() {
			return DATA_COUNT;
		}
	}
}
