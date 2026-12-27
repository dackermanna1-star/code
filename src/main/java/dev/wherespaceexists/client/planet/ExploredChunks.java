package dev.wherespaceexists.client.planet;

import net.minecraft.client.Minecraft;
import net.minecraft.client.color.block.BlockColors;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.core.BlockPos;
import net.minecraft.tags.BlockTags;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.LevelChunk;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.material.Fluids;
import org.jspecify.annotations.Nullable;

import java.util.ArrayDeque;
import java.util.Map;
import java.util.Queue;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Remembers what the player's real chunks look like from above, so the land they have seen, and everything they have
 * built on it, stays visible after the chunks unload.
 */
final class ExploredChunks {
	/** Samples along one edge of a chunk. */
	static final int SIZE = 8;
	private static final int LIMIT = 32_768;

	/**
	 * @param deepest lowest visible block, counting the sea floor
	 * @param lowest lowest surface block, counting water as a surface
	 * @param colors rgb, with the surface byte from {@link Tile#set} above it
	 */
	record Snapshot(short[] heights, int[] colors, int deepest, int lowest, int highest) {
	}

	private final Map<Long, Snapshot> snapshots = new ConcurrentHashMap<>();
	private final Queue<Long> oldest = new ArrayDeque<>();

	@Nullable Snapshot get(int chunkX, int chunkZ) {
		return this.snapshots.get(ChunkPos.asLong(chunkX, chunkZ));
	}

	void clear() {
		this.snapshots.clear();
		this.oldest.clear();
	}

	/** Render thread only. */
	void capture(ClientLevel level, LevelChunk chunk, BlockColorSampler colors) {
		BlockColors tints = Minecraft.getInstance().getBlockColors();
		short[] heights = new short[SIZE * SIZE];
		int[] result = new int[SIZE * SIZE];
		int deepest = Integer.MAX_VALUE;
		int lowest = Integer.MAX_VALUE;
		int highest = Integer.MIN_VALUE;
		BlockPos.MutableBlockPos pos = new BlockPos.MutableBlockPos();
		for (int j = 0; j < SIZE; j++) {
			for (int i = 0; i < SIZE; i++) {
				int x = chunk.getPos().getMinBlockX() + i * 2;
				int z = chunk.getPos().getMinBlockZ() + j * 2;
				int y = chunk.getHeight(Heightmap.Types.MOTION_BLOCKING, x, z);
				BlockState state = chunk.getBlockState(pos.set(x, y, z));
				while (state.isAir() && y > level.getMinY()) {
					state = chunk.getBlockState(pos.set(x, --y, z));
				}

				int surface = state.is(BlockTags.LEAVES) ? Tile.TREE : state.is(BlockTags.DIRT) || state.is(BlockTags.SNOW) ? Tile.ROCK : Tile.SAME;
				int color;
				float top = y + 1.0F;
				if (state.is(Blocks.WATER) || !state.getFluidState().isEmpty() && state.getFluidState().is(Fluids.WATER) && !state.canOcclude()) {
					int waterline = y;
					while (chunk.getBlockState(pos.set(x, y, z)).getFluidState().is(Fluids.WATER) && waterline - y < 40) {
						y--;
					}
					BlockState bed = chunk.getBlockState(pos);
					int depth = waterline - y;
					pos.set(x, waterline, z);
					int seaTint = tints.getColor(Blocks.WATER.defaultBlockState(), level, pos, 0);
					int tinted = BlockColorSampler.multiply(colors.top(Blocks.WATER.defaultBlockState()).color(), seaTint);
					color = BiomePalette.waterColor(tinted, colors.top(bed).color(), depth);
					surface = 128 + Math.round(Math.min(1.0F, 0.55F + depth * 0.06F) * 127.0F);
					top = waterline + 0.94F;
				} else {
					BlockColorSampler.TopFace face = colors.top(state);
					color = face.color();
					if (face.tintIndex() >= 0) {
						int tint = tints.getColor(state, level, pos, face.tintIndex());
						if (tint != -1) {
							color = BlockColorSampler.multiply(color, tint);
						}
					}
				}
				deepest = Math.min(deepest, y);
				lowest = Math.min(lowest, (int) Math.ceil(top) - 1);
				highest = Math.max(highest, (int) Math.ceil(top) - 1);
				heights[i + j * SIZE] = (short) Math.round(top * 32.0F);
				result[i + j * SIZE] = surface << 24 | color & 0xFFFFFF;
			}
		}

		long key = chunk.getPos().toLong();
		if (this.snapshots.put(key, new Snapshot(heights, result, deepest, lowest, highest)) == null) {
			this.oldest.add(key);
			if (this.oldest.size() > LIMIT) {
				this.snapshots.remove(this.oldest.remove());
			}
		}
	}

	/** Copies explored terrain over the sample at the given world position. Returns false if it was never explored. */
	boolean apply(Tile tile, int index, int x, int z) {
		Snapshot snapshot = this.get(x >> 4, z >> 4);
		if (snapshot == null) {
			return false;
		}
		int at = (x & 15) / 2 + (z & 15) / 2 * SIZE;
		int color = snapshot.colors[at];
		int surface = color >>> 24;
		tile.set(index, snapshot.heights[at] / 32.0F, color, Math.max(surface - 128, 0) / 127.0F, surface);
		return true;
	}
}
