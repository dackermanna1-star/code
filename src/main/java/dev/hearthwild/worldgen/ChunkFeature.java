package dev.hearthwild.worldgen;

import dev.hearthwild.landscape.Landscape;
import dev.hearthwild.landscape.Tile;
import net.minecraft.world.level.levelgen.feature.Feature;
import net.minecraft.world.level.levelgen.feature.FeaturePlaceContext;
import net.minecraft.world.level.levelgen.feature.configurations.NoneFeatureConfiguration;

/**
 * A feature that runs once per chunk and decides placement for the whole chunk itself, from the landscape. This
 * avoids thousands of placement-modifier evaluations and lets plants follow soil, slope, light and water.
 */
abstract class ChunkFeature extends Feature<NoneFeatureConfiguration> {
	ChunkFeature() {
		super(NoneFeatureConfiguration.CODEC);
	}

	@Override
	public final boolean place(FeaturePlaceContext<NoneFeatureConfiguration> ctx) {
		if (!(ctx.chunkGenerator() instanceof HearthwildGenerator g)) {
			return false;
		}
		Landscape land = g.landscape();
		if (land == null) {
			return false;
		}
		int cx = ctx.origin().getX() >> 4;
		int cz = ctx.origin().getZ() >> 4;
		Canvas canvas = new Canvas(ctx.level(), cx, cz);
		generate(canvas, land, land.tile(cx, cz));
		return true;
	}

	abstract void generate(Canvas canvas, Landscape land, Tile tile);
}
