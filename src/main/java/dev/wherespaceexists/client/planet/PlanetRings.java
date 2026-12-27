package dev.wherespaceexists.client.planet;

import com.mojang.blaze3d.platform.NativeImage;
import com.mojang.blaze3d.systems.CommandEncoder;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.textures.TextureFormat;
import dev.wherespaceexists.client.GpuImages;
import dev.wherespaceexists.terrain.TileLayout;
import org.lwjgl.system.MemoryUtil;

import java.nio.ByteBuffer;
import java.util.LinkedHashSet;
import java.util.Set;

/**
 * Nested rings of terrain centred on the player, each twice the size of the last.
 *
 * <p>Every ring lives in a fixed square of texture that wraps around: walking east overwrites the column that just
 * scrolled out in the west. A ring only moves once everything it would reveal has arrived, and only appears by melting
 * out of the coarser ring beneath it, so unfinished terrain is never on screen and nothing pops into place.
 */
final class PlanetRings implements AutoCloseable {
	/** Tiles across the visible part of a ring. The texture holds one more, which is where new terrain loads. */
	static final int VISIBLE = 7;
	private static final int REACH = VISIBLE / 2;
	private static final int STORED = 8;
	static final int RING_TEXELS = STORED * TileLayout.TILE;
	private static final int COLUMNS = 4;
	private static final int UPLOADS_PER_FRAME = 16;
	private static final float FADE_SECONDS = 0.7F;

	static final class Ring {
		final int level;
		final int spacing;
		final int span;
		int centerX;
		int centerZ;
		boolean active;
		float fade;
		private final int[] slotX = new int[STORED * STORED];
		private final int[] slotZ = new int[STORED * STORED];
		private final boolean[] filled = new boolean[STORED * STORED];
		private final Tile[] tiles = new Tile[STORED * STORED];

		Ring(int level) {
			this.level = level;
			this.spacing = TileLayout.spacing(level);
			this.span = TileLayout.tileSpan(level);
		}

		boolean covers(int tileX, int tileZ) {
			return this.active && Math.abs(tileX - this.centerX) <= REACH && Math.abs(tileZ - this.centerZ) <= REACH;
		}

		/** Height range of the 32-sample patch starting at the given texel. */
		float lowest(int texelX, int texelZ) {
			return this.tile(texelX, texelZ).lowest[quarter(texelX, texelZ)];
		}

		float highest(int texelX, int texelZ) {
			return this.tile(texelX, texelZ).highest[quarter(texelX, texelZ)];
		}

		private Tile tile(int texelX, int texelZ) {
			return this.tiles[slot(Math.floorDiv(texelX, TileLayout.TILE), Math.floorDiv(texelZ, TileLayout.TILE))];
		}

		private static int quarter(int texelX, int texelZ) {
			return (texelX / 32 & 1) + (texelZ / 32 & 1) * 2;
		}

		private static int slot(int x, int z) {
			return (x & STORED - 1) + (z & STORED - 1) * STORED;
		}

		private boolean holds(int x, int z) {
			int slot = slot(x, z);
			return this.filled[slot] && this.slotX[slot] == x && this.slotZ[slot] == z;
		}
	}

	final Ring[] rings = new Ring[TileLayout.LEVELS];
	final GpuImages.Image heights;
	final GpuImages.Image colors;
	private final TileStore store;
	private final Set<Tile> changed = new LinkedHashSet<>();
	private final ByteBuffer scratch = MemoryUtil.memAlloc(Tile.BYTES);
	private int uploads;
	private int seaLevel = 63;

	PlanetRings(TileStore store) {
		this.store = store;
		int rows = Math.ceilDiv(TileLayout.LEVELS, COLUMNS);
		this.heights = GpuImages.create("terrain heights", TextureFormat.RGBA8, COLUMNS * RING_TEXELS, rows * RING_TEXELS, 1);
		this.colors = GpuImages.create("terrain colours", TextureFormat.RGBA8, COLUMNS * RING_TEXELS, rows * RING_TEXELS, 1);
		for (int level = 0; level < this.rings.length; level++) {
			this.rings[level] = new Ring(level);
		}
	}

	void reset(int seaLevel) {
		this.seaLevel = seaLevel;
		this.changed.clear();
		for (Ring ring : this.rings) {
			ring.active = false;
			ring.fade = 0.0F;
			java.util.Arrays.fill(ring.filled, false);
		}
	}

	void markChanged(Tile tile) {
		if (this.rings[tile.level].holds(tile.x, tile.z)) {
			this.changed.add(tile);
		}
	}

	/** Whether every ring worth drawing from here is in place. */
	boolean settled(int finest) {
		for (int level = finest; level < this.rings.length; level++) {
			if (!this.rings[level].active || this.rings[level].fade < 1.0F) {
				return false;
			}
		}
		return true;
	}

	/** @param finest the most detailed ring that would be visible from this altitude */
	void update(double cameraX, double cameraZ, int finest, float seconds) {
		this.uploads = 0;
		this.store.dropLateRequests();
		var iterator = this.changed.iterator();
		while (iterator.hasNext() && this.uploads < UPLOADS_PER_FRAME) {
			Tile tile = iterator.next();
			iterator.remove();
			if (this.rings[tile.level].holds(tile.x, tile.z)) {
				this.upload(this.rings[tile.level], tile);
			}
		}

		for (int level = this.rings.length - 1; level >= 0; level--) {
			this.update(this.rings[level], cameraX, cameraZ, level >= finest, seconds);
		}
	}

