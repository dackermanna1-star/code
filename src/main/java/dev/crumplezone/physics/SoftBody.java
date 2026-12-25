package dev.crumplezone.physics;

/**
 * Dynamic state of a node/beam body. Beams are damped springs that yield plastically: past their yield force the rest
 * length creeps and work-hardens, which is what leaves a permanent dent, and past their break strain they snap.
 */
public final class SoftBody {
	/** Solver step in seconds. One 20 Hz game tick is a hundred of these. */
	public static final double DT = 1.0 / 2000;
	public static final double GRAVITY = 9.81;
	/** Compression at which crushed structure is solid metal and stops folding. */
	private static final double MIN_LENGTH = 0.22;

	public final Structure structure;
	public final int n;
	public final double[] px, py, pz, vx, vy, vz, fx, fy, fz, inv;
	public final double[] rest, yieldTension, yieldCompression;
	public final boolean[] broken;
	/** Nodes of pieces left far behind. They hold still so that they cost nothing and cannot fall out of the world. */
	public final boolean[] frozen;
	/** Distance each node may travel before it could possibly touch anything. */
	private final double[] clear;
	private final double[] clearExtra;

	/** Impulse exchanged with the world since the last reset, and where it was strongest. */
	public double impact, impactX, impactY, impactZ;
	private double impactPeak;
	/** Sliding contact since the last reset: impulse-weighted speed, and a representative point. */
	public double scrape, scrapeX, scrapeY, scrapeZ;
	/** Plastic work done on the structure since the last reset, in joules. */
	public double plasticWork;
	public int brokenThisTick;
	public Surface impactSurface = Surface.STONE;

	private final Contact contact = new Contact();

	public SoftBody(Structure s) {
		this.structure = s;
		this.n = s.nodeCount;
		this.px = s.x.clone();
		this.py = s.y.clone();
		this.pz = s.z.clone();
		this.vx = new double[this.n];
		this.vy = new double[this.n];
		this.vz = new double[this.n];
		this.fx = new double[this.n];
		this.fy = new double[this.n];
		this.fz = new double[this.n];
		this.inv = new double[this.n];
		this.clear = new double[this.n];
		this.clearExtra = new double[s.triangles.length / 3];
		this.rest = s.rest.clone();
		this.yieldTension = s.yieldTension.clone();
		this.yieldCompression = s.yieldCompression.clone();
		this.broken = new boolean[s.beamCount];
		this.frozen = new boolean[this.n];

		for (int i = 0; i < this.n; i++) {
			this.inv[i] = 1 / s.mass[i];
		}
	}

	/** Places the body, at rest and undamaged in shape, with its origin at a position and heading. */
	public void place(double x, double y, double z, double yaw) {
		Structure s = this.structure;
		double sin = Math.sin(yaw);
		double cos = Math.cos(yaw);

		for (int i = 0; i < this.n; i++) {
			this.px[i] = x + s.x[i] * cos - s.z[i] * sin;
			this.py[i] = y + s.y[i];
			this.pz[i] = z + s.x[i] * sin + s.z[i] * cos;
			this.vx[i] = this.vy[i] = this.vz[i] = 0;
			this.clear[i] = 0;
			this.frozen[i] = false;
		}

		java.util.Arrays.fill(this.clearExtra, 0);
	}

	/** Moves everything by the same amount, keeping shape and speed. */
	public void translate(double x, double y, double z) {
		for (int i = 0; i < this.n; i++) {
			this.px[i] += x;
			this.py[i] += y;
			this.pz[i] += z;
			this.clear[i] = 0;
		}

		java.util.Arrays.fill(this.clearExtra, 0);
	}

	public void restoreShape() {
		Structure s = this.structure;
		System.arraycopy(s.rest, 0, this.rest, 0, s.beamCount);
		System.arraycopy(s.yieldTension, 0, this.yieldTension, 0, s.beamCount);
		System.arraycopy(s.yieldCompression, 0, this.yieldCompression, 0, s.beamCount);
		java.util.Arrays.fill(this.broken, false);
	}

	public void resetTickStats() {
		this.impact = 0;
		this.impactPeak = 0;
		this.scrape = 0;
		this.plasticWork = 0;
		this.brokenThisTick = 0;
		// Block changes between ticks invalidate cached clearances.
		java.util.Arrays.fill(this.clear, 0);
		java.util.Arrays.fill(this.clearExtra, 0);
	}

	public void addForce(int i, double x, double y, double z) {
		this.fx[i] += x;
		this.fy[i] += y;
		this.fz[i] += z;
	}

