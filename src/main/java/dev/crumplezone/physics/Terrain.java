package dev.crumplezone.physics;

/**
 * A snapshot of the blocks around a vehicle, taken once per tick on the server thread so that the solver can
 * run thousands of contact queries without touching the world.
 */
public final class Terrain {
	public static final byte EMPTY = 0;
	/** Whole block. */
	public static final byte FULL = 1;
	/** One or more axis-aligned boxes. */
	public static final byte BOXES = 2;
	/** Solid below a sloped top described by four corner heights. */
	public static final byte RAMP = 3;

	public static final class Surface {
		public final String name;
		public final double grip;
		public final double rolling;
		/** How much an off-road tyre gains here, 0..1. */
		public final double loose;

		public Surface(String name, double grip, double rolling, double loose) {
			this.name = name;
			this.grip = grip;
			this.rolling = rolling;
			this.loose = loose;
		}
	}

	public static final Surface ROAD = new Surface("road", 1.0, 0.012, 0);

	public int x0;
	public int y0;
	public int z0;
	public int nx;
	public int ny;
	public int nz;
	public byte[] type = new byte[0];
	public double[][] boxes = new double[0][];
	/** Corner heights relative to the cell: (0,0) (1,0) (0,1) (1,1) as x,z. */
	public float[][] ramp = new float[0][];
	public Surface[] surface = new Surface[0];
	/** Force in newtons a block can take before it gives way. */
	public float[] strength = new float[0];
	/** Contact impulse gathered recently, decays every tick. */
	public float[] impulse = new float[0];
	/** 0 none, 1 water, 2 lava; combined with fluid surface height. */
	public byte[] fluid = new byte[0];
	public float[] fluidHeight = new float[0];
	public final IntList broken = new IntList();
	/** Convex vertical block edges near the vehicle: x, y, z, cell. */
	public double[] posts = new double[0];
	public int postCount;

	public void reset(int x0, int y0, int z0, int nx, int ny, int nz) {
		this.x0 = x0;
		this.y0 = y0;
		this.z0 = z0;
		this.nx = nx;
		this.ny = ny;
		this.nz = nz;
		int n = nx * ny * nz;
		if (type.length < n) {
			type = new byte[n];
			boxes = new double[n][];
			ramp = new float[n][];
			surface = new Surface[n];
			strength = new float[n];
			impulse = new float[n];
			fluid = new byte[n];
			fluidHeight = new float[n];
		} else {
			java.util.Arrays.fill(type, 0, n, EMPTY);
			java.util.Arrays.fill(fluid, 0, n, (byte) 0);
			java.util.Arrays.fill(impulse, 0, n, 0f);
		}
		broken.clear();
		postCount = 0;
	}

	public int index(int x, int y, int z) {
		int i = x - x0;
		int j = y - y0;
		int k = z - z0;
		if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) {
			return -1;
		}
		return (j * nz + k) * nx + i;
	}

	public byte typeAt(int x, int y, int z) {
		int i = index(x, y, z);
		return i < 0 ? EMPTY : type[i];
	}

	/** True when a neighbouring cell completely covers the shared face, so nothing can touch that face. */
	public boolean covers(int x, int y, int z) {
		return typeAt(x, y, z) == FULL;
	}

	public void breakCell(int idx) {
		if (type[idx] != EMPTY) {
			type[idx] = EMPTY;
			broken.add(idx);
		}
	}

	public int cellX(int idx) {
		return x0 + idx % nx;
	}

	public int cellZ(int idx) {
		return z0 + (idx / nx) % nz;
	}

	public int cellY(int idx) {
		return y0 + idx / (nx * nz);
	}

	/** Collects convex vertical edges so that corners and thin posts can bite into panels between nodes. */
	public void gatherPosts(double minX, double minY, double minZ, double maxX, double maxY, double maxZ) {
		postCount = 0;
		int ax = Math.max(x0, (int) Math.floor(minX));
		int ay = Math.max(y0, (int) Math.floor(minY));
		int az = Math.max(z0, (int) Math.floor(minZ));
		int bx = Math.min(x0 + nx - 1, (int) Math.floor(maxX));
		int by = Math.min(y0 + ny - 1, (int) Math.floor(maxY));
		int bz = Math.min(z0 + nz - 1, (int) Math.floor(maxZ));
		for (int y = ay; y <= by; y++) {
			for (int z = az; z <= bz; z++) {
				for (int x = ax; x <= bx; x++) {
					int idx = index(x, y, z);
					byte t = type[idx];
					if (t == FULL) {
						addEdges(idx, x, y, z, 0, 0, 0, 1, 1, 1);
					} else if (t == BOXES) {
						double[] b = boxes[idx];
						for (int i = 0; i < b.length; i += 6) {
							addEdges(idx, x, y, z, b[i], b[i + 1], b[i + 2], b[i + 3], b[i + 4], b[i + 5]);
						}
					}
				}
			}
		}
	}

	private void addEdges(int idx, int x, int y, int z, double x0, double y0, double z0, double x1, double y1, double z1) {
		if (y1 - y0 < 0.2) {
			return;
		}
		boolean w = x0 > 0 || !covers(x - 1, y, z);
		boolean e = x1 < 1 || !covers(x + 1, y, z);
		boolean n = z0 > 0 || !covers(x, y, z - 1);
		boolean s = z1 < 1 || !covers(x, y, z + 1);
		if (w && n) {
			addPost(idx, x + x0, y + y0, z + z0, y1 - y0);
		}
		if (w && s) {
			addPost(idx, x + x0, y + y0, z + z1, y1 - y0);
		}
		if (e && n) {
			addPost(idx, x + x1, y + y0, z + z0, y1 - y0);
		}
		if (e && s) {
			addPost(idx, x + x1, y + y0, z + z1, y1 - y0);
		}
	}

	private void addPost(int idx, double x, double y, double z, double h) {
		int n = h > 0.6 ? 4 : 2;
		if ((postCount + n) * 4 > posts.length) {
			posts = java.util.Arrays.copyOf(posts, Math.max(256, posts.length * 2));
		}
		for (int i = 0; i < n; i++) {
			int o = postCount++ * 4;
			posts[o] = x;
			posts[o + 1] = y + h * (i + 0.5) / n;
			posts[o + 2] = z;
			posts[o + 3] = idx;
		}
	}
}