	private void update(Ring ring, double cameraX, double cameraZ, boolean wanted, float seconds) {
		boolean outermost = ring.level == this.rings.length - 1;
		Ring outer = outermost ? null : this.rings[ring.level + 1];
		int x = (int) Math.floor(cameraX / ring.span);
		int z = (int) Math.floor(cameraZ / ring.span);

		if (outer != null && !outer.active) {
			ring.active = false;
			ring.fade = 0.0F;
			// Load outwards in: there is nothing to blend with until the ring around this one exists.
			return;
		}

		if (ring.active) {
			for (int step = 0; step < 2 && (ring.centerX != x || ring.centerZ != z); step++) {
				int nextX = ring.centerX + Integer.signum(x - ring.centerX);
				int nextZ = ring.centerZ + Integer.signum(z - ring.centerZ);
				if (!this.load(ring, nextX, nextZ)) {
					break;
				}
				ring.centerX = nextX;
				ring.centerZ = nextZ;
			}
		}

		boolean lost = Math.abs(ring.centerX - x) > 1 || Math.abs(ring.centerZ - z) > 1;
		boolean farBehind = Math.abs(ring.centerX - x) > 2 || Math.abs(ring.centerZ - z) > 2;
		if (ring.active && outermost && farBehind) {
			ring.active = false;
		}

		if (!ring.active && (wanted || outermost)) {
			ring.centerX = x;
			ring.centerZ = z;
			boolean ready = this.load(ring, x, z);
			if (outermost && !ready) {
				this.fillWithOcean(ring);
			}
			if (ready || outermost) {
				ring.active = true;
				ring.fade = outermost ? 1.0F : 0.0F;
			}
		}
		if (!ring.active) {
			return;
		}

		if (outermost) {
			this.load(ring, ring.centerX, ring.centerZ);
			return;
		}
		boolean supported = outer.fade >= 1.0F && this.isInside(ring, outer);
		boolean show = wanted && !lost && supported;
		ring.fade = Math.clamp(ring.fade + (show ? seconds : -seconds) / FADE_SECONDS, 0.0F, 1.0F);
		if (!this.isInside(ring, outer) || ring.fade <= 0.0F && !show && (!wanted || lost)) {
			ring.active = false;
			ring.fade = 0.0F;
		}
	}

	private boolean isInside(Ring ring, Ring outer) {
		return ring.centerX - REACH >= (outer.centerX - REACH) * 2 && ring.centerX + REACH + 1 <= (outer.centerX + REACH + 1) * 2
				&& ring.centerZ - REACH >= (outer.centerZ - REACH) * 2 && ring.centerZ + REACH + 1 <= (outer.centerZ + REACH + 1) * 2;
	}

	/** Brings a window of tiles onto the GPU, nearest first. Returns true once all of it is there. */
	private boolean load(Ring ring, int centerX, int centerZ) {
		boolean complete = true;
		for (int distance = 0; distance <= REACH; distance++) {
			for (int j = -distance; j <= distance; j++) {
				for (int i = -distance; i <= distance; i++) {
					if (Math.max(Math.abs(i), Math.abs(j)) != distance) {
						continue;
					}
					int x = centerX + i;
					int z = centerZ + j;
					if (ring.holds(x, z)) {
						continue;
					}
					Tile tile = this.store.get(ring.level, x, z);
					if (tile == null) {
						this.store.request(ring.level, x, z);
						complete = false;
					} else if (this.uploads < UPLOADS_PER_FRAME) {
						this.upload(ring, tile);
					} else {
						complete = false;
					}
				}
			}
		}
		return complete;
	}

	private void fillWithOcean(Ring ring) {
		for (int j = -REACH; j <= REACH; j++) {
			for (int i = -REACH; i <= REACH; i++) {
				if (!ring.holds(ring.centerX + i, ring.centerZ + j)) {
					this.upload(ring, Tile.ocean(ring.level, ring.centerX + i, ring.centerZ + j, this.seaLevel));
					ring.filled[Ring.slot(ring.centerX + i, ring.centerZ + j)] = false;
				}
			}
		}
	}

	private void upload(Ring ring, Tile tile) {
		int slot = Ring.slot(tile.x, tile.z);
		int atlasX = ring.level % COLUMNS * RING_TEXELS + (tile.x & STORED - 1) * TileLayout.TILE;
		int atlasY = ring.level / COLUMNS * RING_TEXELS + (tile.z & STORED - 1) * TileLayout.TILE;
		CommandEncoder encoder = RenderSystem.getDevice().createCommandEncoder();
		this.scratch.clear().put(tile.heights).flip();
		encoder.writeToTexture(this.heights.texture(), this.scratch, NativeImage.Format.RGBA, 0, 0, atlasX, atlasY, TileLayout.TILE, TileLayout.TILE);
		this.scratch.clear().put(tile.colors).flip();
		encoder.writeToTexture(this.colors.texture(), this.scratch, NativeImage.Format.RGBA, 0, 0, atlasX, atlasY, TileLayout.TILE, TileLayout.TILE);
		ring.slotX[slot] = tile.x;
		ring.slotZ[slot] = tile.z;
		ring.filled[slot] = true;
		ring.tiles[slot] = tile;
		this.uploads++;
	}

	@Override
	public void close() {
		this.heights.close();
		this.colors.close();
		MemoryUtil.memFree(this.scratch);
	}
}
