package dev.crumplezone.client.mesh;

/** Tiles of the 8x8 material atlas. The paint shader keys its behaviour off the same numbers. */
public final class Material {
	public static final int PAINT = 0;
	public static final int TRIM = 1;
	public static final int GLASS = 2;
	public static final int CRACKED = 3;
	public static final int HEADLIGHT = 4;
	public static final int TAILLIGHT = 5;
	public static final int GRILLE = 6;
	public static final int CHROME = 7;
	public static final int TREAD = 8;
	public static final int SIDEWALL = 9;
	public static final int ALLOY = 10;
	public static final int BRAKE_DISC = 11;
	public static final int SEAT = 12;
	public static final int DASH = 13;
	public static final int ENGINE = 14;
	public static final int UNDERBODY = 15;
	public static final int CARPET = 16;
	public static final int PLATE = 17;
	public static final int INDICATOR = 18;
	public static final int GAUGES = 19;
	public static final int RADIATOR = 20;
	public static final int BARE = 21;
	public static final int GAP = 22;
	public static final int BED = 23;
	public static final int KNOBBLY = 24;
	public static final int STRIPE = 25;

	private Material() {
	}

	public static float u(int tile, double u) {
		return (float) ((tile % 8 + 0.01 + 0.98 * Math.max(0, Math.min(1, u))) / 8);
	}

	public static float v(int tile, double v) {
		return (float) ((tile / 8 + 0.01 + 0.98 * Math.max(0, Math.min(1, v))) / 8);
	}
}
