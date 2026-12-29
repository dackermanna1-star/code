package dev.hearthwild.landscape;

/**
 * Continental shape, climate and landform detail before water, settlements and roads are applied.
 *
 * <p>The relief is split in two: {@link #base} is smooth and large-scale and is what the drainage network
 * is routed over; {@link #detail} adds ridges, gullies, strata and dunes on top of it.
 */
public final class Relief {
	public static final int SEA = 63;

	private final Noise warpX;
	private final Noise warpZ;
	private final Noise continent;
	private final Noise range;
	private final Noise rangeMask;
	private final Noise hillMask;
	private final Noise hills;
	private final Noise ridges;
	private final Noise rough;
	private final Noise temperature;
	private final Noise moisture;
	private final Noise variety;
	private final Noise plateau;
	private final Noise coastal;
	private final Noise strata;
	private final long seed;

	/** Slowly varying fields shared by base and detail. One instance per thread or call. */
	public static final class Fields {
		double wx, wz;
		public double continent;
		public double mountain;
		public double hill;
		public double temperature;
		public double moisture;
		public double variety;
		public double grove;
		public double canyon;
		public double dune;
		public double marsh;
		public double cliffCoast;
		public double base;
		/** Strength of rock ledges and overhangs, 0..1. */
		public double cliff;
	}

	public Relief(long seed) {
		this.seed = seed;
		int i = 0;
		this.warpX = new Noise(Hash.mix(seed + ++i));
		this.warpZ = new Noise(Hash.mix(seed + ++i));
		this.continent = new Noise(Hash.mix(seed + ++i));
		this.range = new Noise(Hash.mix(seed + ++i));
		this.rangeMask = new Noise(Hash.mix(seed + ++i));
		this.hillMask = new Noise(Hash.mix(seed + ++i));
		this.hills = new Noise(Hash.mix(seed + ++i));
		this.ridges = new Noise(Hash.mix(seed + ++i));
		this.rough = new Noise(Hash.mix(seed + ++i));
		this.temperature = new Noise(Hash.mix(seed + ++i));
		this.moisture = new Noise(Hash.mix(seed + ++i));
		this.variety = new Noise(Hash.mix(seed + ++i));
		this.plateau = new Noise(Hash.mix(seed + ++i));
		this.coastal = new Noise(Hash.mix(seed + ++i));
		this.strata = new Noise(Hash.mix(seed + ++i));
	}

	static double smooth(double a, double b, double v) {
		double t = (v - a) / (b - a);
		t = t < 0 ? 0 : t > 1 ? 1 : t;
		return t * t * (3 - 2 * t);
	}

	static double lerp(double t, double a, double b) {
		return a + (b - a) * t;
	}

	static double clamp(double v, double a, double b) {
		return v < a ? a : Math.min(v, b);
	}

	private static final double[] SHELF_C = {-0.75, -0.42, -0.22, -0.08, -0.015, 0.03, 0.10, 0.32, 0.80};
	private static final double[] SHELF_H = {18, 30, 44, 55, 61.0, 64.6, 68, 80, 100};

	private static double shelf(double c) {
		if (c <= SHELF_C[0]) {
			return SHELF_H[0];
		}
		for (int i = 1; i < SHELF_C.length; i++) {
			if (c < SHELF_C[i]) {
				double t = (c - SHELF_C[i - 1]) / (SHELF_C[i] - SHELF_C[i - 1]);
				return lerp(t, SHELF_H[i - 1], SHELF_H[i]);
			}
		}
		return SHELF_H[SHELF_H.length - 1];
	}

