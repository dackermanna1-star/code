package dev.crumplezone.physics;

import java.util.Arrays;

/**
 * A snapshot of the blocks around one car. It is filled on the server thread once per tick and then read by physics
 * workers, so the solver never touches live world state.
 */
public final class VoxelGrid {
	public int ox, oy, oz;
	public int sx, sy, sz;
	private CellType[] cells = new CellType[0];
	private double[] impulse = new double[0];
	/** Cells destroyed during the current step, in order. */
	public int[] broken = new int[32];
	public int brokenCount;
	/** Whether any cell holds liquid, so that dry cars can skip buoyancy. */
	public boolean hasFluid;

	private double[] slopes = new double[0];
	private int[] slopeIndex = new int[0];
	private int slopeCount;
	private double[] cornerScratch = new double[0];

	/** Slope of the ramps laid over natural one-block steps, as rise over run. */
	private static final double RAMP = 0.5;

	public void reset(int ox, int oy, int oz, int sx, int sy, int sz) {
		this.ox = ox;
		this.oy = oy;
		this.oz = oz;
		this.sx = sx;
		this.sy = sy;
		this.sz = sz;
		int size = sx * sy * sz;

		if (this.cells.length < size) {
			this.cells = new CellType[size];
			this.impulse = new double[size];
			this.slopeIndex = new int[size];
		}

		Arrays.fill(this.cells, 0, size, CellType.AIR);
		Arrays.fill(this.impulse, 0, size, 0);
		Arrays.fill(this.slopeIndex, 0, size, -1);
		this.slopeCount = 0;
		this.brokenCount = 0;
		this.hasFluid = false;
	}

	/** Fingerprint of the solid cells, to notice when blocks near a sleeping car change. */
	public long fingerprint() {
		long h = 1469598103934665603L;

		for (int i = 0, n = this.sx * this.sy * this.sz; i < n; i++) {
			CellType c = this.cells[i];

			if (c != CellType.AIR) {
				h = (h ^ (long) i << 24 ^ Double.hashCode(c.top) * 31L + c.surface.ordinal()) * 1099511628211L;
			}
		}

		return h;
	}

	public int index(int x, int y, int z) {
		int lx = x - this.ox;
		int ly = y - this.oy;
		int lz = z - this.oz;

		if (lx < 0 || ly < 0 || lz < 0 || lx >= this.sx || ly >= this.sy || lz >= this.sz) {
			return -1;
		}

		return (ly * this.sz + lz) * this.sx + lx;
	}

	public int cellX(int index) {
		return this.ox + index % this.sx;
	}

	public int cellY(int index) {
		return this.oy + index / (this.sx * this.sz);
	}

	public int cellZ(int index) {
		return this.oz + index / this.sx % this.sz;
	}

	public void set(int x, int y, int z, CellType type) {
		int i = this.index(x, y, z);

		if (i >= 0) {
			this.cells[i] = type;
			this.hasFluid |= type.fluid;
		}
	}

	public CellType get(int x, int y, int z) {
		int i = this.index(x, y, z);
		return i < 0 ? CellType.AIR : this.cells[i];
	}

	public boolean isFluid(double x, double y, double z) {
		return this.get(floor(x), floor(y), floor(z)).fluid;
	}

