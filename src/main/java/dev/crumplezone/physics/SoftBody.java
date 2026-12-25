package dev.crumplezone.physics;

import dev.crumplezone.vehicle.VehicleSpec;

/**
 * The live state of one lattice. Mass points are joined by damped springs that yield, harden and snap; the solver
 * integrates them explicitly at {@link #DT}. Nothing in here knows about Minecraft.
 */
public final class SoftBody {
	public static final double DT = 0.0005;
	public static final int STEPS_PER_TICK = 100;
	public static double gravity = 9.81;

	public final Lattice lattice;
	public final VehicleSpec spec;
	public final int n;

	public final double[] px;
	public final double[] py;
	public final double[] pz;
	public final double[] vx;
	public final double[] vy;
	public final double[] vz;
	final double[] fx;
	final double[] fy;
	final double[] fz;
	public final double[] invMass;

	/** Current rest lengths; these drift away from the blueprint as metal deforms. */
	public final double[] rest;
	public final boolean[] broken;
	private final int[] live;
	private int liveCount;

	/** Nodes that belong to this body. A detached door is a body of its own with only the door's nodes switched on. */
	public final boolean[] nodeOn;
	public int[] active;
	public final boolean[] triOn;

	public final Wheel[] wheels;
	public final Powertrain power;
	public final Controls controls = new Controls();

	/** 0 closed, 1 released, 2 being pulled shut. */
	public final byte[] latch;

	public final float[] submerged;
	public double flood;
	private boolean wet;

	// Gathered while stepping, read and cleared by the owner once per tick.
	public double impactEnergy;
	public double impactPeak;
	public double impactX;
	public double impactY;
	public double impactZ;
	public double scrape;
	public double scrapeX;
	public double scrapeY;
	public double scrapeZ;
	public double carImpactEnergy;
	public double peakG;
	private double gFilter;
	private double lastCabinVx;
	private double lastCabinVy;
	private double lastCabinVz;
	private boolean cabinSeen;
	public boolean topologyChanged;
	public final IntList newlyBroken = new IntList();
	public double plasticWork;

	/** Optional spring that drags one node toward a target (the grabber tool). */
	public int grabNode = -1;
	public double grabX;
	public double grabY;
	public double grabZ;

	public boolean asleep;
	public int calmTicks;
	private int restTicks;
	private double restX;
	private double restY;
	private double restZ;
	private double airAx;
	private double airAy;
	private double airAz;
	private int stepCounter;

	private final double[] goodX;
	private final double[] goodY;
	private final double[] goodZ;

	public double minX;
	public double minY;
	public double minZ;
	public double maxX;
	public double maxY;
	public double maxZ;

	public SoftBody(Lattice lattice, VehicleSpec spec) {
		this.lattice = lattice;
		this.spec = spec;
		this.n = lattice.nodes;
		px = lattice.x.clone();
		py = lattice.y.clone();
		pz = lattice.z.clone();
		vx = new double[n];
		vy = new double[n];
		vz = new double[n];
		fx = new double[n];
		fy = new double[n];
		fz = new double[n];
		goodX = px.clone();
		goodY = py.clone();
		goodZ = pz.clone();
		invMass = new double[n];
		for (int i = 0; i < n; i++) {
			invMass[i] = 1 / lattice.mass[i];
		}
		rest = lattice.rest.clone();
		broken = new boolean[lattice.beams];
		live = new int[lattice.beams];
		nodeOn = new boolean[n];
		java.util.Arrays.fill(nodeOn, true);
		triOn = new boolean[lattice.tris];
		java.util.Arrays.fill(triOn, true);
		latch = new byte[lattice.latches.size()];
		submerged = new float[n];
		wheels = new Wheel[lattice.wheels.length];
		for (int i = 0; i < wheels.length; i++) {
			wheels[i] = new Wheel(lattice, lattice.wheels[i], i);
		}
		power = new Powertrain(spec, this);
		refresh();
		updateBounds();
	}

