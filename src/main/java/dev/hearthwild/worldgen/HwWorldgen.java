package dev.hearthwild.worldgen;

import dev.hearthwild.Hearthwild;
import dev.hearthwild.block.HwBlocks;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;

/** Registers world generation types. */
public final class HwWorldgen {
	private HwWorldgen() {
	}

	public static void register() {
		Registry.register(BuiltInRegistries.BIOME_SOURCE, Hearthwild.id("regions"), RegionBiomeSource.CODEC);
		Registry.register(BuiltInRegistries.CHUNK_GENERATOR, Hearthwild.id("landscape"), HearthwildGenerator.CODEC);
		feature("roadside", new RoadsideFeature());
		feature("rocks", new RockFeature());
		feature("trees", new TreeFeature());
		feature("undergrowth", new UndergrowthFeature());
		feature("details", new DetailFeature());
		HwBlocks.treeGrower = TreeFeature::growSapling;
	}

	private static void feature(String name, ChunkFeature f) {
		Registry.register(BuiltInRegistries.FEATURE, Hearthwild.id(name), f);
	}
}
