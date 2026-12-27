package dev.wherespaceexists.terrain;

/**
 * The planet is covered by nested square rings of tiles. Each level has twice the spacing, and so four times the area,
 * of the one before it, which keeps the total cost constant however much of the world is in view.
 */
public final class TileLayout {
	public static final int LEVELS = 7;
	/** Samples along one edge of a tile. */
	public static final int TILE = 64;
	/** Heights carry one extra sample on every side, so slopes are seamless across tile borders. */
	public static final int BORDERED = TILE + 2;
	/** Blocks between samples at level 0. */
	public static final int BASE_SPACING = 2;
	/** Levels sampled from the exact density field. Coarser ones use the fast approximation. */
	public static final int EXACT_LEVELS = 3;
	/** Fixed-point steps per block in transmitted heights. */
	public static final float HEIGHT_SCALE = 64.0F;

	private TileLayout() {
	}

	public static int spacing(int level) {
		return BASE_SPACING << level;
	}

	/** World size of one tile, in blocks. */
	public static int tileSpan(int level) {
		return TILE * spacing(level);
	}

	public static long key(int level, int x, int z) {
		return (long) level << 56 | (x & 0xFFFFFFFL) << 28 | z & 0xFFFFFFFL;
	}
}
