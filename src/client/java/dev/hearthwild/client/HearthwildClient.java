package dev.hearthwild.client;

import dev.hearthwild.block.CatalogEntry;
import dev.hearthwild.block.HwBlocks;
import dev.hearthwild.Hearthwild;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.resource.v1.ResourceLoader;
import net.fabricmc.fabric.api.resource.v1.pack.PackActivationType;
import net.fabricmc.loader.api.FabricLoader;
import net.fabricmc.loader.api.ModContainer;
import net.minecraft.network.chat.Component;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.resources.ResourceManagerReloadListener;
import net.fabricmc.fabric.api.client.rendering.v1.BlockRenderLayerMap;
import net.fabricmc.fabric.api.client.rendering.v1.ColorProviderRegistry;
import net.minecraft.client.color.block.BlockColor;
import net.minecraft.client.renderer.BiomeColors;
import net.minecraft.client.renderer.chunk.ChunkSectionLayer;
import net.minecraft.world.level.block.Block;

public final class HearthwildClient implements ClientModInitializer {
	private static final int GRASS = 0xFF7DB04E;

	@Override
	public void onInitializeClient() {
		ModContainer mod = FabricLoader.getInstance().getModContainer(Hearthwild.ID).orElseThrow();
		ResourceLoader.registerBuiltinPack(Hearthwild.id("living_world"), mod, Component.translatable("resourcePack.hearthwild.living_world.name"), PackActivationType.DEFAULT_ENABLED);
		ResourceLoader.registerBuiltinPack(Hearthwild.id("materials"), mod, Component.translatable("resourcePack.hearthwild.materials.name"), PackActivationType.DEFAULT_ENABLED);
		ResourceLoader.get(PackType.CLIENT_RESOURCES).registerReloader(Hearthwild.id("terrain_shader"), (ResourceManagerReloadListener) Weather::onResources);
		ClientTickEvents.END_CLIENT_TICK.register(mc -> {
			if (!mc.isPaused()) {
				Weather.tick(mc);
			}
			Soundscape.tick(mc);
		});
		Sway.register();
		for (CatalogEntry e : HwBlocks.ENTRIES.values()) {
			Block b = HwBlocks.get(e.id);
			switch (e.layer) {
				case "cutout" -> BlockRenderLayerMap.putBlock(b, ChunkSectionLayer.CUTOUT);
				case "translucent" -> BlockRenderLayerMap.putBlock(b, ChunkSectionLayer.TRANSLUCENT);
				default -> { }
			}
			if (e.tint != null) {
				int fallback = e.color < 0 ? GRASS : 0xFF000000 | e.color;
				BlockColor c = e.tint.equals("grass")
					? (s, level, pos, i) -> level == null || pos == null ? fallback : BiomeColors.getAverageGrassColor(level, pos)
					: (s, level, pos, i) -> level == null || pos == null ? fallback : BiomeColors.getAverageFoliageColor(level, pos);
				ColorProviderRegistry.BLOCK.register(c, b);
			}
		}
	}
}