	/** Computes the climate and large-scale elevation at a position. */
	public double base(double x, double z, Fields f) {
		double wx = x + 170 * this.warpX.fbm(x / 1100, z / 1100, 2);
		double wz = z + 170 * this.warpZ.fbm(x / 1100, z / 1100, 2);
		f.wx = wx;
		f.wz = wz;
		double r2 = x * x + z * z;
		// Every world starts on temperate land; the influence fades out within about two kilometres.
		double home = Math.exp(-r2 / (1500.0 * 1500.0));

		double c = this.continent.fbm(wx / 2700, wz / 2700, 4) * 1.25 + 0.20 + 0.55 * home;
		f.continent = c;
		double land = smooth(0.0, 0.16, c);

		double t = clamp(this.temperature.fbm(wx / 3600 + 11, wz / 3600, 2) * 1.55, -1, 1);
		double m = clamp(this.moisture.fbm(wx / 2900, wz / 2900 + 7, 2) * 1.5, -1, 1);
		t = lerp(home * 0.85, t, 0.08);
		m = lerp(home * 0.85, m, 0.16);
		double jitter = this.variety.at(x / 210, z / 210);
		f.temperature = t + 0.05 * jitter;
		f.moisture = m + 0.06 * this.variety.at(x / 170 + 90, z / 170);
		f.grove = this.variety.fbm(wx / 640 - 57, wz / 640, 2) + 0.05 * jitter;
		f.variety = this.variety.fbm(wx / 760, wz / 760 + 31, 2) + 0.05 * jitter;

		double crest = 1.0 - Math.abs(this.range.fbm(wx / 2300, wz / 2300, 2));
		double region = smooth(-0.25, 0.35, this.rangeMask.at(wx / 4100, wz / 4100));
		double mountain = smooth(0.72, 0.97, crest) * region * smooth(0.06, 0.30, c);
		mountain *= 1.0 - 0.8 * home * smooth(700, 0, Math.sqrt(r2));
		f.mountain = mountain;

		double hill = smooth(-0.35, 0.55, this.hillMask.at(wx / 1350, wz / 1350)) * land;
		f.hill = hill;

		double hot = smooth(0.42, 0.62, t);
		double dry = smooth(-0.18, -0.38, m);
		double plate = this.plateau.fbm(wx / 900, wz / 900, 2);
		f.canyon = hot * dry * smooth(-0.02, 0.12, plate) * land * (1 - mountain);
		f.dune = hot * dry * smooth(0.02, -0.12, plate) * land * (1 - mountain);

		double h = shelf(c);
		h += hill * 24 * (0.45 + this.hills.fbm(wx / 460, wz / 460, 3)) * (1 - 0.7 * f.dune);
		h += mountain * (46 + 30 * this.range.at(wx / 640 + 5, wz / 640));
		h += f.canyon * 34;

		double lowland = smooth(80, 66, h) * smooth(60, 63.5, h);
		f.marsh = smooth(0.30, 0.52, m) * smooth(-0.62, -0.42, t) * lowland * (1 - smooth(0.35, 0.7, hill));
		if (f.marsh > 0) {
			h = lerp(f.marsh, h, 63.4);
		}

		double coastBand = smooth(-0.06, -0.01, c) * smooth(0.10, 0.03, c);
		f.cliffCoast = coastBand > 0 ? smooth(0.05, 0.45, this.coastal.at(wx / 620, wz / 620)) : 0;
		f.cliff = clamp(mountain * 0.5 + f.canyon * 0.7 + f.cliffCoast * coastBand
			+ hill * 0.5 * smooth(0.25, 0.6, this.strata.at(wx / 380, wz / 380)), 0, 1);
		f.base = h;
		return h;
	}

	private double massif(double x, double z) {
		// Ridge crests that share the warped frame of the range so spurs run off the main divide.
		double wx = x + 46 * this.rough.at(x / 330, z / 330);
		double wz = z + 46 * this.rough.at(x / 330 + 40, z / 330);
		double a = this.ridges.at(wx / 760, wz / 760);
		double b = this.ridges.at(wx / 340 + 71, wz / 340);
		double c = this.ridges.at(wx / 165, wz / 165 + 33);
		// Rounded crests: a hard |n| fold reads as a wall one block wide.
		double main = 1 - Math.sqrt(a * a + 0.030);
		double spur = 1 - Math.sqrt(b * b + 0.045);
		double rib = 1 - Math.sqrt(c * c + 0.06);
		return 0.54 * main * main + 0.32 * spur * spur * (0.3 + 0.7 * main) + 0.14 * rib * spur;
	}

