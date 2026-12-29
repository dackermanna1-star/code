package dev.umbralight;

import net.fabricmc.api.ModInitializer;
import net.minecraft.resources.Identifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import dev.umbralight.config.GameplayConfig;
import dev.umbralight.item.UmbraItems;
import dev.umbralight.network.FlashlightActionPayload;

public final class Umbralight implements ModInitializer {
	public static final String MOD_ID = "umbralight";
	public static final Logger LOGGER = LoggerFactory.getLogger("Umbralight");

	@Override
	public void onInitialize() {
		GameplayConfig.load();
		UmbraItems.register();
		FlashlightActionPayload.register();
	}

	public static Identifier id(String path) {
		return Identifier.fromNamespaceAndPath(MOD_ID, path);
	}
}
