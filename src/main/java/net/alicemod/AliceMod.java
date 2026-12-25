package net.alicemod;

import net.alicemod.registry.ModEntities;
import net.fabricmc.api.ModInitializer;
import net.minecraft.resources.Identifier;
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
	}
}
