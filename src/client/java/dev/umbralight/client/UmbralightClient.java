package dev.umbralight.client;

import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.command.v2.ClientCommandManager;
import net.fabricmc.fabric.api.client.command.v2.ClientCommandRegistrationCallback;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientChunkEvents;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.resource.v1.ResourceLoader;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.components.debug.DebugScreenEntries;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.resources.ResourceManagerReloadListener;

import dev.umbralight.Umbralight;
import dev.umbralight.client.config.UmbraConfig;
import dev.umbralight.client.config.UmbraConfigScreen;
import dev.umbralight.client.engine.LightSources;
import dev.umbralight.client.engine.LightingEngine;
import dev.umbralight.client.flashlight.FlashlightHud;
import dev.umbralight.client.flashlight.FlashlightKeys;

public final class UmbralightClient implements ClientModInitializer {
	@Override
	public void onInitializeClient() {
		UmbraConfig.load();
		FlashlightKeys.register();
		FlashlightHud.register();

		ClientTickEvents.END_CLIENT_TICK.register(minecraft -> {
			FlashlightKeys.tick(minecraft);
			LightingEngine.get().tick(minecraft);
		});
		ClientChunkEvents.CHUNK_LOAD.register((level, chunk) -> LightingEngine.get().chunkLoaded(level, chunk.getPos().x, chunk.getPos().z));
		ResourceLoader.get(PackType.CLIENT_RESOURCES).registerReloader(Umbralight.id("light_sources"), (ResourceManagerReloadListener) resources -> {
			LightSources.reload(resources);
			LightingEngine.get().recover();
		});
		ClientCommandRegistrationCallback.EVENT.register((dispatcher, registries) -> dispatcher.register(
			ClientCommandManager.literal("umbralight").executes(context -> {
				Minecraft minecraft = context.getSource().getClient();
				// The chat screen closes itself after running a command, so open ours afterwards.
				minecraft.schedule(() -> minecraft.setScreen(new UmbraConfigScreen(null)));
				return 1;
			})
		));
		DebugScreenEntries.register(Umbralight.id("lighting"), (lines, level, clientChunk, serverChunk) -> lines.addLine("Umbralight: " + LightingEngine.get().describe()));
	}
}
