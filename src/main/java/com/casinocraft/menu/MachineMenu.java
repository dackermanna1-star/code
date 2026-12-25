package com.casinocraft.menu;

import com.casinocraft.block.MachineBlock;
import com.casinocraft.block.entity.MachineBlockEntity;
import com.casinocraft.network.CasinoNetworking;
import java.util.Arrays;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.inventory.AbstractContainerMenu;
import net.minecraft.world.inventory.MenuType;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.item.ItemStack;
import org.jspecify.annotations.Nullable;

/**
 * Session of one player at one machine. The menu exposes the player's inventory through hidden slots, because the money
 * in it changes while the interface is open and vanilla only synchronises slots of the open menu.
 */
public class MachineMenu extends AbstractContainerMenu {
	private final @Nullable MachineBlockEntity machine;
	private final Player player;
	private long[] data = new long[MenuData.SIZE];
	private long @Nullable [] sentData;

	public MachineMenu(MenuType<?> type, int containerId, Inventory inventory, @Nullable MachineBlockEntity machine) {
		super(type, containerId);
		this.machine = machine;
		this.player = inventory.player;
		for (int slot = 0; slot < Inventory.INVENTORY_SIZE; slot++) {
			this.addSlot(new HiddenSlot(inventory, slot));
		}
	}

	public static MachineMenu forClient(MenuType<?> type, int containerId, Inventory inventory, BlockPos pos) {
		return new MachineMenu(type, containerId, inventory, MachineBlock.machineAt(inventory.player.level(), pos));
	}

	/** Never null on the server; on the client it is missing if the machine vanished before the screen opened. */
	public @Nullable MachineBlockEntity machine() {
		return this.machine;
	}

	public long get(int index) {
		return this.data[index];
	}

	/** Called on the client when the server sent new values. */
	public void receiveData(long[] values) {
		this.data = Arrays.copyOf(values, MenuData.SIZE);
	}

	@Override
	public void broadcastChanges() {
		super.broadcastChanges();
		if (this.machine != null && this.player instanceof ServerPlayer serverPlayer) {
			this.machine.writeMenuData(serverPlayer, this.data);
			if (!Arrays.equals(this.data, this.sentData)) {
				this.sentData = this.data.clone();
				CasinoNetworking.sendMenuData(serverPlayer, this.containerId, this.sentData);
			}
		}
	}

	/** Runs a request from the client. */
	public void handle(ServerPlayer sender, MachineAction action, int a, int b) {
		if (this.machine != null && this.stillValid(sender)) {
			this.machine.handleAction(sender, action, a, b);
			this.broadcastChanges();
		}
	}

	@Override
	public boolean stillValid(Player player) {
		return this.machine != null && !this.machine.isRemoved()
			&& player.level() == this.machine.getLevel()
			&& player.distanceToSqr(this.machine.center()) < 8 * 8;
	}

	@Override
	public void removed(Player player) {
		super.removed(player);
		if (this.machine != null && player instanceof ServerPlayer serverPlayer) {
			this.machine.onMenuClosed(serverPlayer);
		}
	}

	@Override
	public ItemStack quickMoveStack(Player player, int index) {
		return ItemStack.EMPTY;
	}

	private static final class HiddenSlot extends Slot {
		HiddenSlot(Inventory inventory, int slot) {
			super(inventory, slot, 0, 0);
		}

		@Override
		public boolean isActive() {
			return false;
		}
	}
}
