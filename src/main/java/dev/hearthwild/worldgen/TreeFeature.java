package dev.hearthwild.worldgen;

import dev.hearthwild.landscape.Column;
import dev.hearthwild.landscape.Hash;
import dev.hearthwild.landscape.Landmarks;
import dev.hearthwild.landscape.Landscape;
import dev.hearthwild.landscape.Region;
import dev.hearthwild.landscape.Rng;
import dev.hearthwild.landscape.Tile;
import dev.hearthwild.worldgen.tree.Species;
import dev.hearthwild.worldgen.tree.TreeGrowth;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.tags.BlockTags;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;

/**
 * Plants trees on a jittered grid. Each grid cell proposes one tree whose size sets the room it needs; a tree only
 * grows if no larger neighbour claims the same ground, which yields irregular but never overlapping stands.
 */
final class TreeFeature extends ChunkFeature {
	private static final int CELL = 4;

	@Override
	void generate(Canvas canvas, Landscape land, Tile tile) {
		Woodland wood = Woodland.of(land);
		elder(canvas, land, tile);
		int cx0 = tile.chunkX * (16 / CELL);
		int cz0 = tile.chunkZ * (16 / CELL);
		for (int cz = cz0; cz < cz0 + 16 / CELL; cz++) {
			for (int cx = cx0; cx < cx0 + 16 / CELL; cx++) {
				Proposal p = propose(land.seed, cx, cz);
				int x = p.x - (tile.chunkX << 4);
				int z = p.z - (tile.chunkZ << 4);
				Region r = tile.region(x, z);
				double density = wood.density(r, tile, x, z, p.x, p.z);
				if (density <= 0 || p.chance >= density || crowded(land.seed, p, density)) {
					continue;
				}
				plant(canvas, land, tile, wood, r, p, x, z);
			}
		}
	}

	private record Proposal(int x, int z, double size, double chance, long seed) {
		double room() {
			return 3.0 + 4.6 * size * size;
		}
	}

	private static Proposal propose(long seed, int cx, int cz) {
		Rng rng = new Rng(Hash.of(seed + 40009, cx, cz));
		return new Proposal(cx * CELL + rng.below(CELL), cz * CELL + rng.below(CELL), rng.unit(), rng.unit(), rng.next());
	}

	private static boolean crowded(long seed, Proposal p, double density) {
		int cx = Math.floorDiv(p.x, CELL);
		int cz = Math.floorDiv(p.z, CELL);
		for (int j = -2; j <= 2; j++) {
			for (int i = -2; i <= 2; i++) {
				if (i == 0 && j == 0) {
					continue;
				}
				Proposal q = propose(seed, cx + i, cz + j);
				if (q.size <= p.size || q.chance >= density) {
					continue;
				}
				double need = q.room();
				double dx = q.x - p.x, dz = q.z - p.z;
				if (dx * dx + dz * dz < need * need) {
					return true;
				}
			}
		}
		return false;
	}

	private static void plant(Canvas canvas, Landscape land, Tile tile, Woodland wood, Region r, Proposal p, int x, int z) {
		Rng rng = new Rng(p.seed);
		int ground = tile.ground(x, z);
		int water = tile.water(x, z);
		int depth = water == Column.DRY ? 0 : water - ground;
		Species sp = wood.pick(r, tile, x, z, p.x, p.z, rng, p.size);
		if (sp == null || depth > (sp == Species.BALD_CYPRESS ? 3 : 0)) {
			return;
		}
		BlockState soil = canvas.get(p.x, ground - 1, p.z);
		boolean loose = sp == Species.PALM || sp == Species.BALD_CYPRESS;
		if (!(soil.is(BlockTags.DIRT) || soil.is(dev.hearthwild.block.HwBlocks.PLANT_SOIL) && (loose || !soil.is(BlockTags.SAND)))) {
			return;
		}
		if (!canvas.get(p.x, ground, p.z).canBeReplaced() || tile.fall(x, z) > 0) {
			return;
		}
		double wet = tile.moisture(x, z);
		boolean ancient = r == Region.CONIFER_FOREST || r == Region.RAINFOREST || r == Region.CYPRESS_SWAMP;
		TreeGrowth.Dress dress = new TreeGrowth.Dress(
			r == Region.BROADWOOD || r == Region.RAINFOREST ? 0.3 : r == Region.AMBERWOOD ? 0.16 : r == Region.CONIFER_FOREST ? 0.12 : 0,
			r == Region.CYPRESS_SWAMP ? 0.34 : r == Region.CONIFER_FOREST && wet > 0.4 ? 0.05 : 0,
			r == Region.RAINFOREST ? 0.05 : 0,
			ancient || p.size > 0.6);
		TreeGrowth.grow(sp, rng.next(), Math.min(1, p.size * 0.85 + rng.unit() * 0.25), p.x, ground, p.z, dress, new WorldSink(canvas));
	}