	/**
	 * Lays invisible ramps over one-block steps between natural blocks so terrain is drivable. Steps of two blocks and
	 * anything man-made keep their hard edges.
	 */
	public void smoothTerrain() {
		int layer = this.sx * this.sz;

		if (this.cornerScratch.length < layer * 4) {
			this.cornerScratch = new double[layer * 4];
		}

		double[] h = this.cornerScratch;

		for (int ly = 0; ly < this.sy - 1; ly++) {
			boolean any = false;

			// Corner heights above the ground at this level, for every column that has natural ground here.
			for (int i = 0; i < layer; i++) {
				boolean ground = this.isGround(ly * layer + i);
				Arrays.fill(h, i * 4, i * 4 + 4, ground ? 0 : Double.NaN);
				any |= ground;
			}

			if (!any) {
				continue;
			}

			// Corners shared with ground one block higher rise to meet it.
			boolean raised = false;

			for (int lz = 0; lz < this.sz; lz++) {
				for (int lx = 0; lx < this.sx; lx++) {
					int i = lz * this.sx + lx;

					if (Double.isNaN(h[i * 4])) {
						continue;
					}

					for (int k = 0; k < 4; k++) {
						int dx = (k & 1) == 0 ? -1 : 1;
						int dz = (k & 2) == 0 ? -1 : 1;

						if (this.isStepUp(lx + dx, ly, lz) || this.isStepUp(lx, ly, lz + dz) || this.isStepUp(lx + dx, ly, lz + dz)
								&& this.isOpen(lx + dx, ly + 1, lz) && this.isOpen(lx, ly + 1, lz + dz)) {
							h[i * 4 + k] = 1;
							raised = true;
						}
					}
				}
			}

			if (!raised) {
				continue;
			}

			// Spread each rise outwards so that ramps are longer than a single block.
			for (int pass = 0; pass < 3; pass++) {
				for (int lz = 0; lz < this.sz; lz++) {
					for (int lx = 0; lx < this.sx; lx++) {
						int i = (lz * this.sx + lx) * 4;

						if (Double.isNaN(h[i])) {
							continue;
						}

						for (int k = 0; k < 4; k++) {
							double v = Math.max(h[i + k], Math.max(h[i + (k ^ 1)], h[i + (k ^ 2)]) - RAMP);
							int dx = (k & 1) == 0 ? -1 : 1;
							int dz = (k & 2) == 0 ? -1 : 1;
							v = Math.max(v, this.corner(h, lx + dx, lz, k ^ 1));
							v = Math.max(v, this.corner(h, lx, lz + dz, k ^ 2));
							v = Math.max(v, this.corner(h, lx + dx, lz + dz, k ^ 3));
							h[i + k] = v;
						}
					}
				}
			}

			for (int i = 0; i < layer; i++) {
				if (!Double.isNaN(h[i * 4]) && h[i * 4] + h[i * 4 + 1] + h[i * 4 + 2] + h[i * 4 + 3] > 0.01) {
					this.addSlope((ly + 1) * layer + i, h, i * 4);
				}
			}
		}
	}

	private double corner(double[] h, int lx, int lz, int k) {
		if (lx < 0 || lz < 0 || lx >= this.sx || lz >= this.sz) {
			return 0;
		}

		double v = h[(lz * this.sx + lx) * 4 + k];
		return Double.isNaN(v) ? 0 : v;
	}

	private void addSlope(int cell, double[] h, int from) {
		if (this.slopes.length < (this.slopeCount + 1) * 4) {
			this.slopes = Arrays.copyOf(this.slopes, Math.max(256, this.slopes.length * 2));
		}

		System.arraycopy(h, from, this.slopes, this.slopeCount * 4, 4);
		this.slopeIndex[cell] = this.slopeCount++;
	}

	/** Natural full block with open space above it. */
	private boolean isGround(int cell) {
		CellType c = this.cells[cell];
		return c.natural && c.full && !this.cells[cell + this.sx * this.sz].solid();
	}

	private boolean isStepUp(int lx, int ly, int lz) {
		if (lx < 0 || lz < 0 || lx >= this.sx || lz >= this.sz || ly + 2 >= this.sy) {
			return false;
		}

		return this.isGround(((ly + 1) * this.sz + lz) * this.sx + lx);
	}

	private boolean isOpen(int lx, int ly, int lz) {
		if (lx < 0 || lz < 0 || lx >= this.sx || lz >= this.sz || ly >= this.sy) {
			return true;
		}

		return !this.cells[(ly * this.sz + lz) * this.sx + lx].solid();
	}

