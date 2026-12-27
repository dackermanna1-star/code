package dev.wherespaceexists;

import dev.wherespaceexists.terrain.PlanetTileService;
import dev.wherespaceexists.terrain.TilePayload;
import dev.wherespaceexists.terrain.TileRequestPayload;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerLifecycleEvents;
import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import net.fabricmc.fabric.api.networking.v1.ServerPlayConnectionEvents;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.resources.Identifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public final class WhereSpaceExists implements ModInitializer {
	public static final String ID = "wherespaceexists";
	public static final Logger LOGGER = LoggerFactory.getLogger("Where Space Exists");

	public static Identifier id(String path) {
		return Identifier.fromNamespaceAndPath(ID, path);
	}

	@Override
	public void onInitialize() {
		PayloadTypeRegistry.playC2S().register(TileRequestPayload.TYPE, TileRequestPayload.CODEC);
		PayloadTypeRegistry.playS2C().register(TilePayload.TYPE, TilePayload.CODEC);

		PlanetTileService tiles = new PlanetTileService();
		ServerPlayNetworking.registerGlobalReceiver(TileRequestPayload.TYPE, (payload, context) -> tiles.request(context.player(), payload));
		ServerPlayConnectionEvents.DISCONNECT.register((handler, server) -> tiles.forget(handler.getPlayer().getUUID()));
		ServerLifecycleEvents.SERVER_STOPPING.register(server -> tiles.stop());
	}
}
