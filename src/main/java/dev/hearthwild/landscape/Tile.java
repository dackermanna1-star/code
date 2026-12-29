package dev.hearthwild.landscape;

/**
 * Column data for one chunk plus a two-block border, stored in flat arrays. Computed once and shared by every
 * generation stage of the chunk.
 */
public final class Tile {
	public static final int BORDER = 2;
	private static final int SIZE = 16 + 2 * BORDER;
	private static final Region[] REGIONS = Region.values();
	private static final Geology[] GEOLOGY = Geology.values();

	public final int chunkX;
	public final int chunkZ;
	private final short[] ground = new short[SIZE * SIZE];
	private final short[] water = new short[SIZE * SIZE];
	private final short[] fall = new short[SIZE * SIZE];
	private final byte[] region = new byte[SIZE * SIZE];
	private final byte[] geology = new byte[SIZE * SIZE];
	private final byte[] landmark = new byte[SIZE * SIZE];
	private final float[] slope = new float[SIZE * SIZE];
	private final float[] north = new float[SIZE * SIZE];
	private final float[] overhang = new float[SIZE * SIZE];
	private final float[] site = new float[SIZE * SIZE];
	private final float[] shore = new float[SIZE * SIZE];
	private final float[] roadEdge = new float[SIZE * SIZE];
	private final float[] roadLateral = new float[SIZE * SIZE];
	private final float[] roadAlong = new float[SIZE * SIZE];
	private final float[] roadY = new float[SIZE * SIZE];
	private final float[] roadDirX = new float[SIZE * SIZE];
	private final float[] roadDirZ = new float[SIZE * SIZE];
	private final float[] moisture = new float[SIZE * SIZE];
	private final float[] temperature = new float[SIZE * SIZE];
	private final float[] steepWater = new float[SIZE * SIZE];
	private final Roads.Road[] road = new Roads.Road[SIZE * SIZE];
	public final int maxGround;
	public final int minGround;
	public final boolean hasRoad;

	Tile(Landscape land, int chunkX, int chunkZ) {
		this.chunkX = chunkX;
		this.chunkZ = chunkZ;
		Column c = new Column();
		double[] h = new double[SIZE * SIZE];
		int hi = -999;
		int lo = 999;
		boolean roads = false;
		for (int z = -BORDER; z < 16 + BORDER; z++) {
			for (int x = -BORDER; x < 16 + BORDER; x++) {
				int i = index(x, z);
				land.column((chunkX << 4) + x + 0.5, (chunkZ << 4) + z + 0.5, c);
				h[i] = c.height;
				this.ground[i] = (short) c.ground;
				this.water[i] = c.water == Column.DRY ? Short.MIN_VALUE : (short) c.water;
				this.region[i] = (byte) c.region.ordinal();
				this.geology[i] = (byte) c.geology.ordinal();
				this.landmark[i] = c.landmark;
				this.overhang[i] = c.overhang;
				this.site[i] = c.site;
				this.shore[i] = (float) Math.min(c.reach.edge, 1e6);
				this.steepWater[i] = (float) c.reach.steepness;
				this.moisture[i] = (float) c.fields.moisture;
				this.temperature[i] = (float) c.fields.temperature;
				this.roadEdge[i] = (float) Math.min(c.road.edge(), 1e6);
				if (c.road.road != null) {
					this.road[i] = c.road.road;
					this.roadLateral[i] = (float) c.road.lateral;
					this.roadAlong[i] = (float) c.road.along;
					this.roadY[i] = (float) c.road.elevation;
					this.roadDirX[i] = (float) c.road.dirX;
					this.roadDirZ[i] = (float) c.road.dirZ;
					roads |= c.road.edge() < 4;
				}
			}
		}
		// Contain stepped water: a dry column beside water is raised to hold it, and a lower pool beside a higher
		// one receives a waterfall. Both rules look one block out, so neighbouring chunks agree.
		short[] raised = this.ground.clone();
		for (int z = -1; z < 17; z++) {
			for (int x = -1; x < 17; x++) {
				int i = index(x, z);
				int top = Math.max(Math.max(this.level(i - 1), this.level(i + 1)), Math.max(this.level(i - SIZE), this.level(i + SIZE)));
				if (top == Short.MIN_VALUE) {
					continue;
				}
				if (this.level(i) == Short.MIN_VALUE) {
					if (raised[i] < top && raised[i] > top - 14) {
						raised[i] = (short) top;
					}
				} else if (top > this.water[i]) {
					this.fall[i] = (short) Math.min(top, this.water[i] + 48);
				}
			}
		}
		System.arraycopy(raised, 0, this.ground, 0, raised.length);
		for (int z = -1; z < 17; z++) {
			for (int x = -1; x < 17; x++) {
				int i = index(x, z);
				double gx = (h[i + 1] - h[i - 1]) * 0.5;
				double gz = (h[i + SIZE] - h[i - SIZE]) * 0.5;
				double s = Math.hypot(gx, gz);
				this.slope[i] = (float) s;
				this.north[i] = s < 1e-3 ? 0 : (float) (gz / s);
				hi = Math.max(hi, this.ground[i]);
				lo = Math.min(lo, this.ground[i]);
			}
		}
		this.maxGround = hi;
		this.minGround = lo;
		this.hasRoad = roads;
	}

	private int level(int i) {
		return this.water[i] > this.ground[i] ? this.water[i] : Short.MIN_VALUE;
	}

	private static int index(int x, int z) {
		return (z + BORDER) * SIZE + x + BORDER;
	}

	public int ground(int x, int z) {
		return this.ground[index(x, z)];
	}

	/** First empty block above standing water, or {@link Column#DRY}. */
	public int water(int x, int z) {
		int i = index(x, z);
		return this.water[i] > this.ground[i] ? this.water[i] : Column.DRY;
	}

	/** Top (exclusive) of a waterfall pouring into this column, or 0. */
	public int fall(int x, int z) {
		return this.fall[index(x, z)];
	}

	public Region region(int x, int z) {
		return REGIONS[this.region[index(x, z)]];
	}

	public Geology geology(int x, int z) {
		return GEOLOGY[this.geology[index(x, z)]];
	}

	public byte landmark(int x, int z) {
		return this.landmark[index(x, z)];
	}

	public float slope(int x, int z) {
		return this.slope[index(x, z)];
	}

	public float north(int x, int z) {
		return this.north[index(x, z)];
	}

	public float overhang(int x, int z) {
		return this.overhang[index(x, z)];
	}

	public float site(int x, int z) {
		return this.site[index(x, z)];
	}

	/** Signed distance to the nearest river or lake edge. */
	public float shore(int x, int z) {
		return this.shore[index(x, z)];
	}

	public float rapids(int x, int z) {
		return this.steepWater[index(x, z)];
	}

	public float moisture(int x, int z) {
		return this.moisture[index(x, z)];
	}

	public float temperature(int x, int z) {
		return this.temperature[index(x, z)];
	}

	public Roads.Road road(int x, int z) {
		return this.road[index(x, z)];
	}

	public float roadEdge(int x, int z) {
		return this.roadEdge[index(x, z)];
	}

	public float roadLateral(int x, int z) {
		return this.roadLateral[index(x, z)];
	}

	public float roadAlong(int x, int z) {
		return this.roadAlong[index(x, z)];
	}

	public float roadY(int x, int z) {
		return this.roadY[index(x, z)];
	}

	/** Unit direction of travel of the nearest road. */
	public float roadDirX(int x, int z) {
		return this.roadDirX[index(x, z)];
	}

	public float roadDirZ(int x, int z) {
		return this.roadDirZ[index(x, z)];
	}
}
