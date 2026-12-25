package dev.crumplezone;

import dev.crumplezone.car.CarModel;
import dev.crumplezone.car.CarSpec;
import dev.crumplezone.car.CarSpecs;
import dev.crumplezone.command.CrumpleCommand;
import dev.crumplezone.config.Config;
import dev.crumplezone.entity.CarManager;
import dev.crumplezone.net.Net;
import dev.crumplezone.registry.ModBlocks;
import dev.crumplezone.registry.ModEntities;
import dev.crumplezone.registry.ModItems;
import dev.crumplezone.registry.ModSounds;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.command.v2.CommandRegistrationCallback;
import net.minecraft.resources.Identifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public final class CrumpleZone implements ModInitializer {
	public static final String ID = "crumplezone";
	public static final Logger LOG = LoggerFactory.getLogger("Crumple Zone");

	public static Identifier id(String path) {
		return Identifier.fromNamespaceAndPath(ID, path);
	}

	@Override
	public void onInitialize() {
		Config.load();
		ModSounds.register();
		ModBlocks.register();
		ModEntities.register();
		ModItems.register();
		Net.register();
		CarManager.register();
		CommandRegistrationCallback.EVENT.register((dispatcher, access, environment) -> CrumpleCommand.register(dispatcher));

		// Working out how a car's structure hangs together takes a moment, so get it done before anyone needs one.
		Thread warmUp = new Thread(() -> {
			for (CarSpec spec : CarSpecs.all()) {
				CarModel.of(spec);
			}
		}, "Crumple Zone warm-up");
		warmUp.setDaemon(true);
		warmUp.start();
	}
}
