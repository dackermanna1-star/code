package dev.hearthwild.worldgen;

import net.minecraft.core.BlockPos;
import net.minecraft.tags.BlockTags;
import net.minecraft.world.level.WorldGenLevel;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;

/** Bounds-checked block access around the chunk being decorated. */
final class Canvas {
	final WorldGenLevel level;
	final int chunkX;
	final int chunkZ;
	private final int minX;
	private final int minZ;
	private final BlockPos.MutableBlockPos p = new BlockPos.MutableBlockPos();

	Canvas(WorldGenLevel level, int chunkX, int chunkZ) {
		this.level = level;
		this.chunkX = chunkX;
		this.chunkZ = chunkZ;
		this.minX = (chunkX << 4) - 16;
		this.minZ = (chunkZ << 4) - 16;
	}

	boolean inside(int x, int z) {
		return x >= minX && z >= minZ && x < minX + 48 && z < minZ + 48;
	}

	BlockState get(int x, int y, int z) {
		return level.getBlockState(p.set(x, y, z));
	}

	boolean empty(int x, int y, int z) {
		return get(x, y, z).isAir();
	}

	/** First free block above the ground, ignoring plants and leaves; water counts as free. */
	int floor(int x, int z) {
		return level.getHeight(Heightmap.Types.OCEAN_FLOOR_WG, x, z);
	}

	void set(int x, int y, int z, BlockState s) {
		if (inside(x, z) && y > Terrain.MIN_Y && y < Terrain.MAX_Y) {
			level.setBlock(p.set(x, y, z), s, Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE);
		}
	}

	/** Places into air, plants or leaves only. */
	boolean fill(int x, int y, int z, BlockState s) {
		if (!inside(x, z)) {
			return false;
		}
		BlockState old = get(x, y, z);
		if (old.isAir() || old.is(BlockTags.LEAVES) || old.canBeReplaced() && old.getFluidState().isEmpty()) {
			set(x, y, z, s);
			return true;
		}
		return false;
	}

	/** Places a plant or layer if it can stand here. */
	boolean plant(int x, int y, int z, BlockState s) {
		if (inside(x, z) && empty(x, y, z) && s.canSurvive(level, p.set(x, y, z))) {
			set(x, y, z, s);
			return true;
		}
		return false;
	}
}