	/** Full terrain elevation before rivers. {@code f} must hold the result of {@link #base} at the same position. */
	public double detail(double x, double z, Fields f) {
		double h = f.base;
		double land = smooth(-0.02, 0.10, f.continent);
		double quiet = 1 - f.marsh;

		// Rolling micro-relief everywhere on land.
		double calm = quiet * (1 - 0.6 * f.dune);
		h += land * calm * (1.1 + 5.5 * f.hill) * this.hills.fbm(x / 125, z / 125 + 40, 3);
		h += land * calm * 0.9 * this.rough.at(x / 31, z / 31);

		if (f.mountain > 0.01) {
			double m = f.mountain;
			double here = this.massif(x, z);
			double e = 9;
			double gx = (this.massif(x + e, z) - here) / e;
			double gz = (this.massif(x, z + e) - here) / e;
			double amp = 172 * m;
			double mass = (here - 0.2) * amp;
			h += mass;
			h += this.gullies(x, z, gx * amp, gz * amp) * 46 * smooth(0.05, 0.5, m) * (0.35 + 0.65 * here);
			h += m * 6 * this.rough.fbm(x / 44, z / 44, 3);
			// A few isolated horns stand clear of the main ridge.
			double horn = smooth(0.62, 0.84, here) * smooth(0.45, 0.9, m);
			h += horn * 22;
		}

		if (f.canyon > 0.01) {
			h = lerp(smooth(0, 0.35, f.canyon), h, this.canyon(x, z, f, h));
		}
		if (f.dune > 0.01) {
			h += f.dune * this.dunes(x, z);
		}
		if (f.marsh > 0.01) {
			double hummock = this.rough.fbm(x / 17, z / 17, 2) * 1.5 + this.hills.at(x / 70, z / 70) * 1.1;
			h = lerp(f.marsh * 0.9, h, 62.9 + hummock);
		}
		if (f.cliffCoast > 0.01) {
			h = this.seaCliff(x, z, f, h);
		}
		if (f.continent < -0.02) {
			h += 3.5 * this.hills.fbm(x / 90, z / 90, 3) * smooth(-0.02, -0.12, f.continent);
			h = Math.min(h, lerp(smooth(-0.02, -0.08, f.continent), h, 58));
		}
		if (f.cliff > 0.05) {
			h = this.ledges(x, z, f, h);
		}
		return Math.min(h, 306);
	}

	/**
	 * Erosion-style gullies: stripes aligned with the slope, branching over successive octaves.
	 * Purely local, so it needs no simulation and is seamless across chunks.
	 */
	private double gullies(double x, double z, double gx, double gz) {
		double p = 1.0 / 150;
		double amp = 0.5;
		double total = 0;
		double sx = 0;
		double sz = 0;
		for (int o = 0; o < 5; o++) {
			double dx = (gz + sz) * 1.35;
			double dz = -(gx + sx) * 1.35;
			double len = Math.hypot(dx, dz);
			if (len > 1.6) {
				dx *= 1.6 / len;
				dz *= 1.6 / len;
			}
			double px = x * p + o * 13.7;
			double pz = z * p - o * 5.1;
			int ix = (int) Math.floor(px);
			int iz = (int) Math.floor(pz);
			double fx = px - ix;
			double fz = pz - iz;
			double va = 0;
			double vs = 0;
			double wt = 0;
			for (int i = -1; i <= 2; i++) {
				for (int j = -1; j <= 2; j++) {
					long hash = Hash.of(this.seed + 977 + o, ix + i, iz + j);
					double ox = fx - i + ((hash & 1023) / 1023.0 - 0.5) * 0.8;
					double oz = fz - j + ((hash >>> 10 & 1023) / 1023.0 - 0.5) * 0.8;
					double d2 = ox * ox + oz * oz;
					if (d2 > 3.2) {
						continue;
					}
					double w = Math.exp(-2.2 * d2);
					double phase = (ox * dx + oz * dz) * 2 * Math.PI;
					va += Math.cos(phase) * w;
					vs += Math.sin(phase) * w;
					wt += w;
				}
			}
			va /= wt;
			vs /= wt;
			total += va * amp;
			sx += -vs * dx * amp * 1.5;
			sz += -vs * dz * amp * 1.5;
			p *= 2.0;
			amp *= 0.5;
		}
		return total;
	}

