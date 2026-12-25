package dev.arcadecraft;

import dev.arcadecraft.command.ArcadeCommand;
import dev.arcadecraft.config.ArcadeConfig;
import dev.arcadecraft.network.ArcadeNetworking;
import dev.arcadecraft.registry.ModBlockEntities;
import dev.arcadecraft.registry.ModBlocks;
import dev.arcadecraft.registry.ModCreativeTab;
import dev.arcadecraft.registry.ModItems;
import dev.arcadecraft.registry.ModMenus;
import dev.arcadecraft.registry.ModSounds;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.command.v2.CommandRegistrationCallback;
import net.minecraft.resources.Identifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public final class ArcadeCraft implements ModInitializer {
	public static final String MOD_ID = "arcadecraft";
	public static final Logger LOGGER = LoggerFactory.getLogger("ArcadeCraft");

	public static Identifier id(String path) {
		return Identifier.fromNamespaceAndPath(MOD_ID, path);
	}

	@Override
	public void onInitialize() {
		ArcadeConfig.load();
		ModSounds.register();
		ModBlocks.register();
		ModItems.register();
		ModBlockEntities.register();
		ModMenus.register();
		ModCreativeTab.register();
		ArcadeNetworking.registerCommon();
		CommandRegistrationCallback.EVENT.register((dispatcher, access, environment) -> ArcadeCommand.register(dispatcher));
	}
}