	/** The giant tree that marks some landscapes. */
	private static void elder(Canvas canvas, Landscape land, Tile tile) {
		Landmarks.Landmark m = land.landmarks().near((tile.chunkX << 4) + 8, (tile.chunkZ << 4) + 8);
		if (m == null || m.kind() != Landmarks.ELDER_TREE) {
			return;
		}
		int x = (int) Math.floor(m.x());
		int z = (int) Math.floor(m.z());
		if (x >> 4 != tile.chunkX || z >> 4 != tile.chunkZ) {
			return;
		}
		TreeGrowth.grow(Species.ELDER, m.seed(), 0.7, x, tile.ground(x & 15, z & 15), z, new TreeGrowth.Dress(1, 0.012, 0, true), new WorldSink(canvas));
	}

	/** Writes a tree into a world that is still being generated. */
	private record WorldSink(Canvas canvas) implements TreeGrowth.Sink {
		@Override
		public boolean wood(int x, int y, int z, BlockState s) {
			if (!canvas.inside(x, z)) {
				return false;
			}
			BlockState old = canvas.get(x, y, z);
			if (old.isAir() || old.canBeReplaced() || old.is(BlockTags.LEAVES) || old.is(BlockTags.DIRT) || old.is(BlockTags.LOGS) && s.is(BlockTags.LOGS) && !(s.getBlock() instanceof dev.hearthwild.block.ConnectedBlock)) {
				canvas.set(x, y, z, s);
				return true;
			}
			return false;
		}

		@Override
		public boolean leaf(int x, int y, int z, BlockState s) {
			if (free(x, y, z)) {
				canvas.set(x, y, z, s);
				return true;
			}
			return false;
		}

		@Override
		public boolean free(int x, int y, int z) {
			if (!canvas.inside(x, z)) {
				return false;
			}
			BlockState old = canvas.get(x, y, z);
			return old.isAir() || old.canBeReplaced() && old.getFluidState().isEmpty();
		}

		@Override
		public boolean solid(int x, int y, int z) {
			return canvas.inside(x, z) && canvas.get(x, y, z).isSolidRender();
		}
	}

	/** Grows a tree in a live world from a sapling. */
	static void growSapling(String tree, ServerLevel level, BlockPos pos, RandomSource random) {
		Rng rng = new Rng(random.nextLong());
		Species sp = Species.ofSapling(tree, rng);
		BlockState sapling = level.getBlockState(pos);
		for (int y = 1; y < 7; y++) {
			BlockState s = level.getBlockState(pos.above(y));
			if (!s.isAir() && !s.is(BlockTags.LEAVES)) {
				return;
			}
		}
		level.setBlock(pos, sapling.getFluidState().createLegacyBlock(), Block.UPDATE_INVISIBLE);
		TreeGrowth.grow(sp, rng.next(), rng.unit() * 0.8, pos.getX(), pos.getY(), pos.getZ(), TreeGrowth.Dress.NONE, new LiveSink(level));
	}

	private record LiveSink(ServerLevel level) implements TreeGrowth.Sink {
		private boolean set(int x, int y, int z, BlockState s, boolean wood) {
			BlockPos p = new BlockPos(x, y, z);
			BlockState old = level.getBlockState(p);
			boolean ok = old.isAir() || old.canBeReplaced() && old.getFluidState().isEmpty() || wood && (old.is(BlockTags.LEAVES) || old.is(BlockTags.DIRT) || old.is(BlockTags.SAPLINGS));
			return ok && level.setBlock(p, s, Block.UPDATE_ALL | Block.UPDATE_KNOWN_SHAPE);
		}

		@Override
		public boolean wood(int x, int y, int z, BlockState s) {
			return set(x, y, z, s, true);
		}

		@Override
		public boolean leaf(int x, int y, int z, BlockState s) {
			return set(x, y, z, s, false);
		}

		@Override
		public boolean free(int x, int y, int z) {
			return level.isEmptyBlock(new BlockPos(x, y, z));
		}

		@Override
		public boolean solid(int x, int y, int z) {
			BlockPos p = new BlockPos(x, y, z);
			return level.getBlockState(p).isFaceSturdy(level, p, Direction.UP);
		}
	}
}
