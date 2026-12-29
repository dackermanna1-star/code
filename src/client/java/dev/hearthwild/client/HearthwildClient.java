package dev.hearthwild.client;

import dev.hearthwild.block.CatalogEntry;
import dev.hearthwild.block.HwBlocks;
import net.fabricmc.api.ClientModInitializer;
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
