package dev.hearthwild.worldgen;

import static dev.hearthwild.block.HwBlocks.state;

import dev.hearthwild.block.LampBlock;
import dev.hearthwild.landscape.Column;
import dev.hearthwild.landscape.Hash;
import dev.hearthwild.landscape.Landscape;
import dev.hearthwild.landscape.Region;
import dev.hearthwild.landscape.Rng;
import dev.hearthwild.landscape.Tile;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.tags.BlockTags;
import net.minecraft.world.RandomizableContainer;
import net.minecraft.world.level.block.HorizontalDirectionalBlock;
import net.minecraft.world.level.block.RotatedPillarBlock;
import net.minecraft.world.level.block.state.BlockState;

/** Fallen timber, stumps and small scenes that hint at who passed this way. */
final class DetailFeature extends ChunkFeature {
	@Override
	void generate(Canvas canvas, Landscape land, Tile tile) {
		Rng rng = new Rng(Hash.of(land.seed + 6601, tile.chunkX, tile.chunkZ));
		double detail = land.settings.detailDensity();
		int logs = rng.below(3);
		for (int i = 0; i < logs; i++) {
			int x = rng.below(16), z = rng.below(16);
			Region r = tile.region(x, z);
			if (clear(tile, x, z, 3) && tile.slope(x, z) < 0.6 && rng.chance((r.isForest() ? 0.5 : 0.04) * detail)) {
				int wx = (tile.chunkX << 4) + x, wz = (tile.chunkZ << 4) + z;
				if (rng.chance(0.68)) {
					fallen(canvas, rng, wx, wz, r);
				} else {
					stump(canvas, rng, wx, wz, r);
				}
			}
		}
		if (rng.chance(0.022 * detail)) {
			int x = 8, z = 8;
			if (clear(tile, x, z, 9) && tile.slope(x, z) < 0.3 && tile.water(x, z) == Column.DRY && !tile.region(x, z).isOcean() && !tile.region(x, z).isRiver()) {
				scene(canvas, rng, tile, (tile.chunkX << 4) + x, (tile.chunkZ << 4) + z, tile.region(x, z));
			}
		}
	}

	private static boolean clear(Tile t, int x, int z, double road) {
		return t.site(x, z) < 0.1 && t.roadEdge(x, z) > road && t.water(x, z) == Column.DRY;
	}

	private static String log(Region r) {
		return switch (r) {
			case AMBERWOOD -> "maple_log";
			case ASPEN_GROVE -> "birch_log";
			case PINEWOOD -> "pine_log";
			case BLOSSOM_VALE -> "cherry_log";
			case RAINFOREST -> "jungle_log";
			case FROSTPINE, FROZEN_BARRENS -> "spruce_log";
			case GOLDEN_STEPPE, DUNE_SEA, PAINTED_CANYON, BEACH -> "deadwood_log";
			default -> "beech_log";
		};
	}

	private static void fallen(Canvas c, Rng rng, int x, int z, Region r) {
		Direction d = Direction.from2DDataValue(rng.below(4));
		boolean old = !r.isArid() && rng.chance(0.65);
		BlockState wood = state(old ? "mossy_log" : log(r)).setValue(RotatedPillarBlock.AXIS, d.getAxis());
		int n = rng.range(4, 9);
		int y = c.floor(x, z);
		int placed = 0;
		for (int i = 0; i < n; i++) {
			int px = x + d.getStepX() * i, pz = z + d.getStepZ() * i;
			int g = c.floor(px, pz);
			// The trunk lies level: it bridges small dips and stops at steps.
			if (g > y || g < y - 2 || !c.get(px, y, pz).canBeReplaced()) {
				break;
			}
			c.set(px, y, pz, wood);
			placed++;
			if (old && rng.chance(0.45) && c.empty(px, y + 1, pz)) {
				c.set(px, y + 1, pz, state(rng.chance(0.6) ? "moss_patch" : rng.chance(0.5) ? "ground_ivy" : "leaf_litter_brown"));
			}
			Direction side = rng.chance(0.5) ? d.getClockWise() : d.getCounterClockWise();
			int sx = px + side.getStepX(), sz = pz + side.getStepZ();
			if (old && rng.chance(0.3) && c.empty(sx, y, sz)) {
				c.set(sx, y, sz, state("shelf_fungus").setValue(HorizontalDirectionalBlock.FACING, side));
			}
		}
		if (placed > 2) {
			// The torn root plate at the foot.
			int bx = x - d.getStepX(), bz = z - d.getStepZ();
			for (int h = 0; h < 2; h++) {
				for (int s = -1; s <= 1; s++) {
					Direction w = d.getClockWise();
					int qx = bx + w.getStepX() * s, qz = bz + w.getStepZ() * s;
					if (rng.chance(h == 0 ? 0.85 : 0.5) && c.get(qx, y + h, qz).canBeReplaced()) {
						c.set(qx, y + h, qz, state(rng.chance(0.5) ? "rooted_dirt" : "mossy_log"));
					}
				}
			}
		}
	}

