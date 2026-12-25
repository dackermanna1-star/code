package dev.crumplezone.client.mesh;

import dev.crumplezone.physics.Lattice;

/**
 * Binds mesh vertices to lattice nodes with moving-least-squares weights. The weights reproduce any rotation, shear or
 * stretch of the surrounding nodes exactly, so a panel follows its metal without needing bone rotations.
 */
public final class Skin {
	public static final int K = 8;

	public final int[] bone;
	public final float[] weight;
	/** Leftover offset in the frame of the first three bones, for flat groups of nodes. */
	public final float[] offset;
	public final boolean[] hasOffset;

	public Skin(MeshData m, Lattice l) {
		this(m.verts, m.x, m.y, m.z, m.part, l);
	}

	public Skin(int count, float[] x, float[] y, float[] z, int[] part, Lattice l) {
		bone = new int[count * K];
		weight = new float[count * K];
		offset = new float[count * 3];
		hasOffset = new boolean[count];
		double[] d = new double[l.nodes];
		int[] near = new int[K];
		double[] nd = new double[K];
		for (int i = 0; i < count; i++) {
			int got = 0;
			for (int n = 0; n < l.nodes; n++) {
				if (l.nodePart[n] != part[i]) {
					continue;
				}
				double dx = l.x[n] - x[i];
				double dy = l.y[n] - y[i];
				double dz = l.z[n] - z[i];
				d[n] = Math.sqrt(dx * dx + dy * dy + dz * dz);
				int at = got;
				while (at > 0 && nd[at - 1] > d[n]) {
					at--;
				}
				if (at >= K) {
					continue;
				}
				int last = Math.min(got, K - 1);
				for (int q = last; q > at; q--) {
					nd[q] = nd[q - 1];
					near[q] = near[q - 1];
				}
				nd[at] = d[n];
				near[at] = n;
				got = Math.min(K, got + 1);
			}
			solve(i, x[i], y[i], z[i], near, nd, got, l);
		}
	}