	/** Rebuilds the compact node and beam lists after beams broke or the body was split. */
	public void refresh() {
		int c = 0;
		for (int i = 0; i < n; i++) {
			if (nodeOn[i]) {
				c++;
			}
		}
		active = new int[c];
		c = 0;
		for (int i = 0; i < n; i++) {
			if (nodeOn[i]) {
				active[c++] = i;
			}
		}
		liveCount = 0;
		for (int b = 0; b < lattice.beams; b++) {
			if (!broken[b] && !nodeOn[lattice.beamA[b]]) {
				broken[b] = true;
			}
			if (!broken[b]) {
				live[liveCount++] = b;
			}
		}
		for (Wheel w : wheels) {
			w.present = nodeOn[w.mount.hub];
			if (w.present && !w.detached) {
				boolean front = broken[w.mount.armFrontBeam];
				boolean rear = broken[w.mount.armRearBeam];
				if (front && rear || !nodeOn[w.mount.tower] || !nodeOn[w.mount.armFront] || !nodeOn[w.mount.armRear]) {
					w.detach(this);
				}
			}
		}
		for (int t = 0; t < lattice.tris; t++) {
			if (triOn[t] && !(nodeOn[lattice.tri[t * 3]] && nodeOn[lattice.tri[t * 3 + 1]] && nodeOn[lattice.tri[t * 3 + 2]])) {
				triOn[t] = false;
			}
		}
	}

	/** Places the undeformed vehicle in the world. */
	public void place(double x, double y, double z, double yaw) {
		double c = Math.cos(yaw);
		double s = Math.sin(yaw);
		for (int i = 0; i < n; i++) {
			double lx = lattice.x[i];
			double lz = lattice.z[i];
			px[i] = x + lx * c - lz * s;
			py[i] = y + lattice.y[i];
			pz[i] = z + lx * s + lz * c;
			vx[i] = vy[i] = vz[i] = 0;
		}
		keepGood();
		updateBounds();
	}

	/** Call after restoring positions from a save. */
	public void settled() {
		keepGood();
		updateBounds();
	}

	public void wake() {
		asleep = false;
		calmTicks = 0;
		restTicks = 0;
	}

	public void beginTick(Terrain terrain) {
		impactEnergy = impactPeak = scrape = carImpactEnergy = peakG = plasticWork = 0;
		newlyBroken.clear();
		wet = false;
		double sub = 0;
		for (int i : active) {
			submerged[i] = 0;
			int idx = terrain.index(floor(px[i]), floor(py[i]), floor(pz[i]));
			if (idx >= 0 && terrain.fluid[idx] != 0) {
				double surface = terrain.cellY(idx) + terrain.fluidHeight[idx];
				float s = (float) Math.max(0, Math.min(1, (surface - py[i]) / 0.15 + 0.5));
				submerged[i] = s;
				sub += s;
				wet |= s > 0;
			}
		}
		sub /= Math.max(1, active.length);
		flood = Math.max(0, Math.min(1, flood + (sub > 0.25 ? sub * 0.006 : -0.004)));
		for (Wheel w : wheels) {
			w.beginTick();
		}
		power.beginTick();
	}

