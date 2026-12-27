package dev.wherespaceexists.client.planet;

import dev.wherespaceexists.terrain.TileLayout;

/** One tile of terrain, already in the exact byte layout the shaders read. */
final class Tile {
	static final int BYTES = TileLayout.TILE * TileLayout.TILE * 4;

	final int level;
	final int x;
	final int z;
	/** Height high byte, height low byte, water, slope x. */
	final byte[] heights = new byte[BYTES];
	/** Red, green, blue, slope z. */
	final byte[] colors = new byte[BYTES];

	/** Height range of each 32-sample quarter, for skipping what is out of view. */
	final float[] lowest = new float[4];
	final float[] highest = new float[4];

	Tile(int level, int x, int z) {
		this.level = level;
		this.x = x;
		this.z = z;
		java.util.Arrays.fill(this.lowest, Float.POSITIVE_INFINITY);
		java.util.Arrays.fill(this.highest, Float.NEGATIVE_INFINITY);
	}

	void set(int index, float height, int color, float water) {
		int fixed = Math.clamp(Math.round((height + 512.0F) * 32.0F), 0, 65535);
		int quarter = (index % TileLayout.TILE >= TileLayout.TILE / 2 ? 1 : 0) + (index / TileLayout.TILE >= TileLayout.TILE / 2 ? 2 : 0);
		this.lowest[quarter] = Math.min(this.lowest[quarter], height);
		this.highest[quarter] = Math.max(this.highest[quarter], height);
		int at = index * 4;
		this.heights[at] = (byte) (fixed >> 8);
		this.heights[at + 1] = (byte) fixed;
		this.heights[at + 2] = (byte) Math.round(water * 255.0F);
		this.colors[at] = (byte) (color >> 16);
		this.colors[at + 1] = (byte) (color >> 8);
		this.colors[at + 2] = (byte) color;
	}

	void setSlope(int index, float x, float z) {
		this.heights[index * 4 + 3] = (byte) Math.round((x * 0.5F + 0.5F) * 255.0F);
		this.colors[index * 4 + 3] = (byte) Math.round((z * 0.5F + 0.5F) * 255.0F);
	}

	/** Open ocean, shown only until real terrain arrives. */
	static Tile ocean(int level, int x, int z, int seaLevel) {
		Tile tile = new Tile(level, x, z);
		for (int i = 0; i < TileLayout.TILE * TileLayout.TILE; i++) {
			tile.set(i, seaLevel - 0.11F, 0x2B4C9B, 1.0F);
			tile.setSlope(i, 0.0F, 0.0F);
		}
		return tile;
	}
}
