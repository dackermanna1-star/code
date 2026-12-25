package dev.crumplezone.physics;

import java.util.List;

/** Steps a group of vehicles that may touch each other in lockstep. */
public final class Solver {
	private static final int CONTACT_EVERY = 2;
	private static final double SKIN = 0.015;
	private static final double DEEP = 0.28;
	/** Speed at which overlapping metal eases apart, per metre of overlap and at most. */
	private static final double PUSH = 3;
	private static final double PUSH_MAX = 0.25;

	private final List<SoftBody> bodies;
	private final List<Terrain> terrains;
	private final int count;
	/** Steps between searches for things that might touch. */
	private static final int GATHER_EVERY = 20;
	private static final double CELL = 0.4;

	/** Per ordered pair: nodes of a that are near b, wheels of a near b, and what each of them might touch. */
	private final Candidates[] nodes;
	private final Candidates[] wheels;
	private final Candidates[] posts;
	private final IntList near = new IntList();
	private final Grid grid = new Grid();
	private final double[] fastest;
	private final Contact c = new Contact();

	private static final class Contact {
		int tri;
		double dist;
		double wa;
		double wb;
		double wc;
		double nx;
		double ny;
		double nz;
	}

	/** Points, each with the triangles it might run into before the next search. */
	private static final class Candidates {
		final IntList points = new IntList();
		final IntList from = new IntList();
		final IntList tris = new IntList();

		void clear() {
			points.clear();
			from.clear();
			tris.clear();
		}

		void open(int point) {
			points.add(point);
			from.add(tris.size);
		}

		void close() {
			if (from.a[points.size - 1] == tris.size) {
				points.size--;
				from.size--;
			}
		}

		int end(int i) {
			return i + 1 < from.size ? from.a[i + 1] : tris.size;
		}
	}

	/** Triangles sorted into cubes, with room to spare for their movement until the next search. */
	private static final class Grid {
		double x0;
		double y0;
		double z0;
		int nx;
		int ny;
		int nz;
		int[] start = new int[256];
		int[] items = new int[1024];
		double[] box = new double[1536];

		private int cell(double v, double origin, int n) {
			return Math.max(0, Math.min(n - 1, (int) ((v - origin) / CELL)));
		}

		void build(SoftBody q, IntList ts, double ax, double ay, double az, double bx, double by, double bz) {
			x0 = ax;
			y0 = ay;
			z0 = az;
			nx = Math.max(1, Math.min(40, (int) ((bx - ax) / CELL) + 1));
			ny = Math.max(1, Math.min(40, (int) ((by - ay) / CELL) + 1));
			nz = Math.max(1, Math.min(40, (int) ((bz - az) / CELL) + 1));
			int cells = nx * ny * nz;
			if (start.length < cells + 2) {
				start = new int[cells * 2];
			}
			java.util.Arrays.fill(start, 0, cells + 2, 0);
			if (box.length < ts.size * 6) {
				box = new double[ts.size * 12];
			}
			int[] tri = q.lattice.tri;
			for (int i = 0; i < ts.size; i++) {
				int t = ts.a[i] * 3;
				int a = tri[t];
				int b = tri[t + 1];
				int c = tri[t + 2];
				// How far this triangle can get, seen from anything moving with its own vehicle's bounds.
				double pad = DEEP + 0.03 + GATHER_EVERY * SoftBody.DT * Math.max(speed(q, a), Math.max(speed(q, b), speed(q, c)));
				box[i * 6] = Math.min(q.px[a], Math.min(q.px[b], q.px[c])) - pad;
				box[i * 6 + 1] = Math.min(q.py[a], Math.min(q.py[b], q.py[c])) - pad;
				box[i * 6 + 2] = Math.min(q.pz[a], Math.min(q.pz[b], q.pz[c])) - pad;
				box[i * 6 + 3] = Math.max(q.px[a], Math.max(q.px[b], q.px[c])) + pad;
				box[i * 6 + 4] = Math.max(q.py[a], Math.max(q.py[b], q.py[c])) + pad;
				box[i * 6 + 5] = Math.max(q.pz[a], Math.max(q.pz[b], q.pz[c])) + pad;
			}
			for (int pass = 0; pass < 2; pass++) {
				for (int i = 0; i < ts.size; i++) {
					int i0 = cell(box[i * 6], x0, nx);
					int i1 = cell(box[i * 6 + 3], x0, nx);
					int j0 = cell(box[i * 6 + 1], y0, ny);
					int j1 = cell(box[i * 6 + 4], y0, ny);
					int k0 = cell(box[i * 6 + 2], z0, nz);
					int k1 = cell(box[i * 6 + 5], z0, nz);
					for (int j = j0; j <= j1; j++) {
						for (int k = k0; k <= k1; k++) {
							for (int c = (j * nz + k) * nx + i0, e = c + i1 - i0; c <= e; c++) {
								if (pass == 0) {
									start[c + 2]++;
								} else {
									items[start[c + 1]++] = i;
								}
							}
						}
					}
				}
				if (pass == 0) {
					for (int c = 2; c <= cells + 1; c++) {
						start[c] += start[c - 1];
					}
					if (items.length < start[cells + 1]) {
						items = new int[start[cells + 1] * 2];
					}
				}
			}
		}

