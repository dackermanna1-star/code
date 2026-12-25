package dev.crumplezone.physics;

import java.util.Arrays;

/** Contact between two soft-bodied cars: the points of each against the panels of the other. */
public final class Collider {
	private static final double SKIN = 0.012;
	private static final double DEPTH = 0.32;
	private static final double FRICTION = 0.45;

	public final CarSim a, b;
	private int[] pairs = new int[256];
	private int pairCount;
	private int splitAt;
	private double budget;

	public Collider(CarSim a, CarSim b) {
		this.a = a;
		this.b = b;
	}

	/** Resolves contacts for one step, rebuilding the candidate list only once things could have moved out of it. */
	public void step(double dt) {
		SoftBody p = this.a.body;
		SoftBody q = this.b.body;
		double rel = 6 + Math.abs(this.a.velX - this.b.velX) + Math.abs(this.a.velY - this.b.velY) + Math.abs(this.a.velZ - this.b.velZ);
		this.budget -= rel * dt;

		if (this.budget <= 0) {
			this.pairCount = 0;
			double margin = Math.max(0.12, rel * dt * 12);
			this.gather(p, q, margin);
			this.splitAt = this.pairCount;
			this.gather(q, p, margin);
			this.budget = margin;
		}

		for (int i = 0; i < this.pairCount; i += 2) {
			if (i < this.splitAt) {
				resolve(p, q, this.pairs[i], this.pairs[i + 1], dt);
			} else {
				resolve(q, p, this.pairs[i], this.pairs[i + 1], dt);
			}
		}
	}

	private void gather(SoftBody points, SoftBody skin, double margin) {
		double[] lo = {Double.MAX_VALUE, Double.MAX_VALUE, Double.MAX_VALUE};
		double[] hi = {-Double.MAX_VALUE, -Double.MAX_VALUE, -Double.MAX_VALUE};

		for (int i = 0; i < skin.n; i++) {
			lo[0] = Math.min(lo[0], skin.px[i]);
			lo[1] = Math.min(lo[1], skin.py[i]);
			lo[2] = Math.min(lo[2], skin.pz[i]);
			hi[0] = Math.max(hi[0], skin.px[i]);
			hi[1] = Math.max(hi[1], skin.py[i]);
			hi[2] = Math.max(hi[2], skin.pz[i]);
		}

		int[] t = skin.structure.triangles;
		double reach = margin + DEPTH;

		for (int i = 0; i < points.n; i++) {
			double x = points.px[i];
			double y = points.py[i];
			double z = points.pz[i];

			if (x < lo[0] - margin || y < lo[1] - margin || z < lo[2] - margin || x > hi[0] + margin || y > hi[1] + margin || z > hi[2] + margin) {
				continue;
			}

			for (int k = 0; k < t.length; k += 3) {
				int a = t[k];
				int b = t[k + 1];
				int c = t[k + 2];

				if (outside(skin.px[a], skin.px[b], skin.px[c], x, reach) || outside(skin.py[a], skin.py[b], skin.py[c], y, reach)
						|| outside(skin.pz[a], skin.pz[b], skin.pz[c], z, reach)) {
					continue;
				}

				if (this.pairCount + 2 > this.pairs.length) {
					this.pairs = Arrays.copyOf(this.pairs, this.pairs.length * 2);
				}

				this.pairs[this.pairCount++] = i;
				this.pairs[this.pairCount++] = k;
			}
		}
	}

	private static boolean outside(double a, double b, double c, double v, double reach) {
		return v < Math.min(a, Math.min(b, c)) - reach || v > Math.max(a, Math.max(b, c)) + reach;
	}

	private static void resolve(SoftBody p, SoftBody q, int i, int k, double dt) {
		int[] t = q.structure.triangles;
		int a = t[k];
		int b = t[k + 1];
		int c = t[k + 2];
		double ux = q.px[b] - q.px[a];
		double uy = q.py[b] - q.py[a];
		double uz = q.pz[b] - q.pz[a];
		double vx = q.px[c] - q.px[a];
		double vy = q.py[c] - q.py[a];
		double vz = q.pz[c] - q.pz[a];
		double nx = uy * vz - uz * vy;
		double ny = uz * vx - ux * vz;
		double nz = ux * vy - uy * vx;
		double area = nx * nx + ny * ny + nz * nz;

		if (area < 1e-8) {
			return;
		}

		double inv = 1 / Math.sqrt(area);
		nx *= inv;
		ny *= inv;
		nz *= inv;
		double wx = p.px[i] - q.px[a];
		double wy = p.py[i] - q.py[a];
		double wz = p.pz[i] - q.pz[a];
		double dist = wx * nx + wy * ny + wz * nz;

		if (dist > SKIN || dist < -DEPTH) {
			return;
		}

		double uu = ux * ux + uy * uy + uz * uz;
		double uv = ux * vx + uy * vy + uz * vz;
		double vv = vx * vx + vy * vy + vz * vz;
		double wu = wx * ux + wy * uy + wz * uz;
		double wv = wx * vx + wy * vy + wz * vz;
		double det = uu * vv - uv * uv;
		double bb = (vv * wu - uv * wv) / det;
		double bc = (uu * wv - uv * wu) / det;
		double ba = 1 - bb - bc;

		if (ba < -0.02 || bb < -0.02 || bc < -0.02) {
			return;
		}

		double rx = p.vx[i] - (q.vx[a] * ba + q.vx[b] * bb + q.vx[c] * bc);
		double ry = p.vy[i] - (q.vy[a] * ba + q.vy[b] * bb + q.vy[c] * bc);
		double rz = p.vz[i] - (q.vz[a] * ba + q.vz[b] * bb + q.vz[c] * bc);
		double vn = rx * nx + ry * ny + rz * nz;

		// Something deep and already leaving came in through another panel; do not yank it back.
		if (dist < -0.10 && vn > 0) {
			return;
		}

		double push = Math.min(2.2, (SKIN - dist) * 0.05 / dt);
		double dv = push - vn;

		if (dv <= 0) {
			return;
		}

		double invMass = p.inv[i] + ba * ba * q.inv[a] + bb * bb * q.inv[b] + bc * bc * q.inv[c];
		double jn = dv / invMass;
		double tx = rx - vn * nx;
		double ty = ry - vn * ny;
		double tz = rz - vn * nz;
		double slide = Math.sqrt(tx * tx + ty * ty + tz * tz);
		double jt = slide > 1e-9 ? Math.min(slide / invMass, FRICTION * jn) / slide : 0;
		double jx = jn * nx - jt * tx;
		double jy = jn * ny - jt * ty;
		double jz = jn * nz - jt * tz;
		p.push(i, 1, jx, jy, jz);
		q.push(a, ba, -jx, -jy, -jz);
		q.push(b, bb, -jx, -jy, -jz);
		q.push(c, bc, -jx, -jy, -jz);

		if (vn < -0.8) {
			double j = -vn / invMass;
			p.addImpact(j, p.px[i], p.py[i], p.pz[i], Surface.METAL);
			q.addImpact(j, p.px[i], p.py[i], p.pz[i], Surface.METAL);
		}

		if (slide > 2) {
			p.addScrape(slide * jn * 0.5, p.px[i], p.py[i], p.pz[i]);
		}
	}
}
