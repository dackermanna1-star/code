package com.casinocraft;

import com.casinocraft.block.MachineBlock;
import com.casinocraft.command.CasinoCommand;
import com.casinocraft.config.CasinoConfig;
import com.casinocraft.ledger.CasinoLedger;
import com.casinocraft.network.CasinoNetworking;
import com.casinocraft.registry.ModBlockEntities;
import com.casinocraft.registry.ModBlocks;
import com.casinocraft.registry.ModItems;
import com.casinocraft.registry.ModMenus;
import com.casinocraft.registry.ModSounds;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.command.v2.CommandRegistrationCallback;
import net.fabricmc.fabric.api.entity.event.v1.ServerPlayerEvents;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerTickEvents;
import net.fabricmc.fabric.api.event.player.UseBlockCallback;
import net.fabricmc.fabric.api.networking.v1.ServerPlayConnectionEvents;
import net.minecraft.resources.Identifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public final class CasinoCraft implements ModInitializer {
	public static final String MOD_ID = "casinocraft";
	public static final Logger LOGGER = LoggerFactory.getLogger("CasinoCraft");

	public static Identifier id(String path) {
		return Identifier.fromNamespaceAndPath(MOD_ID, path);
	}

	@Override
	public void onInitialize() {
		CasinoConfig.loadOrCreate();
		ModSounds.register();
		ModBlocks.register();
		ModItems.register();
		ModBlockEntities.register();
		ModMenus.register();
		CasinoNetworking.registerServer();

		CommandRegistrationCallback.EVENT.register((dispatcher, access, environment) -> CasinoCommand.register(dispatcher));
		UseBlockCallback.EVENT.register(MachineBlock::onSneakUse);
		ServerTickEvents.END_SERVER_TICK.register(CasinoNetworking::tickJackpots);
		ServerPlayerEvents.AFTER_RESPAWN.register((oldPlayer, newPlayer, alive) -> CasinoLedger.get(newPlayer.level().getServer()).payPending(newPlayer));
		ServerPlayConnectionEvents.JOIN.register((handler, sender, server) -> {
			CasinoNetworking.sendWelcome(handler.getPlayer());
			CasinoLedger.get(server).payPending(handler.getPlayer());
		});
	}
}
