package net.alicemod;

import net.alicemod.command.AliceCommand;
import net.alicemod.dialogue.DialogueLoader;
import net.alicemod.dialogue.provider.ResponseProviders;
import net.alicemod.network.AliceNetworking;
import net.alicemod.registry.ModEntities;
import net.alicemod.world.AliceEvents;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.resource.v1.ResourceLoader;
import net.minecraft.resources.Identifier;
import net.minecraft.server.packs.PackType;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public final class AliceMod implements ModInitializer {
	public static final String MOD_ID = "alice";
	public static final Logger LOGGER = LoggerFactory.getLogger("Alice");

	public static Identifier id(String path) {
		return Identifier.fromNamespaceAndPath(MOD_ID, path);
	}

	@Override
	public void onInitialize() {
		ModEntities.register();
		AliceNetworking.register();
		AliceEvents.register();
		AliceCommand.register();
		ResourceLoader.get(PackType.SERVER_DATA).registerReloader(id("dialogue"), new DialogueLoader());
		ResponseProviders.discover();
		AliceConfig.get();
	}
}