		private static double speed(SoftBody q, int i) {
			return Math.abs(q.vx[i]) + Math.abs(q.vy[i]) + Math.abs(q.vz[i]);
		}

		/** Adds the triangles whose padded boxes come within reach of a point. */
		void at(double x, double y, double z, double reach, IntList ts, IntList out) {
			int c = (cell(y, y0, ny) * nz + cell(z, z0, nz)) * nx + cell(x, x0, nx);
			for (int n = start[c]; n < start[c + 1]; n++) {
				int i = items[n];
				int o = i * 6;
				if (x > box[o] - reach && x < box[o + 3] + reach && y > box[o + 1] - reach && y < box[o + 4] + reach && z > box[o + 2] - reach && z < box[o + 5] + reach) {
					out.add(ts.a[i]);
				}
			}
		}
	}

	/** Called between sub-frames so the owner can record motion for clients. */
	public interface Recorder {
		void frame(int index);
	}

	public Solver(List<SoftBody> bodies, List<Terrain> terrains) {
		this.bodies = bodies;
		this.terrains = terrains;
		this.count = bodies.size();
		nodes = lists(count * count);
		wheels = lists(count * count);
		posts = lists(count);
		fastest = new double[count];
	}

	private static Candidates[] lists(int n) {
		Candidates[] l = new Candidates[n];
		for (int i = 0; i < n; i++) {
			l[i] = new Candidates();
		}
		return l;
	}

	public void run(int steps, int frames, Recorder recorder) {
		for (int i = 0; i < count; i++) {
			bodies.get(i).beginTick(terrains.get(i));
		}
		int next = 1;
		for (int s = 0; s < steps; s++) {
			if (s % GATHER_EVERY == 0) {
				gather();
			}
			for (int i = 0; i < count; i++) {
				bodies.get(i).forces(terrains.get(i));
			}
			for (int a = 0; a < count; a++) {
				for (int b = 0; b < count; b++) {
					Candidates w = wheels[a * count + b];
					for (int i = 0; i < w.points.size; i++) {
						for (int t = w.from.a[i], e = w.end(i); t < e; t++) {
							bodies.get(a).wheels[w.points.a[i]].pressOn(bodies.get(a), bodies.get(b), w.tris.a[t], SoftBody.DT);
						}
					}
				}
			}
			if (s % CONTACT_EVERY == 0) {
				for (int a = 0; a < count; a++) {
					for (int b = 0; b < count; b++) {
						Candidates ns = nodes[a * count + b];
						// Wrecks leaning on each other do not need as many looks as wrecks in the making.
						if (ns.points.size > 0 && (s % (CONTACT_EVERY * 2) == 0 || fastest[a] + fastest[b] > 4)) {
							bodyContacts(bodies.get(a), bodies.get(b), ns);
						}
					}
					if (posts[a].points.size > 0) {
						postContacts(bodies.get(a), terrains.get(a), posts[a]);
					}
				}
			}
			for (int i = 0; i < count; i++) {
				bodies.get(i).integrate(terrains.get(i));
				if (s % 20 == 19) {
					SoftBody.relax(terrains.get(i));
				}
			}
			if (recorder != null && (s + 1) * frames >= next * steps) {
				recorder.frame(next - 1);
				next++;
			}
		}
	}