	public void computeBeamForces() {
		Structure s = this.structure;
		int[] ba = s.beamA;
		int[] bb = s.beamB;
		double[] k = s.stiffness;
		double[] c = s.damping;
		double[] px = this.px;
		double[] py = this.py;
		double[] pz = this.pz;
		double[] vx = this.vx;
		double[] vy = this.vy;
		double[] vz = this.vz;
		double[] fx = this.fx;
		double[] fy = this.fy;
		double[] fz = this.fz;
		double[] rest = this.rest;
		double[] yt = this.yieldTension;
		double[] yc = this.yieldCompression;
		boolean[] broken = this.broken;

		for (int i = 0; i < ba.length; i++) {
			if (broken[i]) {
				continue;
			}

			int a = ba[i];
			int b = bb[i];
			double dx = px[b] - px[a];
			double dy = py[b] - py[a];
			double dz = pz[b] - pz[a];
			double d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9;
			double inv = 1 / d;
			double spring = k[i] * (d - rest[i]);

			if (spring > yt[i] || spring < -yc[i]) {
				spring = this.yield(i, spring, d);

				if (broken[i]) {
					continue;
				}
			}

			double rate = ((vx[b] - vx[a]) * dx + (vy[b] - vy[a]) * dy + (vz[b] - vz[a]) * dz) * inv;
			double f = (spring + c[i] * rate) * inv;
			dx *= f;
			dy *= f;
			dz *= f;
			fx[a] += dx;
			fy[a] += dy;
			fz[a] += dz;
			fx[b] -= dx;
			fy[b] -= dy;
			fz[b] -= dz;
		}
	}

	private double yield(int i, double spring, double d) {
		Structure s = this.structure;
		double original = s.rest[i];

		if (Math.abs(spring) > s.strength[i]) {
			this.snap(i);
			return 0;
		}

		if (spring > 0) {
			double creep = (spring - this.yieldTension[i]) / s.stiffness[i];
			this.rest[i] += creep;
			this.plasticWork += creep * this.yieldTension[i];
			double hardening = 1 + 1.2 * creep / original;
			this.yieldTension[i] *= hardening;

			if (this.rest[i] > original * (1 + s.breakStrain[i])) {
				this.snap(i);
				return 0;
			}

			return s.stiffness[i] * (d - this.rest[i]);
		}

		double creep = (-spring - this.yieldCompression[i]) / s.stiffness[i];
		double floor = original * MIN_LENGTH;

		if (this.rest[i] - creep < floor) {
			creep = Math.max(0, this.rest[i] - floor);
		}

		this.rest[i] -= creep;
		this.plasticWork += creep * this.yieldCompression[i];
		this.yieldCompression[i] *= 1 + 0.9 * creep / original;
		return s.stiffness[i] * (d - this.rest[i]);
	}

	/** Recreates the work hardening that goes with the current rest lengths, after loading a saved shape. */
	public void rehardenFromRest() {
		Structure s = this.structure;

		for (int i = 0; i < s.beamCount; i++) {
			double strain = this.rest[i] / s.rest[i] - 1;
			this.yieldTension[i] = s.yieldTension[i] * (1 + 1.2 * Math.max(0, strain));
			this.yieldCompression[i] = s.yieldCompression[i] * (1 + 0.9 * Math.max(0, -strain));
		}
	}

	public void snap(int i) {
		if (!this.broken[i]) {
			this.broken[i] = true;
			this.brokenThisTick++;
		}
	}

	/** Turns accumulated forces and gravity into velocity, then clears the accumulators. */
	public void integrateVelocity(double dt) {
		for (int i = 0; i < this.n; i++) {
			if (this.frozen[i]) {
				this.vx[i] = this.vy[i] = this.vz[i] = 0;
				this.fx[i] = this.fy[i] = this.fz[i] = 0;
				continue;
			}

			double s = this.inv[i] * dt;
			this.vx[i] += this.fx[i] * s;
			this.vy[i] += this.fy[i] * s - GRAVITY * dt;
			this.vz[i] += this.fz[i] * s;
			this.fx[i] = 0;
			this.fy[i] = 0;
			this.fz[i] = 0;
		}
	}

	public void integratePosition(double dt) {
		for (int i = 0; i < this.n; i++) {
			this.px[i] += this.vx[i] * dt;
			this.py[i] += this.vy[i] * dt;
			this.pz[i] += this.vz[i] * dt;
		}
	}

