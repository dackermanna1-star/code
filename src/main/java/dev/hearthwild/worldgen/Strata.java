package dev.hearthwild.worldgen;

import dev.hearthwild.block.HwBlocks;
import dev.hearthwild.landscape.Geology;
import dev.hearthwild.landscape.Hash;
import dev.hearthwild.landscape.Noise;
import dev.hearthwild.landscape.Rng;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;

/** Bedded rock sequences. Beds are gently folded by a slow warp, so they read as real strata on cliffs. */
final class Strata {
	private static final int PERIOD = 96;
	private final Noise noise;
	private final BlockState[] red = new BlockState[PERIOD];
	private final BlockState[] sand = new BlockState[PERIOD];
	private final BlockState[] slate = new BlockState[PERIOD];
	private final BlockState[] lime = new BlockState[PERIOD];
	private final BlockState[] basalt = new BlockState[PERIOD];
	private final BlockState[] granite = new BlockState[PERIOD];

	private final float[] hardness = new float[PERIOD];

	Strata(long seed) {
		noise = new Noise(Hash.mix(seed + 611));
		Rng rng = new Rng(Hash.mix(seed + 612));
		for (int i = 0; i < PERIOD;) {
			float h = (float) rng.range(-1.0, 1.0);
			for (int n = rng.range(3, 7); n > 0 && i < PERIOD; n--) {
				hardness[i++] = h;
			}
		}
		BlockState terracotta = Blocks.TERRACOTTA.defaultBlockState();
		beds(rng, red, 2, 6, terracotta, terracotta, Blocks.ORANGE_TERRACOTTA.defaultBlockState(), Blocks.ORANGE_TERRACOTTA.defaultBlockState(), Blocks.RED_TERRACOTTA.defaultBlockState(), Blocks.RED_SANDSTONE.defaultBlockState(),
			Blocks.YELLOW_TERRACOTTA.defaultBlockState(), Blocks.WHITE_TERRACOTTA.defaultBlockState(), Blocks.BROWN_TERRACOTTA.defaultBlockState(), Blocks.LIGHT_GRAY_TERRACOTTA.defaultBlockState());
		beds(rng, sand, 2, 5, Blocks.SANDSTONE.defaultBlockState(), Blocks.SMOOTH_SANDSTONE.defaultBlockState(), Blocks.SANDSTONE.defaultBlockState(), HwBlocks.state("limestone"));
		beds(rng, slate, 6, 16, HwBlocks.state("shale"), HwBlocks.state("shale"), Blocks.STONE.defaultBlockState(), Blocks.TUFF.defaultBlockState());
		beds(rng, lime, 7, 18, HwBlocks.state("limestone"), HwBlocks.state("limestone"), HwBlocks.state("limestone"), Blocks.CALCITE.defaultBlockState());
		beds(rng, basalt, 5, 14, Blocks.SMOOTH_BASALT.defaultBlockState(), Blocks.BASALT.defaultBlockState(), Blocks.BASALT.defaultBlockState(), Blocks.TUFF.defaultBlockState());
		beds(rng, granite, 9, 26, Blocks.STONE.defaultBlockState(), Blocks.STONE.defaultBlockState(), Blocks.STONE.defaultBlockState(), Blocks.ANDESITE.defaultBlockState());
	}

	private static void beds(Rng rng, BlockState[] out, int lo, int hi, BlockState... rocks) {
		int i = 0;
		while (i < out.length) {
			BlockState s = rng.pick(rocks);
			for (int n = rng.range(lo, hi); n > 0 && i < out.length; n--) {
				out[i++] = s;
			}
		}
	}

	/** Vertical displacement of the beds at a column, in blocks. */
	double warp(double x, double z) {
		return 9 * noise.at(x / 260, z / 260) + 2.2 * noise.at(x / 37, z / 37) + 0.06 * (x * 0.6 + z * 0.8);
	}

	/** How far the bed at this height juts out, -1..1. */
	float push(int y, double warp) {
		return hardness[Math.floorMod((int) Math.floor(y + warp), PERIOD)];
	}

	BlockState rock(Geology g, int y, double warp) {
		int i = Math.floorMod((int) Math.floor(y + warp), PERIOD);
		return switch (g) {
			case GRANITE -> granite[i];
			case LIMESTONE -> lime[i];
			case SLATE -> slate[i];
			case SANDSTONE -> sand[i];
			case RED_STRATA -> red[i];
			case BASALT -> basalt[i];
		};
	}
}