	private void gather() {
		for (int i = 0; i < count; i++) {
			bodies.get(i).updateBounds();
			fastest[i] = 0;
			for (int n : bodies.get(i).active) {
				fastest[i] = Math.max(fastest[i], Grid.speed(bodies.get(i), n));
			}
		}
		for (int a = 0; a < count; a++) {
			SoftBody p = bodies.get(a);
			for (int b = 0; b < count; b++) {
				double m = DEEP + 0.1 + GATHER_EVERY * SoftBody.DT * (fastest[a] + fastest[b]);
				Candidates ns = nodes[a * count + b];
				Candidates ws = wheels[a * count + b];
				ns.clear();
				ws.clear();
				SoftBody q = bodies.get(b);
				double x0 = Math.max(p.minX, q.minX) - m;
				double y0 = Math.max(p.minY, q.minY) - m;
				double z0 = Math.max(p.minZ, q.minZ) - m;
				double x1 = Math.min(p.maxX, q.maxX) + m;
				double y1 = Math.min(p.maxY, q.maxY) + m;
				double z1 = Math.min(p.maxZ, q.maxZ) + m;
				if (a == b || x0 > x1 || y0 > y1 || z0 > z1) {
					continue;
				}
				near.clear();
				nearTris(q, x0 - m, y0 - m, z0 - m, x1 + m, y1 + m, z1 + m, near);
				if (near.size == 0) {
					continue;
				}
				grid.build(q, near, x0, y0, z0, x1, y1, z1);
				for (int i : p.active) {
					if (p.px[i] > x0 && p.px[i] < x1 && p.py[i] > y0 && p.py[i] < y1 && p.pz[i] > z0 && p.pz[i] < z1) {
						ns.open(i);
						grid.at(p.px[i], p.py[i], p.pz[i], GATHER_EVERY * SoftBody.DT * Grid.speed(p, i), near, ns.tris);
						ns.close();
					}
				}
				for (int w = 0; w < p.wheels.length; w++) {
					Wheel k = p.wheels[w];
					int h = k.mount.hub;
					double r = k.mount.radius + 0.3;
					if (k.present && p.px[h] > q.minX - r && p.px[h] < q.maxX + r && p.py[h] > q.minY - r && p.py[h] < q.maxY + r && p.pz[h] > q.minZ - r && p.pz[h] < q.maxZ + r) {
						ws.open(w);
						r += m;
						nearTris(q, p.px[h] - r, p.py[h] - r, p.pz[h] - r, p.px[h] + r, p.py[h] + r, p.pz[h] + r, ws.tris);
						ws.close();
					}
				}
			}
			// Block corners and posts poking between nodes.
			Terrain t = terrains.get(a);
			posts[a].clear();
			t.gatherPosts(p.minX - 0.4, p.minY - 0.2, p.minZ - 0.4, p.maxX + 0.4, p.maxY + 0.2, p.maxZ + 0.4);
			if (t.postCount > 0) {
				double m = DEEP + 0.1 + GATHER_EVERY * SoftBody.DT * fastest[a];
				double[] s = t.posts;
				double x0 = 1e30;
				double y0 = 1e30;
				double z0 = 1e30;
				double x1 = -1e30;
				double y1 = -1e30;
				double z1 = -1e30;
				for (int i = 0; i < t.postCount; i++) {
					x0 = Math.min(x0, s[i * 4]);
					y0 = Math.min(y0, s[i * 4 + 1]);
					z0 = Math.min(z0, s[i * 4 + 2]);
					x1 = Math.max(x1, s[i * 4]);
					y1 = Math.max(y1, s[i * 4 + 1]);
					z1 = Math.max(z1, s[i * 4 + 2]);
				}
				near.clear();
				nearTris(p, x0 - m, y0 - m, z0 - m, x1 + m, y1 + m, z1 + m, near);
				if (near.size > 0) {
					grid.build(p, near, x0, y0, z0, x1, y1, z1);
					for (int i = 0; i < t.postCount; i++) {
						posts[a].open(i);
						grid.at(s[i * 4], s[i * 4 + 1], s[i * 4 + 2], 0, near, posts[a].tris);
						posts[a].close();
					}
				}
			}
		}
	}