	private static void stump(Canvas c, Rng rng, int x, int z, Region r) {
		int y = c.floor(x, z);
		if (!c.get(x, y, z).canBeReplaced() || !c.get(x, y - 1, z).is(BlockTags.DIRT)) {
			return;
		}
		c.set(x, y, z, state(rng.chance(0.5) && !r.isArid() ? "mossy_log" : log(r)));
		if (rng.chance(0.4)) {
			c.set(x, y + 1, z, state(rng.chance(0.5) && !r.isArid() ? "moss_patch" : "splintered_planks"));
		}
		for (Direction d : Direction.Plane.HORIZONTAL) {
			int px = x + d.getStepX(), pz = z + d.getStepZ();
			if (rng.chance(0.65) && c.empty(px, y, pz) && c.get(px, y - 1, pz).isSolidRender()) {
				c.set(px, y, pz, state("surface_roots"));
			}
		}
	}

	// ------------------------------------------------------------------ small scenes

	private static void scene(Canvas c, Rng rng, Tile t, int x, int z, Region r) {
		switch (rng.below(r.isForest() ? 7 : 6)) {
			case 0 -> camp(c, rng, x, z);
			case 1 -> cart(c, rng, x, z);
			case 2 -> stones(c, rng, x, z);
			case 3 -> ruin(c, rng, x, z);
			case 4 -> grave(c, rng, x, z);
			case 5 -> cairn(c, rng, x, z);
			default -> clearing(c, rng, x, z);
		}
	}

	private static BlockState face(String id, Direction d) {
		return state(id).setValue(HorizontalDirectionalBlock.FACING, d);
	}

	private static boolean stand(Canvas c, int x, int z, BlockState s) {
		int y = c.floor(x, z);
		if (c.get(x, y, z).canBeReplaced() && c.get(x, y, z).getFluidState().isEmpty() && c.get(x, y - 1, z).isSolidRender()) {
			c.set(x, y, z, s);
			return true;
		}
		return false;
	}

	static void loot(Canvas c, int x, int y, int z, String table, long seed) {
		if (c.level.getBlockEntity(new BlockPos(x, y, z)) instanceof RandomizableContainer box) {
			box.setLootTable(net.minecraft.resources.ResourceKey.create(net.minecraft.core.registries.Registries.LOOT_TABLE, dev.hearthwild.Hearthwild.id(table)), seed);
		}
	}

	/** Someone slept here not long ago, and left in a hurry. */
	private static void camp(Canvas c, Rng rng, int x, int z) {
		Direction d = Direction.from2DDataValue(rng.below(4));
		Direction s = d.getClockWise();
		stand(c, x, z, state("cold_campfire"));
		stand(c, x + 3 * d.getStepX(), z + 3 * d.getStepZ(), face("camp_tent", d.getOpposite()));
		stand(c, x + 2 * s.getStepX(), z + 2 * s.getStepZ(), face("sleeping_bag", s.getOpposite()));
		stand(c, x - 2 * s.getStepX(), z - 2 * s.getStepZ(), state("stripped_oak_log").setValue(RotatedPillarBlock.AXIS, d.getAxis()));
		stand(c, x - 2 * d.getStepX() + s.getStepX(), z - 2 * d.getStepZ() + s.getStepZ(), state("firewood"));
		int cx = x + 2 * d.getStepX() + 2 * s.getStepX(), cz = z + 2 * d.getStepZ() + 2 * s.getStepZ();
		int cy = c.floor(cx, cz);
		if (stand(c, cx, cz, face("small_crate", d))) {
			loot(c, cx, cy, cz, "chests/camp", rng.next());
		}
	}

	private static void cart(Canvas c, Rng rng, int x, int z) {
		Direction d = Direction.from2DDataValue(rng.below(4));
		stand(c, x, z, face("handcart", d));
		int cx = x + 2 * d.getStepX(), cz = z + 2 * d.getStepZ();
		int cy = c.floor(cx, cz);
		if (stand(c, cx, cz, face("wooden_crate", d.getClockWise()))) {
			loot(c, cx, cy, cz, "chests/camp", rng.next());
		}
		stand(c, cx + d.getClockWise().getStepX(), cz + d.getClockWise().getStepZ(), face("sacks", d));
		stand(c, x - d.getStepX(), z - d.getStepZ(), state("splintered_planks"));
		stand(c, x + d.getClockWise().getStepX(), z + d.getClockWise().getStepZ(), state("splintered_planks"));
	}