	void forces(Terrain terrain) {
		final double[] px = this.px;
		final double[] py = this.py;
		final double[] pz = this.pz;
		final double[] vx = this.vx;
		final double[] vy = this.vy;
		final double[] vz = this.vz;
		final double[] fx = this.fx;
		final double[] fy = this.fy;
		final double[] fz = this.fz;
		final int[] ba = lattice.beamA;
		final int[] bb = lattice.beamB;
		final double[] k = lattice.stiffness;
		final double[] damp = lattice.damp;
		final double[] yield = lattice.yield;
		final double[] rest0 = lattice.rest;
		final byte[] type = lattice.beamType;
		final int[] beamLatch = lattice.beamLatch;
		boolean snapped = false;

		for (int q = 0; q < liveCount; q++) {
			int b = live[q];
			int i = ba[b];
			int j = bb[b];
			double dx = px[j] - px[i];
			double dy = py[j] - py[i];
			double dz = pz[j] - pz[i];
			double len = Math.sqrt(dx * dx + dy * dy + dz * dz);
			if (len < 1e-6) {
				continue;
			}
			double r = rest[b];
			double e = len - r;
			byte t = type[b];
			if (t != Lattice.NORMAL && (t == Lattice.SUPPORT ? e >= 0 : e <= 0)) {
				continue;
			}
			int la = beamLatch[b];
			if (la >= 0 && latch[la] != 0) {
				if (latch[la] == 1) {
					continue;
				}
				// Closing: a gentle pull until the striker meets the catch.
				double pull = Math.min(900, 1400 * e) / len;
				double il = 1 / len;
				double cv = ((vx[j] - vx[i]) * dx + (vy[j] - vy[i]) * dy + (vz[j] - vz[i]) * dz) * il * il * 60;
				double g = pull + cv;
				fx[i] += dx * g;
				fy[i] += dy * g;
				fz[i] += dz * g;
				fx[j] -= dx * g;
				fy[j] -= dy * g;
				fz[j] -= dz * g;
				continue;
			}
			double inv = 1 / len;
			double kb = k[b];
			double f = kb * e;
			if (t == Lattice.NORMAL) {
				double l0 = rest0[b];
				double y = yield[b];
				if (f > y || f < -y) {
					double ratio = r / l0;
					double crushed = 1 - ratio;
					double limit;
					if (f > 0) {
						// Stretching work-hardens, then tears.
						limit = y * (1 + 1.2 * Math.max(0, ratio - 1));
						if (len > l0 * (1 + lattice.breakStrain[b]) || f > lattice.strength[b]) {
							broken[b] = true;
							newlyBroken.add(b);
							snapped = true;
							continue;
						}
					} else {
						// Sheet metal folds easily once it starts, then packs solid.
						limit = y * (1 - 0.45 * Math.min(1, Math.max(0, crushed) * 6));
						if (crushed > 0.55) {
							limit = y * (0.55 + 60 * (crushed - 0.55) * (crushed - 0.55) * 10);
						}
					}
					if (f > limit) {
						double d = (f - limit) / kb;
						rest[b] = r + d;
						plasticWork += limit * d;
						f = limit;
					} else if (-f > limit) {
						if (crushed > lattice.crushBreak[b]) {
							broken[b] = true;
							newlyBroken.add(b);
							snapped = true;
							continue;
						}
						double d = (-f - limit) / kb;
						double nr = Math.max(l0 * 0.12, r - d);
						plasticWork += limit * (r - nr);
						rest[b] = nr;
						f = kb * (len - nr);
					}
				}
			} else if (Math.abs(f) > lattice.strength[b]) {
				broken[b] = true;
				newlyBroken.add(b);
				snapped = true;
				continue;
			}
			f = f * inv + damp[b] * ((vx[j] - vx[i]) * dx + (vy[j] - vy[i]) * dy + (vz[j] - vz[i]) * dz) * inv * inv;
			dx *= f;
			dy *= f;
			dz *= f;
			fx[i] += dx;
			fy[i] += dy;
			fz[i] += dz;
			fx[j] -= dx;
			fy[j] -= dy;
			fz[j] -= dz;
		}
		if (snapped) {
			topologyChanged = true;
			refresh();
		}
		if (grabNode >= 0 && nodeOn[grabNode]) {
			int g = grabNode;
			double max = 26 / invMass[g] * 60;
			double gx = (grabX - px[g]) * 9000 - vx[g] * 1500;
			double gy = (grabY - py[g]) * 9000 - vy[g] * 1500;
			double gz = (grabZ - pz[g]) * 9000 - vz[g] * 1500;
			double l = Math.sqrt(gx * gx + gy * gy + gz * gz);
			double c = l > max ? max / l : 1;
			fx[g] += gx * c;
			fy[g] += gy * c;
			fz[g] += gz * c;
		}
		power.step(DT);
		for (Wheel w : wheels) {
			if (w.present) {
				w.step(this, terrain, DT);
			}
		}
	}

