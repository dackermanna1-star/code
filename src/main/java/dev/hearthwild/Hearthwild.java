package dev.hearthwild;

import dev.hearthwild.block.HwBlocks;
import dev.hearthwild.worldgen.HwWorldgen;
import net.fabricmc.api.ModInitializer;
import net.minecraft.resources.Identifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public final class Hearthwild implements ModInitializer {
	public static final String ID = "hearthwild";
	public static final Logger LOG = LoggerFactory.getLogger("Hearthwild");

	public static Identifier id(String path) {
		return Identifier.fromNamespaceAndPath(ID, path);
	}

	@Override
	public void onInitialize() {
		HwSounds.register();
		HwBlocks.register();
		HwWorldgen.register();
	}
}
