package dev.criticality.client.render;

import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.core.SectionPos;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.chunk.status.ChunkStatus;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.phys.Vec3;

/** Heights of the blocks around the camera, one texel per block column. Keeps ash from falling through roofs. */
final class CanopyMap implements AutoCloseable {
	static final int SIZE = 48;
	private static final int REFRESH_TICKS = 10;

	final HeightTexture texture = new HeightTexture(SIZE);
	int originX;
	int originY;
	int originZ;
	private long nextRefresh = Long.MIN_VALUE;

	void update(ClientLevel level, Vec3 camera) {
		int x0 = (int) Math.floor(camera.x) - SIZE / 2;
		int z0 = (int) Math.floor(camera.z) - SIZE / 2;
		long now = level.getGameTime();
		boolean moved = Math.abs(x0 - originX) > 3 || Math.abs(z0 - originZ) > 3 || Math.abs(camera.y - originY) > 40.0;
		if (!moved && now < nextRefresh && nextRefresh - now <= REFRESH_TICKS) {
			return;
		}
		nextRefresh = now + REFRESH_TICKS;
		originX = x0;
		originZ = z0;
		originY = (int) Math.floor(camera.y);
		for (int j = 0; j < SIZE; j++) {
			for (int i = 0; i < SIZE; i++) {
				int x = x0 + i;
				int z = z0 + j;
				ChunkAccess chunk = level.getChunk(SectionPos.blockToSectionCoord(x), SectionPos.blockToSectionCoord(z), ChunkStatus.FULL, false);
				int top = chunk == null ? originY - 128 : chunk.getHeight(Heightmap.Types.MOTION_BLOCKING, x & 15, z & 15) + 1;
				texture.set(i, j, top - originY);
			}
		}
		texture.markDirty();
	}

	@Override
	public void close() {
		texture.close();
	}
}
