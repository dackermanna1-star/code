package com.casinocraft.registry;

import com.casinocraft.CasinoCraft;
import com.casinocraft.menu.MachineMenu;
import net.fabricmc.fabric.api.screenhandler.v1.ExtendedScreenHandlerType;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;

public final class ModMenus {
	public static final ExtendedScreenHandlerType<MachineMenu, BlockPos> SLOT_MACHINE = create("slot_machine");
	public static final ExtendedScreenHandlerType<MachineMenu, BlockPos> ROULETTE_TABLE = create("roulette_table");
	public static final ExtendedScreenHandlerType<MachineMenu, BlockPos> COIN_PUSHER = create("coin_pusher");

	private ModMenus() {
	}

	private static ExtendedScreenHandlerType<MachineMenu, BlockPos> create(String name) {
		// The factory needs the finished type, which only exists after construction.
		ExtendedScreenHandlerType<?, ?>[] self = new ExtendedScreenHandlerType<?, ?>[1];
		ExtendedScreenHandlerType<MachineMenu, BlockPos> type = new ExtendedScreenHandlerType<>(
			(containerId, inventory, pos) -> MachineMenu.forClient(self[0], containerId, inventory, pos), BlockPos.STREAM_CODEC
		);
		self[0] = type;
		return Registry.register(BuiltInRegistries.MENU, CasinoCraft.id(name), type);
	}

	/** Loads the class, which registers the constants above. */
	public static void register() {
	}
}