	/** Tests a point against the world, returning the shallowest way out through an exposed face. */
	public boolean contact(double x, double y, double z, Contact out) {
		int cx = floor(x);
		int cy = floor(y);
		int cz = floor(z);
		int i = this.index(cx, cy, cz);

		if (i < 0) {
			return false;
		}

		CellType c = this.cells[i];
		double lx = x - cx;
		double ly = y - cy;
		double lz = z - cz;

		if (c.boxes == null) {
			double h00;
			double h10;
			double h01;
			double h11;
			Surface surface = c.surface;

			if (c.slope != null) {
				h00 = c.slope[0];
				h10 = c.slope[1];
				h01 = c.slope[2];
				h11 = c.slope[3];
			} else {
				int s = this.slopeIndex[i];

				if (s < 0) {
					return false;
				}

				s *= 4;
				h00 = this.slopes[s];
				h10 = this.slopes[s + 1];
				h01 = this.slopes[s + 2];
				h11 = this.slopes[s + 3];
				surface = this.cells[i - this.sx * this.sz].surface;
			}

			double h = (h00 * (1 - lx) + h10 * lx) * (1 - lz) + (h01 * (1 - lx) + h11 * lx) * lz;

			if (ly >= h) {
				return false;
			}

			double gx = (h10 - h00) * (1 - lz) + (h11 - h01) * lz;
			double gz = (h01 - h00) * (1 - lx) + (h11 - h10) * lx;
			double inv = 1 / Math.sqrt(gx * gx + gz * gz + 1);
			out.nx = -gx * inv;
			out.ny = inv;
			out.nz = -gz * inv;
			out.depth = (h - ly) * inv;
			out.surface = surface;
			out.cell = i;
			return true;
		}

		double best = Double.POSITIVE_INFINITY;
		double[] b = c.boxes;

		for (int k = 0; k < b.length; k += 6) {
			if (lx < b[k] || ly < b[k + 1] || lz < b[k + 2] || lx > b[k + 3] || ly > b[k + 4] || lz > b[k + 5]) {
				continue;
			}

			double d = b[k + 4] - ly;

			if (d < best && !(b[k + 4] >= 1 && this.covered(cx, cy + 1, cz, 0, -1, 0))) {
				best = d;
				set(out, 0, 1, 0, d);
			}

			d = lx - b[k];

			if (d < best && !(b[k] <= 0 && this.covered(cx - 1, cy, cz, 1, 0, 0))) {
				best = d;
				set(out, -1, 0, 0, d);
			}

			d = b[k + 3] - lx;

			if (d < best && !(b[k + 3] >= 1 && this.covered(cx + 1, cy, cz, -1, 0, 0))) {
				best = d;
				set(out, 1, 0, 0, d);
			}

			d = lz - b[k + 2];

			if (d < best && !(b[k + 2] <= 0 && this.covered(cx, cy, cz - 1, 0, 0, 1))) {
				best = d;
				set(out, 0, 0, -1, d);
			}

			d = b[k + 5] - lz;

			if (d < best && !(b[k + 5] >= 1 && this.covered(cx, cy, cz + 1, 0, 0, -1))) {
				best = d;
				set(out, 0, 0, 1, d);
			}

			d = ly - b[k + 1];

			if (d < best && !(b[k + 1] <= 0 && this.covered(cx, cy - 1, cz, 0, 1, 0))) {
				best = d;
				set(out, 0, -1, 0, d);
			}
		}

		if (best == Double.POSITIVE_INFINITY) {
			return false;
		}

		out.surface = c.surface;
		out.cell = i;
		return true;
	}

	private static void set(Contact out, double nx, double ny, double nz, double depth) {
		out.nx = nx;
		out.ny = ny;
		out.nz = nz;
		out.depth = depth;
	}

	/** Whether the face of a neighbour pointing along (fx, fy, fz) is flush with solid matter, hiding the shared face. */
	private boolean covered(int x, int y, int z, int fx, int fy, int fz) {
		int i = this.index(x, y, z);

		if (i < 0) {
			return false;
		}

		CellType c = this.cells[i];

		if (c.full) {
			return true;
		}

		double[] h = c.slope;
		int from = 0;

		if (h == null && c.boxes == null && this.slopeIndex[i] >= 0) {
			h = this.slopes;
			from = this.slopeIndex[i] * 4;
		}

		if (h == null || fy != 0) {
			return false;
		}

		if (fx > 0) {
			return h[from + 1] + h[from + 3] > 1.8;
		} else if (fx < 0) {
			return h[from] + h[from + 2] > 1.8;
		} else if (fz > 0) {
			return h[from + 2] + h[from + 3] > 1.8;
		}

		return h[from] + h[from + 1] > 1.8;
	}

