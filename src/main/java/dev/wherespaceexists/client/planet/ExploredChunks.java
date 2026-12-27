package dev.wherespaceexists.client.planet;

import net.minecraft.client.Minecraft;
import net.minecraft.client.color.block.BlockColors;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.core.BlockPos;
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

	/** @param colors rgb, with water 0..255 in the top byte */
	record Snapshot(short[] heights, int[] colors, int lowest, int highest) {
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

	/** Render thread only. Returns the number of blocks inspected, roughly. */
	void capture(ClientLevel level, LevelChunk chunk, BlockColorSampler colors) {
		BlockColors tints = Minecraft.getInstance().getBlockColors();
		short[] heights = new short[SIZE * SIZE];
		int[] result = new int[SIZE * SIZE];
		int lowest = Integer.MAX_VALUE;
		int highest = Integer.MIN_VALUE;
		BlockPos.MutableBlockPos pos = new BlockPos.MutableBlockPos();
		int seaTint = -1;
		for (int j = 0; j < SIZE; j++) {
			for (int i = 0; i < SIZE; i++) {
				int x = chunk.getPos().getMinBlockX() + i * 2;
				int z = chunk.getPos().getMinBlockZ() + j * 2;
				int y = chunk.getHeight(Heightmap.Types.MOTION_BLOCKING, x, z);
				BlockState state = chunk.getBlockState(pos.set(x, y, z));
				while (state.isAir() && y > level.getMinY()) {
					state = chunk.getBlockState(pos.set(x, --y, z));
				}

				int water = 0;
				int color;
				float top = y + 1.0F;
				if (state.is(Blocks.WATER) || !state.getFluidState().isEmpty() && state.getFluidState().is(Fluids.WATER) && !state.canOcclude()) {
					int surface = y;
					while (chunk.getBlockState(pos.set(x, y, z)).getFluidState().is(Fluids.WATER) && surface - y < 40) {
						y--;
					}
					BlockState bed = chunk.getBlockState(pos);
					int depth = surface - y;
					pos.set(x, surface, z);
					seaTint = tints.getColor(Blocks.WATER.defaultBlockState(), level, pos, 0);
					int tinted = BlockColorSampler.multiply(colors.top(Blocks.WATER.defaultBlockState()).color(), seaTint);
					color = BiomePalette.waterColor(tinted, colors.top(bed).color(), depth);
					water = Math.round(Math.min(1.0F, 0.55F + depth * 0.06F) * 255.0F);
					top = surface + 0.89F;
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
				lowest = Math.min(lowest, y);
				highest = Math.max(highest, (int) top);
				heights[i + j * SIZE] = (short) Math.round(top * 32.0F);
				result[i + j * SIZE] = water << 24 | color & 0xFFFFFF;
			}
		}

		long key = chunk.getPos().toLong();
		if (this.snapshots.put(key, new Snapshot(heights, result, lowest, highest)) == null) {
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
		tile.set(index, snapshot.heights[at] / 32.0F, color, (color >>> 24) / 255.0F);
		return true;
	}
}