	/** Resolves nodes, and the middles of body panels, against blocks as inelastic impulses with Coulomb friction. */
	public void collideWorld(VoxelGrid grid, double dt) {
		for (int i = 0; i < this.n; i++) {
			double speed = Math.abs(this.vx[i]) + Math.abs(this.vy[i]) + Math.abs(this.vz[i]);
			this.clear[i] -= speed * dt;

			if (this.clear[i] > 0 || this.frozen[i]) {
				continue;
			}

			if (!grid.contact(this.px[i], this.py[i], this.pz[i], this.contact)) {
				this.clear[i] = grid.clearance(this.px[i], this.py[i], this.pz[i]);
				continue;
			}

			this.resolve(grid, i, i, i, dt, this.px[i], this.py[i], this.pz[i]);
		}

		int[] t = this.structure.triangles;

		for (int i = 0; i < this.clearExtra.length; i++) {
			int a = t[i * 3];
			int b = t[i * 3 + 1];
			int c = t[i * 3 + 2];
			double speed = Math.max(Math.abs(this.vx[a]) + Math.abs(this.vy[a]) + Math.abs(this.vz[a]),
					Math.max(Math.abs(this.vx[b]) + Math.abs(this.vy[b]) + Math.abs(this.vz[b]),
							Math.abs(this.vx[c]) + Math.abs(this.vy[c]) + Math.abs(this.vz[c])));
			this.clearExtra[i] -= speed * dt;

			if (this.clearExtra[i] > 0) {
				continue;
			}

			double x = (this.px[a] + this.px[b] + this.px[c]) / 3;
			double y = (this.py[a] + this.py[b] + this.py[c]) / 3;
			double z = (this.pz[a] + this.pz[b] + this.pz[c]) / 3;

			if (!grid.contact(x, y, z, this.contact)) {
				this.clearExtra[i] = grid.clearance(x, y, z);
				continue;
			}

			this.resolve(grid, a, b, c, dt, x, y, z);
		}
	}

	private void resolve(VoxelGrid grid, int a, int b, int c, double dt, double x, double y, double z) {
		Contact ct = this.contact;
		boolean single = a == b;
		double w = single ? 1 : 1 / 3.0;
		double invMass = single ? this.inv[a] : w * w * (this.inv[a] + this.inv[b] + this.inv[c]);
		double ux = single ? this.vx[a] : w * (this.vx[a] + this.vx[b] + this.vx[c]);
		double uy = single ? this.vy[a] : w * (this.vy[a] + this.vy[b] + this.vy[c]);
		double uz = single ? this.vz[a] : w * (this.vz[a] + this.vz[b] + this.vz[c]);
		double vn = ux * ct.nx + uy * ct.ny + uz * ct.nz;
		double push = Math.min(3, Math.max(0, ct.depth - 0.004) * 0.15 / dt);
		double dv = push - vn;

		if (dv <= 0) {
			return;
		}

		double jn = dv / invMass;
		double tx = ux - vn * ct.nx;
		double ty = uy - vn * ct.ny;
		double tz = uz - vn * ct.nz;
		double slide = Math.sqrt(tx * tx + ty * ty + tz * tz);
		double jt = slide > 1e-9 ? Math.min(slide / invMass, ct.surface.body * jn) / slide : 0;
		double jx = jn * ct.nx - jt * tx;
		double jy = jn * ct.ny - jt * ty;
		double jz = jn * ct.nz - jt * tz;
		this.push(a, w, jx, jy, jz);

		if (!single) {
			this.push(b, w, jx, jy, jz);
			this.push(c, w, jx, jy, jz);
		}

		grid.hit(ct.cell, jn);

		if (vn < -0.8) {
			this.addImpact(-vn / invMass, x, y, z, ct.surface);
		}

		if (slide > 1.5) {
			this.addScrape(slide * jn, x, y, z);
		}
	}

	public void addImpact(double j, double x, double y, double z, Surface surface) {
		this.impact += j;

		if (j > this.impactPeak) {
			this.impactPeak = j;
			this.impactX = x;
			this.impactY = y;
			this.impactZ = z;
			this.impactSurface = surface;
		}
	}

	public void addScrape(double amount, double x, double y, double z) {
		this.scrape += amount;
		this.scrapeX = x;
		this.scrapeY = y;
		this.scrapeZ = z;
	}

	/** Applies a share of an impulse to a node. */
	public void push(int i, double w, double jx, double jy, double jz) {
		double s = w * this.inv[i];
		this.vx[i] += jx * s;
		this.vy[i] += jy * s;
		this.vz[i] += jz * s;
	}

	public boolean isFinite() {
		double sum = 0;

		for (int i = 0; i < this.n; i++) {
			sum += this.px[i] + this.py[i] + this.pz[i] + this.vx[i] + this.vy[i] + this.vz[i];
		}

		return Double.isFinite(sum);
	}
}