	void integrate(Terrain terrain) {
		if (stepCounter++ % 10 == 0) {
			air();
		}
		final double dt = DT;
		final double gx = airAx * dt;
		final double gy = (airAy - gravity) * dt;
		final double gz = airAz * dt;
		for (int i : active) {
			double im = invMass[i] * dt;
			double ux = vx[i] + fx[i] * im + gx;
			double uy = vy[i] + fy[i] * im + gy;
			double uz = vz[i] + fz[i] * im + gz;
			fx[i] = 0;
			fy[i] = 0;
			fz[i] = 0;
			if (wet && submerged[i] > 0) {
				double s = submerged[i];
				uy += gravity * dt * s * (1.35 - 0.75 * flood);
				double d = 1 - 2.6 * dt * s;
				ux *= d;
				uy *= d;
				uz *= d;
			}
			vx[i] = ux;
			vy[i] = uy;
			vz[i] = uz;
		}
		contacts(terrain);
		for (int i : active) {
			double s = vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i];
			if (s > 22500) {
				s = 150 / Math.sqrt(s);
				vx[i] *= s;
				vy[i] *= s;
				vz[i] *= s;
			}
			px[i] += vx[i] * dt;
			py[i] += vy[i] * dt;
			pz[i] += vz[i] * dt;
		}
		trackG();
	}

	private void air() {
		double sx = 0;
		double sy = 0;
		double sz = 0;
		double m = 0;
		for (int i : active) {
			double w = lattice.mass[i];
			sx += vx[i] * w;
			sy += vy[i] * w;
			sz += vz[i] * w;
			m += w;
		}
		sx /= m;
		sy /= m;
		sz /= m;
		double v = Math.sqrt(sx * sx + sy * sy + sz * sz);
		double area = spec.drag * m / spec.mass + (m < spec.mass * 0.3 ? 0.08 : 0);
		double k = -0.5 * 1.2 * area * v / m;
		airAx = k * sx;
		airAy = k * sy - 0.5 * 1.2 * spec.downforce * (sx * sx + sz * sz) / m;
		airAz = k * sz;
	}

	private void trackG() {
		int[] c = lattice.cabinNodes;
		if (!nodeOn[c[0]]) {
			return;
		}
		double ax = 0;
		double ay = 0;
		double az = 0;
		for (int i : c) {
			ax += vx[i];
			ay += vy[i];
			az += vz[i];
		}
		ax /= c.length;
		ay /= c.length;
		az /= c.length;
		if (cabinSeen) {
			double g = Math.sqrt(sq(ax - lastCabinVx) + sq(ay - lastCabinVy + gravity * DT) + sq(az - lastCabinVz)) / DT / 9.81;
			gFilter += (g - gFilter) * 0.03;
			peakG = Math.max(peakG, gFilter);
		}
		cabinSeen = true;
		lastCabinVx = ax;
		lastCabinVy = ay;
		lastCabinVz = az;
	}

	private static double sq(double v) {
		return v * v;
	}

	static int floor(double v) {
		int i = (int) v;
		return v < i ? i - 1 : i;
	}

	private void contacts(Terrain t) {
		for (int i : active) {
			double x = px[i];
			double y = py[i];
			double z = pz[i];
			int cx = floor(x);
			int cy = floor(y);
			int cz = floor(z);
			int idx = t.index(cx, cy, cz);
			if (idx < 0) {
				continue;
			}
			byte type = t.type[idx];
			if (type == Terrain.EMPTY) {
				// A sloped top may rise above its own cell.
				int below = idx - t.nx * t.nz;
				if (below >= 0 && t.type[below] == Terrain.RAMP) {
					ramp(t, below, i, x - cx, y - (cy - 1), z - cz);
				}
				continue;
			}
			double lx = x - cx;
			double ly = y - cy;
			double lz = z - cz;
			if (type == Terrain.RAMP) {
				ramp(t, idx, i, lx, ly, lz);
			} else if (type == Terrain.FULL) {
				int above = idx + t.nx * t.nz;
				if (above < t.nx * t.ny * t.nz && t.type[above] == Terrain.RAMP) {
					ramp(t, above, i, lx, ly - 1, lz);
					continue;
				}
				box(t, idx, i, cx, cy, cz, lx, ly, lz, 0, 0, 0, 1, 1, 1);
			} else {
				double[] b = t.boxes[idx];
				for (int q = 0; q < b.length; q += 6) {
					if (lx > b[q] && ly > b[q + 1] && lz > b[q + 2] && lx < b[q + 3] && ly < b[q + 4] && lz < b[q + 5]) {
						box(t, idx, i, cx, cy, cz, lx, ly, lz, b[q], b[q + 1], b[q + 2], b[q + 3], b[q + 4], b[q + 5]);
						break;
					}
				}
			}
		}
	}

	private void ramp(Terrain t, int idx, int i, double lx, double ly, double lz) {
		float[] h = t.ramp[idx];
		double a = h[0] + (h[1] - h[0]) * lx;
		double b = h[2] + (h[3] - h[2]) * lx;
		double top = a + (b - a) * lz;
		double depth = top - ly;
		if (depth <= 0) {
			return;
		}
		double sx = (h[1] - h[0]) * (1 - lz) + (h[3] - h[2]) * lz;
		double sz = b - a;
		double inv = 1 / Math.sqrt(1 + sx * sx + sz * sz);
		push(t, idx, i, -sx * inv, inv, -sz * inv, depth * inv);
	}

	private void box(Terrain t, int idx, int i, int cx, int cy, int cz, double x, double y, double z,
			double x0, double y0, double z0, double x1, double y1, double z1) {
		double best = Double.MAX_VALUE;
		double nx = 0;
		double ny = 1;
		double nz = 0;
		double d = y1 - y;
		if (y1 < 1 || !t.covers(cx, cy + 1, cz)) {
			best = d;
		}
		d = x - x0;
		if (d < best && (x0 > 0 || !t.covers(cx - 1, cy, cz))) {
			best = d;
			nx = -1;
			ny = 0;
		}
		d = x1 - x;
		if (d < best && (x1 < 1 || !t.covers(cx + 1, cy, cz))) {
			best = d;
			nx = 1;
			ny = 0;
		}
		d = z - z0;
		if (d < best && (z0 > 0 || !t.covers(cx, cy, cz - 1))) {
			best = d;
			nx = 0;
			ny = 0;
			nz = -1;
		}
		d = z1 - z;
		if (d < best && (z1 < 1 || !t.covers(cx, cy, cz + 1))) {
			best = d;
			nx = 0;
			ny = 0;
			nz = 1;
		}
		d = y - y0;
		if (d < best && (y0 > 0 || !t.covers(cx, cy - 1, cz))) {
			best = d;
			nx = 0;
			ny = -1;
			nz = 0;
		}
		if (best == Double.MAX_VALUE) {
			best = 0.2;
		}
		push(t, idx, i, nx, ny, nz, best);
	}

	private void push(Terrain t, int idx, int i, double nx, double ny, double nz, double depth) {
		double vn = vx[i] * nx + vy[i] * ny + vz[i] * nz;
		double want = Math.min(1.5, Math.max(0, depth - 0.004) * 60);
		if (vn >= want) {
			return;
		}
		double m = lattice.mass[i];
		double dv = want - vn;
		double jn = m * dv;
		vx[i] += nx * dv;
		vy[i] += ny * dv;
		vz[i] += nz * dv;
		vn = want;
		double tx = vx[i] - nx * vn;
		double ty = vy[i] - ny * vn;
		double tz = vz[i] - nz * vn;
		double vt = Math.sqrt(tx * tx + ty * ty + tz * tz);
		if (vt > 1e-9) {
			double cut = Math.min(0.42 * dv, vt);
			double s = cut / vt;
			vx[i] -= tx * s;
			vy[i] -= ty * s;
			vz[i] -= tz * s;
			if (vt > 1.5) {
				double work = m * cut * vt;
				scrape += work;
				scrapeX = px[i];
				scrapeY = py[i];
				scrapeZ = pz[i];
			}
		}
		hit(0.5 * jn * dv, px[i], py[i], pz[i], false);
		float strength = t.strength[idx];
		if (strength < 1e8f) {
			float sum = t.impulse[idx] + (float) jn;
			t.impulse[idx] = sum;
			// The window is ten milliseconds, so impulse / 0.01 s is the force the block has been feeling.
			if (sum * 100 > strength && (ny < 0.7 || strength < 12000)) {
				t.breakCell(idx);
			}
		}
	}

	void hit(double energy, double x, double y, double z, boolean car) {
		impactEnergy += energy;
		if (car) {
			carImpactEnergy += energy;
		}
		if (energy > impactPeak) {
			impactPeak = energy;
			impactX = x;
			impactY = y;
			impactZ = z;
		}
	}

	/** Blocks forget old hits; call every ten milliseconds of simulated time. */
	static void relax(Terrain t) {
		int n = t.nx * t.ny * t.nz;
		float[] a = t.impulse;
		for (int i = 0; i < n; i++) {
			if (a[i] != 0) {
				a[i] = a[i] < 0.5f ? 0 : a[i] * 0.35f;
			}
		}
	}

	/** Returns false when the simulation blew up and had to be rolled back. */
	public boolean endTick() {
		boolean ok = true;
		for (int i : active) {
			double s = px[i] + py[i] + pz[i] + vx[i] + vy[i] + vz[i];
			if (Double.isNaN(s) || Double.isInfinite(s)) {
				ok = false;
				break;
			}
		}
		if (!ok) {
			System.arraycopy(goodX, 0, px, 0, n);
			System.arraycopy(goodY, 0, py, 0, n);
			System.arraycopy(goodZ, 0, pz, 0, n);
			java.util.Arrays.fill(vx, 0);
			java.util.Arrays.fill(vy, 0);
			java.util.Arrays.fill(vz, 0);
			java.util.Arrays.fill(fx, 0);
			java.util.Arrays.fill(fy, 0);
			java.util.Arrays.fill(fz, 0);
			for (Wheel w : wheels) {
				w.calm();
			}
		} else {
			keepGood();
		}
		// Torn panels stop taking part in contact.
		for (int t = 0; t < lattice.tris; t++) {
			if (triOn[t]) {
				int a = lattice.tri[t * 3];
				int b = lattice.tri[t * 3 + 1];
				int c = lattice.tri[t * 3 + 2];
				if (torn(a, b) || torn(b, c) || torn(c, a)) {
					triOn[t] = false;
				}
			}
		}
		if (newlyBroken.size > 0) {
			tearOff();
		}
		for (int i = 0; i < latch.length; i++) {
			if (latch[i] == 2) {
				boolean shut = true;
				boolean any = false;
				for (int b = 0; b < lattice.beams; b++) {
					if (lattice.beamLatch[b] == i && !broken[b]) {
						any = true;
						shut &= length(b) < rest[b] + 0.05;
					}
				}
				if (shut || !any) {
					latch[i] = (byte) (any ? 0 : 1);
				}
			}
		}
		updateBounds();
		// Panels can hum for a long time after everything else has come to rest, so judge by the motion overall.
		double fastest = 0;
		double energy = 0;
		double mass = 0;
		double cx = 0;
		double cy = 0;
		double cz = 0;
		for (int i : active) {
			double v2 = vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i];
			fastest = Math.max(fastest, v2);
			energy += lattice.mass[i] * v2;
			mass += lattice.mass[i];
			cx += lattice.mass[i] * px[i];
			cy += lattice.mass[i] * py[i];
			cz += lattice.mass[i] * pz[i];
		}
		cx /= mass;
		cy /= mass;
		cz /= mass;
		// A wreck that quivers without getting anywhere may rest as well.
		if (sq(cx - restX) + sq(cy - restY) + sq(cz - restZ) > 0.03 * 0.03 || energy > 0.5 * mass || grabNode >= 0) {
			restX = cx;
			restY = cy;
			restZ = cz;
			restTicks = 0;
		}
		restTicks++;
		calmTicks = energy < 0.0009 * mass && fastest < 0.09 && grabNode < 0 || restTicks > 60 ? calmTicks + 1 : 0;
		return ok;
	}

	/** Once a panel has lost enough of its mounts the rest go too, like a zip. */
	private void tearOff() {
		boolean any = false;
		for (int p = 1; p < lattice.partMounts.length; p++) {
			int[] held = lattice.partMounts[p];
			int gone = 0;
			for (int b : held) {
				gone += broken[b] ? 1 : 0;
			}
			if (held.length == 0 || gone == 0 || gone < held.length * lattice.partTear[p]) {
				continue;
			}
			for (int b = 0; b < lattice.beams; b++) {
				if (!broken[b] && (lattice.nodePart[lattice.beamA[b]] == p) != (lattice.nodePart[lattice.beamB[b]] == p)) {
					broken[b] = true;
					newlyBroken.add(b);
					any = true;
				}
			}
		}
		if (any) {
			topologyChanged = true;
			refresh();
		}
	}

	private void keepGood() {
		System.arraycopy(px, 0, goodX, 0, n);
		System.arraycopy(py, 0, goodY, 0, n);
		System.arraycopy(pz, 0, goodZ, 0, n);
	}

	private boolean torn(int a, int b) {
		double now = sq(px[a] - px[b]) + sq(py[a] - py[b]) + sq(pz[a] - pz[b]);
		double was = sq(lattice.x[a] - lattice.x[b]) + sq(lattice.y[a] - lattice.y[b]) + sq(lattice.z[a] - lattice.z[b]);
		return now > was * 4.8 + 0.02;
	}

	public double length(int b) {
		int i = lattice.beamA[b];
		int j = lattice.beamB[b];
		return Math.sqrt(sq(px[j] - px[i]) + sq(py[j] - py[i]) + sq(pz[j] - pz[i]));
	}

	public void updateBounds() {
		minX = minY = minZ = Double.MAX_VALUE;
		maxX = maxY = maxZ = -Double.MAX_VALUE;
		for (int i : active) {
			minX = Math.min(minX, px[i]);
			minY = Math.min(minY, py[i]);
			minZ = Math.min(minZ, pz[i]);
			maxX = Math.max(maxX, px[i]);
			maxY = Math.max(maxY, py[i]);
			maxZ = Math.max(maxZ, pz[i]);
		}
		for (Wheel w : wheels) {
			if (w.present) {
				int h = w.mount.hub;
				double r = w.mount.radius;
				minX = Math.min(minX, px[h] - r);
				minY = Math.min(minY, py[h] - r);
				minZ = Math.min(minZ, pz[h] - r);
				maxX = Math.max(maxX, px[h] + r);
				maxY = Math.max(maxY, py[h] + r);
				maxZ = Math.max(maxZ, pz[h] + r);
			}
		}
	}

	/** Splits the nodes into groups that are still joined by beams. Returns the group of each node, or -1. */
	public int[] components(int[] countOut) {
		int[] parent = new int[n];
		for (int i = 0; i < n; i++) {
			parent[i] = i;
		}
		for (int q = 0; q < liveCount; q++) {
			int b = live[q];
			if (lattice.beamType[b] == Lattice.SUPPORT) {
				continue;
			}
			int la = lattice.beamLatch[b];
			if (la >= 0 && latch[la] == 1) {
				continue;
			}
			union(parent, lattice.beamA[b], lattice.beamB[b]);
		}
		for (Wheel w : wheels) {
			if (w.present && !w.detached) {
				union(parent, w.mount.hub, w.mount.tower);
			}
		}
		int[] id = new int[n];
		int[] map = new int[n];
		java.util.Arrays.fill(map, -1);
		int groups = 0;
		for (int i = 0; i < n; i++) {
			if (!nodeOn[i]) {
				id[i] = -1;
				continue;
			}
			int r = find(parent, i);
			if (map[r] < 0) {
				map[r] = groups++;
			}
			id[i] = map[r];
		}
		countOut[0] = groups;
		return id;
	}

	private static int find(int[] p, int i) {
		while (p[i] != i) {
			p[i] = p[p[i]];
			i = p[i];
		}
		return i;
	}

	private static void union(int[] p, int a, int b) {
		a = find(p, a);
		b = find(p, b);
		if (a != b) {
			p[Math.max(a, b)] = Math.min(a, b);
		}
	}

	/** Moves one group of nodes out of this body into a new one. */
	public SoftBody split(int[] group, int which) {
		SoftBody o = new SoftBody(lattice, spec);
		copyState(o);
		for (int i = 0; i < n; i++) {
			boolean mine = nodeOn[i] && group[i] == which;
			o.nodeOn[i] = mine;
			if (mine) {
				nodeOn[i] = false;
			}
		}
		for (int b = 0; b < lattice.beams; b++) {
			if (!broken[b] && (nodeOn[lattice.beamA[b]] != nodeOn[lattice.beamB[b]] || o.nodeOn[lattice.beamA[b]] != o.nodeOn[lattice.beamB[b]])) {
				broken[b] = true;
				o.broken[b] = true;
			}
		}
		o.power.running = false;
		o.power.dead = true;
		refresh();
		o.refresh();
		updateBounds();
		o.updateBounds();
		return o;
	}

	private void copyState(SoftBody o) {
		System.arraycopy(px, 0, o.px, 0, n);
		System.arraycopy(py, 0, o.py, 0, n);
		System.arraycopy(pz, 0, o.pz, 0, n);
		System.arraycopy(vx, 0, o.vx, 0, n);
		System.arraycopy(vy, 0, o.vy, 0, n);
		System.arraycopy(vz, 0, o.vz, 0, n);
		System.arraycopy(rest, 0, o.rest, 0, rest.length);
		System.arraycopy(broken, 0, o.broken, 0, broken.length);
		System.arraycopy(nodeOn, 0, o.nodeOn, 0, n);
		System.arraycopy(triOn, 0, o.triOn, 0, triOn.length);
		System.arraycopy(latch, 0, o.latch, 0, latch.length);
		for (int i = 0; i < wheels.length; i++) {
			o.wheels[i].copyFrom(wheels[i]);
		}
		o.keepGood();
	}

	public boolean isDebris() {
		return !nodeOn[lattice.cabinNodes[0]];
	}

	public double totalMass() {
		double m = 0;
		for (int i : active) {
			m += lattice.mass[i];
		}
		return m;
	}

	/** Mass-weighted mean velocity. */
	public double[] velocity() {
		double[] v = new double[3];
		double m = 0;
		for (int i : active) {
			double w = lattice.mass[i];
			v[0] += vx[i] * w;
			v[1] += vy[i] * w;
			v[2] += vz[i] * w;
			m += w;
		}
		v[0] /= m;
		v[1] /= m;
		v[2] /= m;
		return v;
	}

	public void addVelocity(double x, double y, double z) {
		for (int i : active) {
			vx[i] += x;
			vy[i] += y;
			vz[i] += z;
		}
		cabinSeen = false;
		wake();
	}

	/** Radial blast. Strength is the velocity change in m/s of a light panel right next to the centre. */
	public void blast(double x, double y, double z, double radius, double strength) {
		for (int i : active) {
			double dx = px[i] - x;
			double dy = py[i] - y;
			double dz = pz[i] - z;
			double d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.05;
			if (d < radius) {
				double f = strength * (1 - d / radius) * Math.min(3, 4.5 * invMass[i]) / d;
				vx[i] += dx * f;
				vy[i] += (dy + d * 0.35) * f;
				vz[i] += dz * f;
			}
		}
		wake();
	}

	/** Point impulse (N s) spread over the nodes near a location. */
	public void impulse(double x, double y, double z, double jx, double jy, double jz, double radius) {
		double total = 0;
		for (int i : active) {
			total += weight(i, x, y, z, radius);
		}
		if (total <= 0) {
			return;
		}
		for (int i : active) {
			double w = weight(i, x, y, z, radius) / total * invMass[i];
			vx[i] += jx * w;
			vy[i] += jy * w;
			vz[i] += jz * w;
		}
		wake();
	}

	/** Like {@link #impulse}, but shared out by mass, so that thin panels are not torn off by it. */
	public void shove(double x, double y, double z, double jx, double jy, double jz, double radius) {
		double total = 0;
		for (int i : active) {
			if (invMass[i] > 0) {
				total += weight(i, x, y, z, radius) / invMass[i];
			}
		}
		if (total <= 0) {
			return;
		}
		for (int i : active) {
			double w = weight(i, x, y, z, radius) / total;
			vx[i] += jx * w;
			vy[i] += jy * w;
			vz[i] += jz * w;
		}
		wake();
	}

	private double weight(int i, double x, double y, double z, double radius) {
		double d2 = sq(px[i] - x) + sq(py[i] - y) + sq(pz[i] - z);
		double r2 = radius * radius;
		return d2 >= r2 ? 0 : 1 - d2 / r2;
	}

	public int nearestNode(double x, double y, double z) {
		int best = -1;
		double bd = Double.MAX_VALUE;
		for (int i : active) {
			double d = sq(px[i] - x) + sq(py[i] - y) + sq(pz[i] - z);
			if (d < bd) {
				bd = d;
				best = i;
			}
		}
		return best;
	}

	/** Undoes all damage while keeping the vehicle where it is, upright and facing the same way. */
	public void repair(double liftY) {
		double[] pose = new double[12];
		Pose.of(this, pose);
		double yaw = Math.atan2(-pose[9], pose[11]);
		System.arraycopy(lattice.rest, 0, rest, 0, rest.length);
		java.util.Arrays.fill(broken, false);
		java.util.Arrays.fill(nodeOn, true);
		java.util.Arrays.fill(triOn, true);
		java.util.Arrays.fill(latch, (byte) 0);
		for (int i = 0; i < wheels.length; i++) {
			wheels[i].reset();
		}
		flood = 0;
		power.reset();
		refresh();
		place(pose[0], pose[1] + liftY, pose[2], yaw);
		wake();
	}

	/** Permanent strain near a beam group, as a fraction. */
	public double strain(int[] beams) {
		if (beams.length == 0) {
			return 0;
		}
		double s = 0;
		for (int b : beams) {
			s += broken[b] ? 1 : Math.abs(rest[b] / lattice.rest[b] - 1);
		}
		return s / beams.length;
	}
}
