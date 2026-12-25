package dev.crumplezone.physics;

import java.util.List;

/** Steps a group of vehicles that may touch each other in lockstep. */
public final class Solver {
	private static final int CONTACT_EVERY = 2;
	private static final double SKIN = 0.015;
	private static final double DEEP = 0.28;

	private final List<SoftBody> bodies;
	private final List<Terrain> terrains;
	private final int count;
	/** Candidate lists per ordered pair: nodes of a that are near b, triangles of b that are near a. */
	private final IntList[] nodes;
	private final IntList[] tris;
	private final IntList[] postTris;
	private final IntList[] posts;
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

	/** Called between sub-frames so the owner can record motion for clients. */
	public interface Recorder {
		void frame(int index);
	}

	public Solver(List<SoftBody> bodies, List<Terrain> terrains) {
		this.bodies = bodies;
		this.terrains = terrains;
		this.count = bodies.size();
		nodes = lists(count * count);
		tris = lists(count * count);
		postTris = lists(count);
		posts = lists(count);
	}

	private static IntList[] lists(int n) {
		IntList[] l = new IntList[n];
		for (int i = 0; i < n; i++) {
			l[i] = new IntList();
		}
		return l;
	}

	public void run(int steps, int frames, Recorder recorder) {
		for (int i = 0; i < count; i++) {
			bodies.get(i).beginTick(terrains.get(i));
		}
		int next = 1;
		for (int s = 0; s < steps; s++) {
			if (s % 10 == 0) {
				gather();
			}
			for (int i = 0; i < count; i++) {
				bodies.get(i).forces(terrains.get(i));
			}
			for (int a = 0; a < count; a++) {
				for (int b = 0; b < count; b++) {
					if (a != b && tris[a * count + b].size > 0) {
						wheels(bodies.get(a), bodies.get(b), tris[a * count + b]);
					}
				}
			}
			if (s % CONTACT_EVERY == 0) {
				for (int a = 0; a < count; a++) {
					for (int b = 0; b < count; b++) {
						IntList ns = nodes[a * count + b];
						if (a != b && ns.size > 0) {
							bodyContacts(bodies.get(a), bodies.get(b), ns, tris[a * count + b]);
						}
					}
					if (posts[a].size > 0) {
						postContacts(bodies.get(a), terrains.get(a), posts[a], postTris[a]);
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
		}
		double m = 0.45;
		for (int a = 0; a < count; a++) {
			SoftBody p = bodies.get(a);
			for (int b = 0; b < count; b++) {
				IntList ns = nodes[a * count + b];
				IntList ts = tris[a * count + b];
				ns.clear();
				ts.clear();
				SoftBody q = bodies.get(b);
				if (a == b || p.minX > q.maxX + m || q.minX > p.maxX + m || p.minY > q.maxY + m || q.minY > p.maxY + m
						|| p.minZ > q.maxZ + m || q.minZ > p.maxZ + m) {
					continue;
				}
				for (int i : p.active) {
					if (p.px[i] > q.minX - m && p.px[i] < q.maxX + m && p.py[i] > q.minY - m && p.py[i] < q.maxY + m
							&& p.pz[i] > q.minZ - m && p.pz[i] < q.maxZ + m) {
						ns.add(i);
					}
				}
				nearTris(q, p.minX - m, p.minY - m, p.minZ - m, p.maxX + m, p.maxY + m, p.maxZ + m, ts);
			}
			// Block corners and posts poking between nodes.
			Terrain t = terrains.get(a);
			posts[a].clear();
			postTris[a].clear();
			t.gatherPosts(p.minX - 0.4, p.minY - 0.2, p.minZ - 0.4, p.maxX + 0.4, p.maxY + 0.2, p.maxZ + 0.4);
			for (int i = 0; i < t.postCount; i++) {
				posts[a].add(i);
			}
			if (t.postCount > 0) {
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
				nearTris(p, x0 - 0.3, y0 - 0.3, z0 - 0.3, x1 + 0.3, y1 + 0.3, z1 + 0.3, postTris[a]);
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

	private void wheels(SoftBody a, SoftBody b, IntList ts) {
		for (Wheel w : a.wheels) {
			if (!w.present) {
				continue;
			}
			int h = w.mount.hub;
			double r = w.mount.radius + 0.3;
			if (a.px[h] < b.minX - r || a.px[h] > b.maxX + r || a.py[h] < b.minY - r || a.py[h] > b.maxY + r
					|| a.pz[h] < b.minZ - r || a.pz[h] > b.maxZ + r) {
				continue;
			}
			for (int i = 0; i < ts.size; i++) {
				w.pressOn(a, b, ts.a[i], SoftBody.DT);
			}
		}
	}

	private boolean deepest(SoftBody b, IntList ts, double x, double y, double z) {
		int[] tri = b.lattice.tri;
		double best = DEEP;
		boolean found = false;
		for (int q = 0; q < ts.size; q++) {
			int t = ts.a[q];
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

	private void bodyContacts(SoftBody a, SoftBody b, IntList ns, IntList ts) {
		if (ts.size == 0) {
			return;
		}
		for (int q = 0; q < ns.size; q++) {
			int p = ns.a[q];
			if (!a.nodeOn[p] || !deepest(b, ts, a.px[p], a.py[p], a.pz[p])) {
				continue;
			}
			resolve(a, p, b, a.px[p], a.py[p], a.pz[p], null, -1);
		}
	}

	private void postContacts(SoftBody b, Terrain t, IntList ps, IntList ts) {
		if (ts.size == 0) {
			return;
		}
		for (int q = 0; q < ps.size; q++) {
			int o = ps.a[q] * 4;
			int cell = (int) t.posts[o + 3];
			if (t.type[cell] == Terrain.EMPTY || !deepest(b, ts, t.posts[o], t.posts[o + 1], t.posts[o + 2])) {
				continue;
			}
			resolve(null, -1, b, t.posts[o], t.posts[o + 1], t.posts[o + 2], t, cell);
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
		double want = Math.min(2.5, Math.max(0, depth - 0.01) * 12);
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
