package dev.criticality;

import dev.criticality.command.CriticalityCommand;
import dev.criticality.config.GameplayConfig;
import dev.criticality.detonation.DetonationManager;
import dev.criticality.network.Networking;
import dev.criticality.registry.ModBlocks;
import dev.criticality.registry.ModEntities;
import dev.criticality.registry.ModItems;
import dev.criticality.registry.ModRegistries;
import dev.criticality.registry.ModSounds;
import net.fabricmc.api.ModInitializer;
import net.minecraft.resources.Identifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** Common entry point: content, synchronisation and the authoritative server simulation. */
public final class Criticality implements ModInitializer {
	public static final String MOD_ID = "criticality";
	public static final Logger LOGGER = LoggerFactory.getLogger("Criticality");

	public static Identifier id(String path) {
		return Identifier.fromNamespaceAndPath(MOD_ID, path);
	}

	@Override
	public void onInitialize() {
		GameplayConfig.load();
		ModRegistries.init();
		ModSounds.init();
		ModBlocks.init();
		ModEntities.init();
		ModItems.init();
		Networking.init();
		DetonationManager.init();
		CriticalityCommand.init();
	}
}
