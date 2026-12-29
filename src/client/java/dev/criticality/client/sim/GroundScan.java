package dev.criticality.client.sim;

import dev.criticality.client.render.HeightTexture;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.core.SectionPos;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.chunk.status.ChunkStatus;
import net.minecraft.world.level.levelgen.Heightmap;

/** Copies heightmaps of loaded chunks into a {@link HeightTexture}, a few rows per tick. */
public final class GroundScan implements AutoCloseable {
	public static final int SIZE = 128;
	private static final int ROWS_PER_TICK = 16;

	public final HeightTexture texture = new HeightTexture(SIZE);
	private final double centerX;
	private final double centerZ;
	private final double referenceY;
	private final float halfExtent;
	private int row;
	private int pause;
	private int passes;

	public GroundScan(double centerX, double referenceY, double centerZ, float halfExtent) {
		this.centerX = centerX;
		this.centerZ = centerZ;
		this.referenceY = referenceY;
		this.halfExtent = halfExtent;
	}

	public float halfExtent() {
		return halfExtent;
	}

	/** Reads everything at once, so that the very first frame already follows the terrain. */
	public void scanAll(ClientLevel level) {
		scan(level, 0, SIZE);
		texture.markDirty();
	}

	public void tick(ClientLevel level) {
		if (pause > 0) {
			pause--;
			return;
		}
		scan(level, row, Math.min(row + ROWS_PER_TICK, SIZE));
		row += ROWS_PER_TICK;
		if (row >= SIZE) {
			row = 0;
			texture.markDirty();
			// The terrain changes while the blast is at work and rarely afterwards.
			pause = passes++ < 20 ? 20 : 200;
		}
	}

	private void scan(ClientLevel level, int from, int to) {
		double cell = 2.0 * halfExtent / SIZE;
		ChunkAccess chunk = null;
		int chunkX = Integer.MIN_VALUE;
		int chunkZ = Integer.MIN_VALUE;
		for (int j = from; j < to; j++) {
			int z = (int) Math.floor(centerZ - halfExtent + (j + 0.5) * cell);
			for (int i = 0; i < SIZE; i++) {
				int x = (int) Math.floor(centerX - halfExtent + (i + 0.5) * cell);
				int cx = SectionPos.blockToSectionCoord(x);
				int cz = SectionPos.blockToSectionCoord(z);
				if (cx != chunkX || cz != chunkZ) {
					chunkX = cx;
					chunkZ = cz;
					chunk = level.getChunk(cx, cz, ChunkStatus.FULL, false);
				}
				if (chunk != null) {
					int top = chunk.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, x & 15, z & 15) + 1;
					texture.set(i, j, (int) Math.round((top - referenceY) * 2.0));
				}
			}
		}
	}

	@Override
	public void close() {
		texture.close();
	}
}