	private double canyon(double x, double z, Fields f, double h) {
		double n = this.plateau.fbm(f.wx / 210, f.wz / 210 + 50, 3) + 0.14 * this.rough.at(x / 36, z / 36);
		double base = f.base - 34 * f.canyon;
		// Stepped tableland: broad benches separated by near-vertical risers.
		double t = 4
			+ 13 * smooth(-0.34, -0.29, n)
			+ 15 * smooth(-0.08, -0.03, n)
			+ 17 * smooth(0.20, 0.25, n)
			+ 9 * smooth(0.46, 0.50, n);
		double slot = Math.abs(this.ridges.at(x / 150, z / 150 + 9));
		double cut = smooth(0.075, 0.03, slot);
		t = lerp(cut * 0.85, t, 3);
		double[] cell = new double[3];
		Noise.cellular(this.seed + 5519, x / 19, z / 19, 0.8, cell);
		// Hoodoos cluster at the foot of the risers.
		double rim = smooth(-0.44, -0.36, n) * smooth(-0.26, -0.33, n) + smooth(-0.17, -0.10, n) * smooth(-0.01, -0.07, n);
		if (rim > 0 && cell[2] > 0.45) {
			t += rim * smooth(0.27, 0.16, cell[0]) * (9 + 14 * cell[2]);
		}
		return base + t + 1.2 * this.rough.at(x / 24, z / 24);
	}

	private double dunes(double x, double z) {
		double a = 0.55 + 0.35 * this.plateau.at(x / 1400, z / 1400);
		double u = x * Math.cos(a) + z * Math.sin(a);
		double v = -x * Math.sin(a) + z * Math.cos(a);
		u += 26 * this.hills.at(x / 170, z / 170);
		double phase = u / 74 + 0.35 * this.rough.at(v / 120, u / 260);
		double s = phase - Math.floor(phase);
		// Long windward ramp, short slip face.
		double wave = s < 0.72 ? smooth(0, 0.72, s) : 1 - smooth(0.72, 1.0, s);
		double height = 6 + 7 * smooth(-0.5, 0.7, this.hills.at(v / 210, u / 320 + 3));
		return wave * height + 0.7 * this.rough.at(x / 19, z / 19);
	}

	private double seaCliff(double x, double z, Fields f, double h) {
		double lift = 15 + 11 * this.hills.at(x / 160, z / 160);
		double rag = 0.010 * this.rough.fbm(x / 26, z / 26, 2);
		double edge = smooth(-0.012, 0.004, f.continent + rag);
		h += f.cliffCoast * lift * edge;
		if (f.continent < 0.0 && f.continent > -0.075) {
			double[] cell = new double[3];
			Noise.cellular(this.seed + 7177, x / 44, z / 44, 0.9, cell);
			if (cell[2] > 0.62) {
				double stack = smooth(0.21, 0.13, cell[0] + 0.03 * this.rough.at(x / 9, z / 9));
				h = lerp(stack * f.cliffCoast, h, 66 + lift * (0.3 + cell[2] * 0.7));
			}
		}
		return h;
	}

	/** Pulls slopes towards resistant beds, producing ledges and short cliffs that follow the strata. */
	private double ledges(double x, double z, Fields f, double h) {
		if (h < 58) {
			return h;
		}
		double tilt = 9 * this.strata.at(x / 260, z / 260) + 0.02 * x;
		double step = 11;
		double s = (h + tilt) / step;
		double k = Math.floor(s);
		double fr = s - k;
		double shaped = fr < 0.62 ? fr * 0.35 / 0.62 : 0.35 + 0.65 * smooth(0.62, 0.92, fr);
		double hard = smooth(-0.15, 0.4, this.strata.at(x / 96, z / 96 + 77));
		return lerp(f.cliff * hard * 0.85, h, (k + shaped) * step - tilt);
	}

	public Geology geology(double x, double z, Fields f) {
		if (f.canyon > 0.25) {
			return Geology.RED_STRATA;
		}
		if (f.dune > 0.2 || f.temperature > 0.48 && f.moisture < -0.1) {
			return Geology.SANDSTONE;
		}
		double g = this.strata.fbm(f.wx / 1500 + 3, f.wz / 1500, 2) + 0.04 * this.rough.at(x / 40, z / 40);
		if (f.cliffCoast > 0.3) {
			return g > 0.1 ? Geology.LIMESTONE : Geology.BASALT;
		}
		if (g > 0.18) {
			return Geology.LIMESTONE;
		}
		if (g < -0.22) {
			return Geology.SLATE;
		}
		return Geology.GRANITE;
	}

	public double rough(double x, double z) {
		return this.rough.at(x, z);
	}

	public double overhang(double x, double y, double z) {
		return this.strata.at(x, y, z);
	}
}
