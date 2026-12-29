package dev.hearthwild.worldgen;

import dev.hearthwild.Hearthwild;
import dev.hearthwild.block.HwBlocks;
import dev.hearthwild.worldgen.build.PlotPiece;
import dev.hearthwild.worldgen.build.SitePlacement;
import dev.hearthwild.worldgen.build.SiteStructure;
import dev.hearthwild.worldgen.build.StreetPiece;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.level.levelgen.presets.WorldPreset;

/** Registers world generation types. */
public final class HwWorldgen {
	public static final ResourceKey<WorldPreset> PRESET = ResourceKey.create(Registries.WORLD_PRESET, Hearthwild.id("hearthwild"));

	private HwWorldgen() {
	}

	public static void register() {
		Registry.register(BuiltInRegistries.BIOME_SOURCE, Hearthwild.id("regions"), RegionBiomeSource.CODEC);
		Registry.register(BuiltInRegistries.CHUNK_GENERATOR, Hearthwild.id("landscape"), HearthwildGenerator.CODEC);
		Registry.register(BuiltInRegistries.STRUCTURE_TYPE, Hearthwild.id("site"), SiteStructure.TYPE);
		Registry.register(BuiltInRegistries.STRUCTURE_PLACEMENT, Hearthwild.id("sites"), SitePlacement.TYPE);
		Registry.register(BuiltInRegistries.STRUCTURE_PIECE, Hearthwild.id("plot"), PlotPiece.TYPE);
		Registry.register(BuiltInRegistries.STRUCTURE_PIECE, Hearthwild.id("streets"), StreetPiece.TYPE);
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
