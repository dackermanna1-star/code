package dev.hearthwild.worldgen;

import dev.hearthwild.block.HwBlocks;
import dev.hearthwild.landscape.Column;
import dev.hearthwild.landscape.Geology;
import dev.hearthwild.landscape.Hash;
import dev.hearthwild.landscape.Landscape;
import dev.hearthwild.landscape.Region;
import dev.hearthwild.landscape.Rng;
import dev.hearthwild.landscape.Tile;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;

/** Boulders, erratics and river stones cut from the local bedrock. */
final class RockFeature extends ChunkFeature {
	@Override
	void generate(Canvas canvas, Landscape land, Tile tile) {
		Rng rng = new Rng(Hash.of(land.seed + 5501, tile.chunkX, tile.chunkZ));
		int tries = 4;
		for (int i = 0; i < tries; i++) {
			int x = rng.below(16);
			int z = rng.below(16);
			Region r = tile.region(x, z);
			boolean wet = tile.water(x, z) != Column.DRY;
			boolean rapids = tile.rapids(x, z) > 0.04 && tile.shore(x, z) < 5;
			double p = switch (r) {
				case CRAGS, SHINGLE_SHORE -> 0.4;
				case ALPINE_MEADOW, HEATHER_MOOR -> 0.22;
				case CONIFER_FOREST, PINEWOOD, FROZEN_BARRENS, PAINTED_CANYON -> 0.17;
				case BROADWOOD, AMBERWOOD, OLIVE_COAST, FROSTPINE, RAINFOREST -> 0.09;
				case GOLDEN_STEPPE, ROLLING_MEADOWS, ASPEN_GROVE, BLOSSOM_VALE -> 0.03;
				default -> 0;
			};
			if (rapids) {
				p = 0.65;
			}
			if (!rng.chance(p * land.settings.detailDensity()) || tile.site(x, z) > 0.1 || tile.roadEdge(x, z) < 5 || wet && !rapids) {
				continue;
			}
			double size = rapids ? rng.range(0.8, 1.7) : 0.9 + 2.2 * Math.pow(rng.unit(), 2.2);
			boolean damp = tile.moisture(x, z) > 0.1 || wet;
			int wx = (tile.chunkX << 4) + x;
			int wz = (tile.chunkZ << 4) + z;
			boulder(canvas, rng, wx, tile.ground(x, z), wz, size, tile.geology(x, z), damp && !r.isArid());
			// Satellites broken off the main block.
			for (int k = rng.below(4); k > 0; k--) {
				double a = rng.range(0, 6.28);
				double d = size + rng.range(1, 3.5);
				int sx = wx + (int) Math.round(Math.cos(a) * d);
				int sz = wz + (int) Math.round(Math.sin(a) * d);
				int gy = canvas.floor(sx, sz);
				String id = switch (tile.geology(x, z)) {
					case LIMESTONE -> "limestone_boulder";
					case SANDSTONE, RED_STRATA -> "sandstone_boulder";
					default -> "boulder";
				};
				if (canvas.empty(sx, gy, sz) && canvas.get(sx, gy - 1, sz).isSolidRender()) {
					canvas.set(sx, gy, sz, HwBlocks.state(id));
				}
			}
		}
	}

	private static void boulder(Canvas canvas, Rng rng, int cx, int cy, int cz, double r, Geology g, boolean damp) {
		BlockState rock = switch (g) {
			case LIMESTONE -> HwBlocks.state("limestone");
			case SLATE -> HwBlocks.state("shale");
			case SANDSTONE -> Blocks.SANDSTONE.defaultBlockState();
			case RED_STRATA -> Blocks.RED_SANDSTONE.defaultBlockState();
			case BASALT -> Blocks.SMOOTH_BASALT.defaultBlockState();
			case GRANITE -> HwBlocks.state("lichen_granite");
		};
		BlockState moss = HwBlocks.state(g == Geology.LIMESTONE ? "mossy_limestone" : "mossy_rock");
		long seed = rng.next();
		double sx = r * rng.range(0.85, 1.35), sz = r * rng.range(0.85, 1.35), sy = r * rng.range(0.7, 1.05);
		double yaw = rng.range(0, 3.14), c = Math.cos(yaw), s = Math.sin(yaw);
		int q = (int) Math.ceil(r * 1.5) + 1;
		double oy = cy - 0.3 * sy;
		for (int y = -q; y <= q; y++) {
			for (int z = -q; z <= q; z++) {
				for (int x = -q; x <= q; x++) {
					double u = (x * c + z * s) / sx, w = (-x * s + z * c) / sz, v = (cy + y + 0.5 - oy) / sy;
					double d = Math.pow(Math.abs(u), 2.6) + Math.pow(Math.abs(v), 2.6) + Math.pow(Math.abs(w), 2.6);
					double n = Hash.unit(seed, x, y, z);
					if (d + 0.3 * (n - 0.5) > 1) {
						continue;
					}
					BlockState old = canvas.get(cx + x, cy + y, cz + z);
					if (old.isAir() || old.canBeReplaced() || y < 0) {
						boolean top = d > 0.45 && v > 0.1;
						canvas.set(cx + x, cy + y, cz + z, damp && top && n > 0.3 ? moss : rock);
					}
				}
			}
		}
	}
}
