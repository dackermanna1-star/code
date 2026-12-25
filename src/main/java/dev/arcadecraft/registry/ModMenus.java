package dev.arcadecraft.registry;

import dev.arcadecraft.ArcadeCraft;
import dev.arcadecraft.menu.OperatorMenu;
import dev.arcadecraft.menu.RedemptionMenu;
import net.fabricmc.fabric.api.screenhandler.v1.ExtendedScreenHandlerType;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.world.inventory.MenuType;

public final class ModMenus {
	public static final MenuType<OperatorMenu> OPERATOR = Registry.register(BuiltInRegistries.MENU, ArcadeCraft.id("operator"),
			new ExtendedScreenHandlerType<>(OperatorMenu::new, OperatorMenu.OpenData.STREAM_CODEC));
	public static final MenuType<RedemptionMenu> REDEMPTION = Registry.register(BuiltInRegistries.MENU, ArcadeCraft.id("redemption"),
			new ExtendedScreenHandlerType<>(RedemptionMenu::new, RedemptionMenu.OpenData.STREAM_CODEC));

	private ModMenus() {
	}

	/** Loads the class, which registers every menu type. */
	public static void register() {
	}
}
