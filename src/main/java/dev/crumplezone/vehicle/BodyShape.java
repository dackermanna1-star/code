package dev.crumplezone.vehicle;

/** Evaluates the smooth outer surface of a vehicle. All results describe the left half (x >= 0). */
public final class BodyShape {
	private static final int SAMPLES = 1200;

	public final VehicleSpec spec;
	private final double[] ox = new double[SAMPLES + 1];
	private final double[] oz = new double[SAMPLES + 1];
	private final double[] onx = new double[SAMPLES + 1];
	private final double[] onz = new double[SAMPLES + 1];
	private final double[] os = new double[SAMPLES + 1];
	public final double length;

	public BodyShape(VehicleSpec spec) {
		this.spec = spec;
		int cap = SAMPLES * 3 / 10;
		int side = SAMPLES - 2 * cap;
		double wf = spec.halfWidth * (1 - spec.frontTaper);
		double wr = spec.halfWidth * (1 - spec.rearTaper);
		double zf = spec.zFront - spec.frontCap;
		double zr = spec.zRear + spec.rearCap;
		int n = 0;
		for (int i = 0; i < cap; i++) {
			double a = Math.PI / 2 * i / cap;
			ox[n] = wf * Math.pow(Math.sin(a), 2 / spec.frontRound);
			oz[n++] = zf + spec.frontCap * Math.pow(Math.cos(a), 2 / spec.frontRound);
		}
		for (int i = 0; i <= side; i++) {
			double t = (double) i / side;
			double w = t < 0.5 ? mix(wf, spec.halfWidth, smooth(t / 0.45)) : mix(wr, spec.halfWidth, smooth((1 - t) / 0.45));
			ox[n] = w;
			oz[n++] = mix(zf, zr, t);
		}
		for (int i = cap - 1; i >= 0; i--) {
			double a = Math.PI / 2 * i / cap;
			ox[n] = wr * Math.pow(Math.sin(a), 2 / spec.rearRound);
			oz[n++] = zr - spec.rearCap * Math.pow(Math.cos(a), 2 / spec.rearRound);
		}
		for (int i = 1; i <= SAMPLES; i++) {
			os[i] = os[i - 1] + Math.hypot(ox[i] - ox[i - 1], oz[i] - oz[i - 1]);
		}
		for (int i = 0; i <= SAMPLES; i++) {
			int a = Math.max(0, i - 3);
			int b = Math.min(SAMPLES, i + 3);
			double tx = ox[b] - ox[a];
			double tz = oz[b] - oz[a];
			double l = Math.hypot(tx, tz);
			onx[i] = -tz / l;
			onz[i] = tx / l;
		}
		onx[0] = 0;
		onz[0] = 1;
		onx[SAMPLES] = 0;
		onz[SAMPLES] = -1;
		length = os[SAMPLES];
	}

	public static double mix(double a, double b, double t) {
		return a + (b - a) * t;
	}

	public static double smooth(double t) {
		t = Math.max(0, Math.min(1, t));
		return t * t * (3 - 2 * t);
	}

	/** Point on the band that wraps the lower body: {@code s} is arc length from the nose, {@code v} is height 0..1. */
	public void band(double s, double v, double[] out) {
		int i = 1;
		int lo = 0;
		int hi = SAMPLES;
		while (hi - lo > 1) {
			int mid = (lo + hi) >>> 1;
			if (os[mid] <= s) {
				lo = mid;
			} else {
				hi = mid;
			}
		}
		i = lo;
		double t = Math.max(0, Math.min(1, (s - os[i]) / Math.max(1e-9, os[i + 1] - os[i])));
		double x = mix(ox[i], ox[i + 1], t);
		double z = mix(oz[i], oz[i + 1], t);
		double nx = mix(onx[i], onx[i + 1], t);
		double nz = mix(onz[i], onz[i + 1], t);
		double l = Math.hypot(nx, nz);
		nx /= l;
		nz /= l;
		double front = Math.pow(Math.max(0, nz), 1.3);
		double rear = Math.pow(Math.max(0, -nz), 1.3);
		double side = Math.max(0, 1 - front - rear);
		double inset = (front * spec.noseProfile.at(v) + rear * spec.tailProfile.at(v) + side * spec.sideProfile.at(v)) / (front + rear + side);
		out[0] = Math.max(0, x - nx * inset);
		out[1] = mix(spec.bottom.at(z), spec.belt.at(z), v);
		out[2] = z - nz * inset;
	}

	/** Arc length at which the flank passes a given z. */
	public double sAtZ(double z) {
		int lo = 0;
		int hi = SAMPLES;
		while (hi - lo > 1) {
			int mid = (lo + hi) >>> 1;
			if (oz[mid] >= z) {
				lo = mid;
			} else {
				hi = mid;
			}
		}
		double t = (oz[lo] - z) / Math.max(1e-9, oz[lo] - oz[hi]);
		return mix(os[lo], os[hi], Math.max(0, Math.min(1, t)));
	}

	/** Arc length at which the nose (or tail) passes a given x. */
	public double sAtX(double x, boolean front) {
		int cap = SAMPLES * 3 / 10;
		if (front) {
			for (int i = 1; i <= cap; i++) {
				if (ox[i] >= x) {
					return mix(os[i - 1], os[i], (x - ox[i - 1]) / Math.max(1e-9, ox[i] - ox[i - 1]));
				}
			}
			return os[cap];
		}
		for (int i = SAMPLES - 1; i >= SAMPLES - cap; i--) {
			if (ox[i] >= x) {
				return mix(os[i + 1], os[i], (x - ox[i + 1]) / Math.max(1e-9, ox[i] - ox[i + 1]));
			}
		}
		return os[SAMPLES - cap];
	}

	/** Height fraction on the band for a world height at z. */
	public double vAt(double z, double y) {
		double b = spec.bottom.at(z);
		return Math.max(0, Math.min(1, (y - b) / (spec.belt.at(z) - b)));
	}

	public double sideX(double z, double y) {
		double[] p = new double[3];
		band(sAtZ(z), vAt(z, y), p);
		return p[0];
	}

	public double edgeX(double z) {
		double[] p = new double[3];
		band(sAtZ(z), 1, p);
		return p[0];
	}

	/** Height of the bonnet / boot surface. {@code b} is the lateral fraction, 0 at the centre and 1 at the shoulder. */
	public double topY(double b, double z) {
		double edge = spec.belt.at(z);
		return mix(edge, spec.top.at(z), 1 - Math.pow(Math.min(1, Math.abs(b)), 2.4));
	}

	/** Centre-line roof height. */
	public double roofY(double z) {
		double t = (spec.headerZ - z) / (spec.headerZ - spec.rearHeaderZ);
		t = Math.max(0, Math.min(1, t));
		double a = spec.roofFront;
		double b = spec.roofMid;
		double c = spec.roofRear;
		return (1 - t) * (1 - 2 * t) * a + 4 * t * (1 - t) * b + t * (2 * t - 1) * c;
	}

	public double roofEdgeDrop() {
		return 0.055;
	}
}