	/** A ring of standing stones. */
	private static void stones(Canvas c, Rng rng, int x, int z) {
		int n = rng.range(7, 10);
		double r = rng.range(5.5, 7.0);
		for (int i = 0; i < n; i++) {
			double a = i * Math.PI * 2 / n;
			int px = x + (int) Math.round(Math.cos(a) * r), pz = z + (int) Math.round(Math.sin(a) * r);
			int y = c.floor(px, pz);
			int h = rng.chance(0.2) ? 1 : rng.range(2, 4);
			for (int k = -1; k < h; k++) {
				c.set(px, y + k, pz, state(k == h - 1 || rng.chance(0.4) ? "mossy_rock" : "lichen_granite"));
			}
		}
		int y = c.floor(x, z);
		c.set(x, y, z, state("mossy_rock_slab"));
		c.set(x, y + 1, z, state("candles").setValue(LampBlock.LIT, false));
	}

	/** The corner of a cottage that the wood has taken back. */
	private static void ruin(Canvas c, Rng rng, int x, int z) {
		int w = rng.range(4, 6), d = rng.range(4, 5);
		int base = c.floor(x, z);
		for (int i = 0; i <= w; i++) {
			for (int k = 0; k <= d; k++) {
				boolean edge = i == 0 || k == 0 || i == w || k == d;
				int px = x + i - w / 2, pz = z + k - d / 2;
				int y = c.floor(px, pz);
				if (Math.abs(y - base) > 2) {
					continue;
				}
				if (!edge) {
					c.set(px, y - 1, pz, state(rng.chance(0.5) ? "flagstones" : "mossy_ground"));
					if (rng.chance(0.25)) {
						c.set(px, y, pz, state(rng.chance(0.5) ? "concrete_rubble" : "brick_rubble"));
					}
					continue;
				}
				double keep = 3.6 * (1 - (i + k) / (double) (w + d)) + rng.range(-0.5, 0.8);
				for (int h = 0; h < keep; h++) {
					c.set(px, y + h, pz, state(rng.chance(0.55) ? "mossy_fieldstone" : "fieldstone"));
				}
				if (keep > 1 && rng.chance(0.4)) {
					c.set(px, y + (int) Math.ceil(keep), pz, state("moss_patch"));
				}
			}
		}
	}

	private static void grave(Canvas c, Rng rng, int x, int z) {
		Direction d = Direction.from2DDataValue(rng.below(4));
		stand(c, x, z, face("leaning_gravestone", d));
		int px = x + d.getStepX(), pz = z + d.getStepZ();
		int y = c.floor(px, pz);
		c.set(px, y - 1, pz, state("rooted_dirt"));
		stand(c, px, pz, state("white_heather"));
		stand(c, x + d.getClockWise().getStepX(), z + d.getClockWise().getStepZ(), state("candles").setValue(LampBlock.LIT, rng.chance(0.3)));
	}

	private static void cairn(Canvas c, Rng rng, int x, int z) {
		int y = c.floor(x, z);
		for (int i = -1; i <= 1; i++) {
			for (int k = -1; k <= 1; k++) {
				if (Math.abs(i) + Math.abs(k) < 2) {
					c.set(x + i, c.floor(x + i, z + k), z + k, state("drystone"));
				} else {
					stand(c, x + i, z + k, state("small_rocks"));
				}
			}
		}
		c.set(x, y + 1, z, state("drystone"));
		c.set(x, y + 2, z, state("boulder"));
	}

	/** A woodcutter's clearing. */
	private static void clearing(Canvas c, Rng rng, int x, int z) {
		Direction d = Direction.from2DDataValue(rng.below(4));
		stand(c, x, z, face("chopping_block", d));
		stand(c, x + d.getStepX(), z + d.getStepZ(), state("firewood"));
		stand(c, x + d.getStepX() + d.getClockWise().getStepX(), z + d.getStepZ() + d.getClockWise().getStepZ(), state("firewood"));
		for (int i = 0; i < 4; i++) {
			int px = x + rng.range(-5, 5), pz = z + rng.range(-5, 5);
			if (Math.abs(px - x) + Math.abs(pz - z) > 2 && stand(c, px, pz, state("stripped_oak_log"))) {
				stand(c, px + 1, pz, state("twigs"));
			}
		}
	}
}