	private void solve(int i, double x, double y, double z, int[] near, double[] nd, int got, Lattice l) {
		double h = nd[got - 1] * 1.08 + 0.02;
		double[] th = new double[got];
		double sum = 0;
		double cx = 0;
		double cy = 0;
		double cz = 0;
		for (int k = 0; k < got; k++) {
			double t = 1 - nd[k] * nd[k] / (h * h);
			th[k] = t * t / (0.004 + nd[k] * nd[k]);
			sum += th[k];
			cx += th[k] * l.x[near[k]];
			cy += th[k] * l.y[near[k]];
			cz += th[k] * l.z[near[k]];
		}
		cx /= sum;
		cy /= sum;
		cz /= sum;
		double xx = 0;
		double yy = 0;
		double zz = 0;
		double xy = 0;
		double xz = 0;
		double yz = 0;
		for (int k = 0; k < got; k++) {
			double w = th[k] / sum;
			double a = l.x[near[k]] - cx;
			double b = l.y[near[k]] - cy;
			double c = l.z[near[k]] - cz;
			xx += w * a * a;
			yy += w * b * b;
			zz += w * c * c;
			xy += w * a * b;
			xz += w * a * c;
			yz += w * b * c;
		}
		double[] w = new double[got];
		double reg = 0.0004;
		for (int tries = 0; tries < 9; tries++) {
			double a = xx + reg;
			double b = yy + reg;
			double c = zz + reg;
			double c00 = b * c - yz * yz;
			double c01 = xz * yz - xy * c;
			double c02 = xy * yz - xz * b;
			double det = a * c00 + xy * c01 + xz * c02;
			double c11 = a * c - xz * xz;
			double c12 = xy * xz - a * yz;
			double c22 = a * b - xy * xy;
			double px = x - cx;
			double py = y - cy;
			double pz = z - cz;
			double gx = (c00 * px + c01 * py + c02 * pz) / det;
			double gy = (c01 * px + c11 * py + c12 * pz) / det;
			double gz = (c02 * px + c12 * py + c22 * pz) / det;
			double worst = 0;
			for (int k = 0; k < got; k++) {
				w[k] = th[k] / sum * (1 + gx * (l.x[near[k]] - cx) + gy * (l.y[near[k]] - cy) + gz * (l.z[near[k]] - cz));
				worst = Math.max(worst, Math.abs(w[k]));
			}
			if (worst < 1.15) {
				break;
			}
			reg *= 4;
		}
		double rx = x;
		double ry = y;
		double rz = z;
		for (int k = 0; k < K; k++) {
			bone[i * K + k] = near[Math.min(k, got - 1)];
			weight[i * K + k] = k < got ? (float) w[k] : 0;
			if (k < got) {
				rx -= w[k] * l.x[near[k]];
				ry -= w[k] * l.y[near[k]];
				rz -= w[k] * l.z[near[k]];
			}
		}
		if (rx * rx + ry * ry + rz * rz > 1e-6 && got >= 3) {
			// Make sure the first three bones span a decent triangle.
			int a = i * K;
			int bestK = -1;
			double bestArea = 0;
			for (int k = 2; k < got; k++) {
				double area = area(l, bone[a], bone[a + 1], bone[a + k]);
				if (area > bestArea * 1.4) {
					bestArea = area;
					bestK = k;
				}
			}
			if (bestK > 2) {
				int tb = bone[a + 2];
				float tw = weight[a + 2];
				bone[a + 2] = bone[a + bestK];
				weight[a + 2] = weight[a + bestK];
				bone[a + bestK] = tb;
				weight[a + bestK] = tw;
			}
			if (bestArea > 1e-5) {
				double[] f = new double[9];
				frame(l.x[bone[a]], l.y[bone[a]], l.z[bone[a]], l.x[bone[a + 1]], l.y[bone[a + 1]], l.z[bone[a + 1]], l.x[bone[a + 2]], l.y[bone[a + 2]], l.z[bone[a + 2]], f);
				offset[i * 3] = (float) (rx * f[0] + ry * f[1] + rz * f[2]);
				offset[i * 3 + 1] = (float) (rx * f[3] + ry * f[4] + rz * f[5]);
				offset[i * 3 + 2] = (float) (rx * f[6] + ry * f[7] + rz * f[8]);
				hasOffset[i] = true;
			}
		}
	}

	private static double area(Lattice l, int a, int b, int c) {
		double ux = l.x[b] - l.x[a];
		double uy = l.y[b] - l.y[a];
		double uz = l.z[b] - l.z[a];
		double vx = l.x[c] - l.x[a];
		double vy = l.y[c] - l.y[a];
		double vz = l.z[c] - l.z[a];
		double x = uy * vz - uz * vy;
		double y = uz * vx - ux * vz;
		double z = ux * vy - uy * vx;
		return Math.sqrt(x * x + y * y + z * z);
	}

	static void frame(double ax, double ay, double az, double bx, double by, double bz, double cx, double cy, double cz, double[] f) {
		double ux = bx - ax;
		double uy = by - ay;
		double uz = bz - az;
		double l = 1 / Math.max(1e-9, Math.sqrt(ux * ux + uy * uy + uz * uz));
		ux *= l;
		uy *= l;
		uz *= l;
		double vx = cx - ax;
		double vy = cy - ay;
		double vz = cz - az;
		double nx = uy * vz - uz * vy;
		double ny = uz * vx - ux * vz;
		double nz = ux * vy - uy * vx;
		l = 1 / Math.max(1e-9, Math.sqrt(nx * nx + ny * ny + nz * nz));
		nx *= l;
		ny *= l;
		nz *= l;
		f[0] = ux;
		f[1] = uy;
		f[2] = uz;
		f[3] = ny * uz - nz * uy;
		f[4] = nz * ux - nx * uz;
		f[5] = nx * uy - ny * ux;
		f[6] = nx;
		f[7] = ny;
		f[8] = nz;
	}
}