	/**
	 * Probes along a ray from inside a wheel out to its tread. The depth is measured along the ray for walls and step
	 * edges, which makes a wheel climb a kerb the way a round object does.
	 */
	public boolean probe(double x, double y, double z, double dx, double dy, double dz, double length, Contact out) {
		double ex = x + dx * length;
		double ey = y + dy * length;
		double ez = z + dz * length;

		if (!this.contact(ex, ey, ez, out)) {
			return false;
		}

		CellType c = this.cells[out.cell];

		if (c.boxes == null || out.ny > 0.5 && out.depth < 0.06) {
			double along = -(dx * out.nx + dy * out.ny + dz * out.nz);
			return along > 0.05;
		}

		int cx = floor(ex);
		int cy = floor(ey);
		int cz = floor(ez);
		double entry = Double.POSITIVE_INFINITY;
		double[] b = c.boxes;

		for (int k = 0; k < b.length; k += 6) {
			double lx = ex - cx;
			double ly = ey - cy;
			double lz = ez - cz;

			if (lx < b[k] || ly < b[k + 1] || lz < b[k + 2] || lx > b[k + 3] || ly > b[k + 4] || lz > b[k + 5]) {
				continue;
			}

			double tx = enter(x - cx, dx, b[k], b[k + 3]);
			double ty = enter(y - cy, dy, b[k + 1], b[k + 4]);
			double tz = enter(z - cz, dz, b[k + 2], b[k + 5]);
			entry = Math.min(entry, Math.max(tx, Math.max(ty, tz)));
		}

		if (entry <= 0 || entry >= length) {
			return false;
		}

		out.depth = length - entry;
		out.nx = -dx;
		out.ny = -dy;
		out.nz = -dz;
		return true;
	}

	private static double enter(double o, double d, double lo, double hi) {
		if (Math.abs(d) < 1e-9) {
			return o < lo || o > hi ? Double.POSITIVE_INFINITY : Double.NEGATIVE_INFINITY;
		}

		return d > 0 ? (lo - o) / d : (hi - o) / d;
	}

	/** Lower bound on the distance from a point to anything solid, capped at just under one block. */
	public double clearance(double x, double y, double z) {
		int cx = floor(x);
		int cy = floor(y);
		int cz = floor(z);
		double best = 0.95;

		for (int gy = cy - 1; gy <= cy + 1; gy++) {
			double ddy = gy < cy ? y - cy : gy > cy ? cy + 1 - y : 0;

			if (ddy >= best) {
				continue;
			}

			for (int gz = cz - 1; gz <= cz + 1; gz++) {
				double ddz = gz < cz ? z - cz : gz > cz ? cz + 1 - z : 0;

				if (ddz >= best) {
					continue;
				}

				for (int gx = cx - 1; gx <= cx + 1; gx++) {
					double ddx = gx < cx ? x - cx : gx > cx ? cx + 1 - x : 0;

					if (ddx >= best) {
						continue;
					}

					int i = this.index(gx, gy, gz);

					if (i >= 0 && (this.cells[i].solid() || this.slopeIndex[i] >= 0)) {
						best = Math.min(best, Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz));
					}
				}
			}
		}

		return best;
	}

	/** Records an impact on a cell and destroys it once it has taken more than it can bear this tick. */
	public boolean hit(int cell, double newtonSeconds) {
		CellType c = this.cells[cell];

		if (c.boxes == null || c.breakImpulse == Double.POSITIVE_INFINITY) {
			return false;
		}

		this.impulse[cell] += newtonSeconds;

		if (this.impulse[cell] < c.breakImpulse) {
			return false;
		}

		this.cells[cell] = CellType.AIR;
		int above = cell + this.sx * this.sz;

		if (above < this.sx * this.sy * this.sz) {
			this.slopeIndex[above] = -1;
		}

		if (this.brokenCount == this.broken.length) {
			this.broken = Arrays.copyOf(this.broken, this.brokenCount * 2);
		}

		this.broken[this.brokenCount++] = cell;
		return true;
	}

	static int floor(double v) {
		int i = (int) v;
		return v < i ? i - 1 : i;
	}
}