	private static void nearTris(SoftBody q, double x0, double y0, double z0, double x1, double y1, double z1, IntList out) {
		int[] tri = q.lattice.tri;
		for (int t = 0; t < q.lattice.tris; t++) {
			if (!q.triOn[t]) {
				continue;
			}
			int i = tri[t * 3];
			int j = tri[t * 3 + 1];
			int k = tri[t * 3 + 2];
			if (Math.max(q.px[i], Math.max(q.px[j], q.px[k])) < x0 || Math.min(q.px[i], Math.min(q.px[j], q.px[k])) > x1
					|| Math.max(q.py[i], Math.max(q.py[j], q.py[k])) < y0 || Math.min(q.py[i], Math.min(q.py[j], q.py[k])) > y1
					|| Math.max(q.pz[i], Math.max(q.pz[j], q.pz[k])) < z0 || Math.min(q.pz[i], Math.min(q.pz[j], q.pz[k])) > z1) {
				continue;
			}
			out.add(t);
		}
	}

	private boolean deepest(SoftBody b, Candidates of, int point, double x, double y, double z) {
		int[] tri = b.lattice.tri;
		double best = DEEP;
		boolean found = false;
		int[] ts = of.tris.a;
		for (int q = of.from.a[point], e = of.end(point); q < e; q++) {
			int t = ts[q];
			int i = tri[t * 3];
			int j = tri[t * 3 + 1];
			int k = tri[t * 3 + 2];
			double apx = x - b.px[i];
			double apy = y - b.py[i];
			double apz = z - b.pz[i];
			double abx = b.px[j] - b.px[i];
			double aby = b.py[j] - b.py[i];
			double abz = b.pz[j] - b.pz[i];
			double acx = b.px[k] - b.px[i];
			double acy = b.py[k] - b.py[i];
			double acz = b.pz[k] - b.pz[i];
			double nx = aby * acz - abz * acy;
			double ny = abz * acx - abx * acz;
			double nz = abx * acy - aby * acx;
			double nn = nx * nx + ny * ny + nz * nz;
			if (nn < 1e-14) {
				continue;
			}
			double raw = apx * nx + apy * ny + apz * nz;
			double lim = SKIN;
			if (raw > 0 && raw * raw > lim * lim * nn || raw < 0 && raw * raw > best * best * nn) {
				continue;
			}
			// Barycentric coordinates of the projection.
			double ux = apy * acz - apz * acy;
			double uy = apz * acx - apx * acz;
			double uz = apx * acy - apy * acx;
			double wb = (ux * nx + uy * ny + uz * nz) / nn;
			if (wb < -0.03 || wb > 1.03) {
				continue;
			}
			ux = aby * apz - abz * apy;
			uy = abz * apx - abx * apz;
			uz = abx * apy - aby * apx;
			double wc = (ux * nx + uy * ny + uz * nz) / nn;
			if (wc < -0.03 || wb + wc > 1.03) {
				continue;
			}
			double inv = 1 / Math.sqrt(nn);
			double dist = raw * inv;
			double depth = Math.abs(dist);
			if (depth < best) {
				best = depth;
				found = true;
				c.tri = t;
				c.dist = dist;
				c.wa = 1 - wb - wc;
				c.wb = wb;
				c.wc = wc;
				c.nx = nx * inv;
				c.ny = ny * inv;
				c.nz = nz * inv;
			}
		}
		return found;
	}

