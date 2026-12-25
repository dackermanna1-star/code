package dev.crumplezone.physics;

/**
 * Best-guess rigid frame of a deformed vehicle: 12 doubles, origin then the left, up and forward axes. The origin
 * matches the lattice origin (on the ground, midway between the axles) as long as the cabin floor is straight.
 */
public final class Pose {
	private Pose() {
	}

	public static void of(SoftBody b, double[] out) {
		if (b.isDebris()) {
			debris(b, out);
			return;
		}
		of(b.lattice, b.px, b.py, b.pz, out);
	}

	public static void of(Lattice l, double[] px, double[] py, double[] pz, double[] out) {
		double fx = mean(px, l.refFront) - mean(px, l.refRear);
		double fy = mean(py, l.refFront) - mean(py, l.refRear);
		double fz = mean(pz, l.refFront) - mean(pz, l.refRear);
		double lx = mean(px, l.refLeft) - mean(px, l.refRight);
		double ly = mean(py, l.refLeft) - mean(py, l.refRight);
		double lz = mean(pz, l.refLeft) - mean(pz, l.refRight);
		double inv = 1 / Math.max(1e-9, Math.sqrt(fx * fx + fy * fy + fz * fz));
		fx *= inv;
		fy *= inv;
		fz *= inv;
		double d = lx * fx + ly * fy + lz * fz;
		lx -= fx * d;
		ly -= fy * d;
		lz -= fz * d;
		inv = 1 / Math.max(1e-9, Math.sqrt(lx * lx + ly * ly + lz * lz));
		lx *= inv;
		ly *= inv;
		lz *= inv;
		double ux = fy * lz - fz * ly;
		double uy = fz * lx - fx * lz;
		double uz = fx * ly - fy * lx;
		double cx = (mean(px, l.refFront) + mean(px, l.refRear)) / 2;
		double cy = (mean(py, l.refFront) + mean(py, l.refRear)) / 2;
		double cz = (mean(pz, l.refFront) + mean(pz, l.refRear)) / 2;
		double rx = (mean(l.x, l.refFront) + mean(l.x, l.refRear)) / 2;
		double ry = (mean(l.y, l.refFront) + mean(l.y, l.refRear)) / 2;
		double rz = (mean(l.z, l.refFront) + mean(l.z, l.refRear)) / 2;
		out[0] = cx - lx * rx - ux * ry - fx * rz;
		out[1] = cy - ly * rx - uy * ry - fy * rz;
		out[2] = cz - lz * rx - uz * ry - fz * rz;
		out[3] = lx;
		out[4] = ly;
		out[5] = lz;
		out[6] = ux;
		out[7] = uy;
		out[8] = uz;
		out[9] = fx;
		out[10] = fy;
		out[11] = fz;
	}

	/** Loose parts use a plain translation frame; they are small, so nothing is gained from tracking rotation. */
	private static void debris(SoftBody b, double[] out) {
		out[0] = mean(b.px, b.active);
		out[1] = mean(b.py, b.active);
		out[2] = mean(b.pz, b.active);
		for (int i = 3; i < 12; i++) {
			out[i] = i % 4 == 3 ? 1 : 0;
		}
	}

	private static double mean(double[] a, int[] idx) {
		double s = 0;
		for (int i : idx) {
			s += a[i];
		}
		return s / idx.length;
	}
}
