package dev.terraphonic.acoustics;

import it.unimi.dsi.fastutil.longs.Long2ObjectOpenHashMap;
import it.unimi.dsi.fastutil.longs.LongOpenHashSet;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.core.SectionPos;
import net.minecraft.world.level.chunk.LevelChunk;
import net.minecraft.world.level.chunk.LevelChunkSection;
import net.minecraft.world.level.chunk.status.ChunkStatus;

/**
 * Keeps the {@link AcousticView} around the listener up to date, a few sections per tick, nearest
 * first. Client thread only.
 */
public final class SectionCache {
	private static final int[][] ORDER = spiral();

	private final Long2ObjectOpenHashMap<SectionSnapshot> snapshots = new Long2ObjectOpenHashMap<>();
	private final LongOpenHashSet dirty = new LongOpenHashSet();
	private volatile AcousticView view = AcousticView.NONE;
	private int centreX;
	private int centreY;
	private int centreZ;
	private boolean centred;
	private int missing = ORDER.length;

	public AcousticView view() {
		return view;
	}

	/** Sections in range that have not been captured yet. */
	public int missing() {
		return missing;
	}

	public void clear() {
		snapshots.clear();
		dirty.clear();
		centred = false;
		missing = ORDER.length;
		view = AcousticView.NONE;
	}

	public void markDirty(int blockX, int blockY, int blockZ) {
		long key = SectionPos.asLong(blockX >> 4, blockY >> 4, blockZ >> 4);
		if (snapshots.containsKey(key)) {
			dirty.add(key);
		}
	}

	/** Call when a chunk arrives, is replaced or goes away. */
	public void forgetChunk(int chunkX, int chunkZ) {
		snapshots.keySet().removeIf((long key) -> SectionPos.x(key) == chunkX && SectionPos.z(key) == chunkZ);
		missing = Math.max(missing, 1);
	}

	/**
	 * @param budget how many non-empty sections may be captured this tick
	 * @return true when a new view was published
	 */
	public boolean tick(ClientLevel level, double x, double y, double z, int budget) {
		int cx = AcousticView.floor(x) >> 4;
		int cy = AcousticView.floor(y) >> 4;
		int cz = AcousticView.floor(z) >> 4;
		boolean moved = !centred || cx != centreX || cy != centreY || cz != centreZ;
		if (!moved && dirty.isEmpty() && missing == 0) {
			return false;
		}
		centreX = cx;
		centreY = cy;
		centreZ = cz;
		centred = true;
		boolean changed = moved;
		int absent = 0;
		for (int[] offset : ORDER) {
			int sx = cx + offset[0];
			int sy = cy + offset[1];
			int sz = cz + offset[2];
			long key = SectionPos.asLong(sx, sy, sz);
			boolean stale = dirty.contains(key);
			if (!stale && snapshots.containsKey(key)) {
				continue;
			}
			if (budget <= 0) {
				absent++;
				continue;
			}
			SectionSnapshot snapshot = capture(level, sx, sy, sz, key);
			if (snapshot == null) {
				continue; // chunk not loaded; it will announce itself
			}
			dirty.remove(key);
			snapshots.put(key, snapshot);
			changed = true;
			if (!snapshot.isEmpty()) {
				budget--;
			}
		}
		missing = absent;
		if (moved) {
			// Keep one extra ring so that pacing back and forth over a border does not re-capture.
			snapshots.keySet().removeIf((long key) -> Math.abs(SectionPos.x(key) - cx) > AcousticView.RADIUS_XZ + 1
					|| Math.abs(SectionPos.y(key) - cy) > AcousticView.RADIUS_Y + 1
					|| Math.abs(SectionPos.z(key) - cz) > AcousticView.RADIUS_XZ + 1);
			dirty.removeIf((long key) -> !snapshots.containsKey(key));
		}
		if (changed) {
			publish(level);
		}
		return changed;
	}

	private void publish(ClientLevel level) {
		int minX = centreX - AcousticView.RADIUS_XZ;
		int minY = centreY - AcousticView.RADIUS_Y;
		int minZ = centreZ - AcousticView.RADIUS_XZ;
		SectionSnapshot[] sections = new SectionSnapshot[ORDER.length];
		for (int y = 0; y < AcousticView.SIZE_Y; y++) {
			for (int z = 0; z < AcousticView.SIZE_XZ; z++) {
				for (int x = 0; x < AcousticView.SIZE_XZ; x++) {
					sections[AcousticView.index(x, y, z)] = snapshots.get(SectionPos.asLong(minX + x, minY + y, minZ + z));
				}
			}
		}
		view = new AcousticView(minX, minY, minZ, sections, level.getMinY());
	}

	private static SectionSnapshot capture(ClientLevel level, int sx, int sy, int sz, long key) {
		int index = level.getSectionIndexFromSectionY(sy);
		if (index < 0 || index >= level.getSectionsCount()) {
			return sy < level.getMinSectionY() ? null : SectionSnapshot.EMPTY;
		}
		LevelChunk chunk = level.getChunkSource().getChunk(sx, sz, ChunkStatus.FULL, false);
		if (chunk == null) {
			return null;
		}
		LevelChunkSection section = chunk.getSection(index);
		return SectionSnapshot.capture(section, key);
	}

	private static int[][] spiral() {
		int[][] all = new int[AcousticView.SIZE_XZ * AcousticView.SIZE_XZ * AcousticView.SIZE_Y][];
		int i = 0;
		for (int y = -AcousticView.RADIUS_Y; y <= AcousticView.RADIUS_Y; y++) {
			for (int z = -AcousticView.RADIUS_XZ; z <= AcousticView.RADIUS_XZ; z++) {
				for (int x = -AcousticView.RADIUS_XZ; x <= AcousticView.RADIUS_XZ; x++) {
					all[i++] = new int[] {x, y, z};
				}
			}
		}
		java.util.Arrays.sort(all, java.util.Comparator.comparingInt(o -> o[0] * o[0] + 2 * o[1] * o[1] + o[2] * o[2]));
		return all;
	}
}