	private void bodyContacts(SoftBody a, SoftBody b, Candidates ns) {
		for (int q = 0; q < ns.points.size; q++) {
			int p = ns.points.a[q];
			if (a.nodeOn[p] && deepest(b, ns, q, a.px[p], a.py[p], a.pz[p])) {
				resolve(a, p, b, a.px[p], a.py[p], a.pz[p], null, -1);
			}
		}
	}

	private void postContacts(SoftBody b, Terrain t, Candidates ps) {
		for (int q = 0; q < ps.points.size; q++) {
			int o = ps.points.a[q] * 4;
			int cell = (int) t.posts[o + 3];
			if (t.type[cell] != Terrain.EMPTY && deepest(b, ps, q, t.posts[o], t.posts[o + 1], t.posts[o + 2])) {
				resolve(null, -1, b, t.posts[o], t.posts[o + 1], t.posts[o + 2], t, cell);
			}
		}
	}

	/** Inelastic impulse between a point (a node, or an immovable block corner) and a triangle. */
	private void resolve(SoftBody a, int p, SoftBody b, double x, double y, double z, Terrain t, int cell) {
		int[] tri = b.lattice.tri;
		int i = tri[c.tri * 3];
		int j = tri[c.tri * 3 + 1];
		int k = tri[c.tri * 3 + 2];
		double rvx = -(b.vx[i] * c.wa + b.vx[j] * c.wb + b.vx[k] * c.wc);
		double rvy = -(b.vy[i] * c.wa + b.vy[j] * c.wb + b.vy[k] * c.wc);
		double rvz = -(b.vz[i] * c.wa + b.vz[j] * c.wb + b.vz[k] * c.wc);
		double im = c.wa * c.wa * b.invMass[i] + c.wb * c.wb * b.invMass[j] + c.wc * c.wc * b.invMass[k];
		if (a != null) {
			rvx += a.vx[p];
			rvy += a.vy[p];
			rvz += a.vz[p];
			im += a.invMass[p];
		}
		double vn = rvx * c.nx + rvy * c.ny + rvz * c.nz;
		double depth = SKIN - c.dist;
		// Just enough to ease overlapping metal apart. Any more and tangled wrecks would never lie still.
		double want = Math.min(PUSH_MAX, Math.max(0, depth - 0.01) * PUSH);
		if (vn >= want) {
			return;
		}
		double jn = (want - vn) / im;
		double tx = rvx - vn * c.nx;
		double ty = rvy - vn * c.ny;
		double tz = rvz - vn * c.nz;
		double vt = Math.sqrt(tx * tx + ty * ty + tz * tz);
		double jt = vt > 1e-9 ? Math.min(0.45 * jn, vt / im) / vt : 0;
		double jx = c.nx * jn - tx * jt;
		double jy = c.ny * jn - ty * jt;
		double jz = c.nz * jn - tz * jt;
		if (a != null) {
			a.vx[p] += jx * a.invMass[p];
			a.vy[p] += jy * a.invMass[p];
			a.vz[p] += jz * a.invMass[p];
		}
		b.vx[i] -= jx * c.wa * b.invMass[i];
		b.vy[i] -= jy * c.wa * b.invMass[i];
		b.vz[i] -= jz * c.wa * b.invMass[i];
		b.vx[j] -= jx * c.wb * b.invMass[j];
		b.vy[j] -= jy * c.wb * b.invMass[j];
		b.vz[j] -= jz * c.wb * b.invMass[j];
		b.vx[k] -= jx * c.wc * b.invMass[k];
		b.vy[k] -= jy * c.wc * b.invMass[k];
		b.vz[k] -= jz * c.wc * b.invMass[k];
		double e = 0.5 * jn * Math.max(0, -vn);
		b.hit(e, x, y, z, a != null);
		if (a != null) {
			a.hit(e, x, y, z, true);
		}
		if (vt > 1.5) {
			double work = jt * vt * vt;
			b.scrape += work;
			b.scrapeX = x;
			b.scrapeY = y;
			b.scrapeZ = z;
		}
		if (t != null && t.strength[cell] < 1e8f) {
			t.impulse[cell] += (float) jn;
			if (t.impulse[cell] * 100 > t.strength[cell]) {
				t.breakCell(cell);
			}
		}
	}
}
