package dev.wherespaceexists.client;

import dev.wherespaceexists.WhereSpaceExists;
import dev.wherespaceexists.client.planet.PlanetRenderer;
import dev.wherespaceexists.terrain.TilePayload;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientChunkEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayConnectionEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.fabricmc.fabric.api.resource.v1.ResourceLoader;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.resources.ResourceManagerReloadListener;

public final class WhereSpaceExistsClient implements ClientModInitializer {
	@Override
	public void onInitializeClient() {
		PlanetPipelines.init();
		// Creating the renderer starts its one-off calculations, so they are done long before a world opens.
		PlanetRenderer planet = PlanetRenderer.get();
		ClientPlayNetworking.registerGlobalReceiver(TilePayload.TYPE, (tile, context) -> planet.receive(tile));
		ClientChunkEvents.CHUNK_LOAD.register((level, chunk) -> planet.chunkChanged(chunk.getPos().x, chunk.getPos().z));
		ClientPlayConnectionEvents.DISCONNECT.register((handler, client) -> client.execute(() -> planet.setLevel(null)));
		ResourceLoader.get(PackType.CLIENT_RESOURCES).registerReloader(WhereSpaceExists.id("terrain_colors"),
				(ResourceManagerReloadListener) resources -> planet.forgetColors());
	}
}
