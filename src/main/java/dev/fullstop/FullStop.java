package dev.fullstop;

import dev.fullstop.entity.RunOnEntity;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerLifecycleEvents;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerTickEvents;
import net.fabricmc.fabric.api.networking.v1.ServerPlayConnectionEvents;
import net.fabricmc.fabric.api.object.builder.v1.entity.FabricDefaultAttributeRegistry;
import net.minecraft.resources.Identifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** FULL STOP: every fight is exactly one sentence long. */
public class FullStop implements ModInitializer {
	public static final String ID = "fullstop";
	public static final Logger LOG = LoggerFactory.getLogger("Full Stop");

	public static Identifier id(String path) {
		return Identifier.fromNamespaceAndPath(ID, path);
	}

	@Override
	public void onInitialize() {
		Config.load();
		ModSounds.init();
		Hero.init();
		ModContent.init();
		FabricDefaultAttributeRegistry.register(ModContent.RUN_ON, RunOnEntity.createAttributes());
		Net.init();
		HeroCommand.init();

		ServerTickEvents.END_SERVER_TICK.register(server -> {
			TimeStop.tickServer();
			WorldTasks.tick();
			server.getPlayerList().getPlayers().forEach(HeroServer::tick);
		});
		ServerPlayConnectionEvents.DISCONNECT.register((handler, server) -> HeroServer.forget(handler.player));
		ServerLifecycleEvents.SERVER_STOPPED.register(server -> {
			WorldTasks.clear();
			TimeStop.clearServer();
			HeroServer.clear();
		});
	}
}
