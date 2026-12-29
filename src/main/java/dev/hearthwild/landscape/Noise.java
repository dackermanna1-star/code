package dev.hearthwild.landscape;

/**
 * Seeded simplex noise plus the handful of fractal combinators the landscape is composed from.
 * Free of Minecraft types so that geography can be rendered and tested offline.
 */
public final class Noise {
	private static final double F2 = 0.5 * (Math.sqrt(3.0) - 1.0);
	private static final double G2 = (3.0 - Math.sqrt(3.0)) / 6.0;
	private static final double F3 = 1.0 / 3.0;
	private static final double G3 = 1.0 / 6.0;

	private static final double[] GX = new double[16];
	private static final double[] GZ = new double[16];
	private static final int[] G3X = {1, -1, 1, -1, 1, -1, 1, -1, 0, 0, 0, 0, 1, 0, -1, 0};
	private static final int[] G3Y = {1, 1, -1, -1, 0, 0, 0, 0, 1, -1, 1, -1, 1, -1, 1, -1};
	private static final int[] G3Z = {0, 0, 0, 0, 1, 1, -1, -1, 1, 1, -1, -1, 0, 1, 0, -1};

	static {
		for (int i = 0; i < 16; i++) {
			GX[i] = Math.cos(i * Math.PI / 8.0 + 0.2);
			GZ[i] = Math.sin(i * Math.PI / 8.0 + 0.2);
		}
	}

	private final byte[] perm = new byte[512];

	public Noise(long seed) {
		int[] p = new int[256];
		for (int i = 0; i < 256; i++) {
			p[i] = i;
		}
		long s = seed;
		for (int i = 255; i > 0; i--) {
			s = Hash.mix(s + 0x9E3779B97F4A7C15L);
			int j = (int) Long.remainderUnsigned(s, i + 1);
			int t = p[i];
			p[i] = p[j];
			p[j] = t;
		}
		for (int i = 0; i < 512; i++) {
			this.perm[i] = (byte) p[i & 255];
		}
	}

	private static int floor(double v) {
		int i = (int) v;
		return v < i ? i - 1 : i;
	}

	/** 2D simplex noise in roughly [-1, 1]. */
	public double at(double x, double z) {
		double s = (x + z) * F2;
		int i = floor(x + s);
		int j = floor(z + s);
		double t = (i + j) * G2;
		double x0 = x - (i - t);
		double z0 = z - (j - t);
		int i1 = x0 > z0 ? 1 : 0;
		int j1 = 1 - i1;
		double x1 = x0 - i1 + G2;
		double z1 = z0 - j1 + G2;
		double x2 = x0 - 1.0 + 2.0 * G2;
		double z2 = z0 - 1.0 + 2.0 * G2;
		int ii = i & 255;
		int jj = j & 255;
		double n = 0.0;
		double t0 = 0.5 - x0 * x0 - z0 * z0;
		if (t0 > 0) {
			int g = this.perm[ii + (this.perm[jj] & 255)] & 15;
			t0 *= t0;
			n += t0 * t0 * (GX[g] * x0 + GZ[g] * z0);
		}
		double t1 = 0.5 - x1 * x1 - z1 * z1;
		if (t1 > 0) {
			int g = this.perm[ii + i1 + (this.perm[jj + j1] & 255)] & 15;
			t1 *= t1;
			n += t1 * t1 * (GX[g] * x1 + GZ[g] * z1);
		}
		double t2 = 0.5 - x2 * x2 - z2 * z2;
		if (t2 > 0) {
			int g = this.perm[ii + 1 + (this.perm[jj + 1] & 255)] & 15;
			t2 *= t2;
			n += t2 * t2 * (GX[g] * x2 + GZ[g] * z2);
		}
		return 99.0 * n;
	}

	/** 3D simplex noise in roughly [-1, 1]. */
	public double at(double x, double y, double z) {
		double s = (x + y + z) * F3;
		int i = floor(x + s);
		int j = floor(y + s);
		int k = floor(z + s);
		double t = (i + j + k) * G3;
		double x0 = x - (i - t);
		double y0 = y - (j - t);
		double z0 = z - (k - t);
		int i1, j1, k1, i2, j2, k2;
		if (x0 >= y0) {
			if (y0 >= z0) {
				i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0;
			} else if (x0 >= z0) {
				i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1;
			} else {
				i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1;
			}
		} else if (y0 < z0) {
			i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1;
		} else if (x0 < z0) {
			i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1;
		} else {
			i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0;
		}
		int ii = i & 255;
		int jj = j & 255;
		int kk = k & 255;
		double n = this.corner(ii, jj, kk, x0, y0, z0);
		n += this.corner(ii + i1, jj + j1, kk + k1, x0 - i1 + G3, y0 - j1 + G3, z0 - k1 + G3);
		n += this.corner(ii + i2, jj + j2, kk + k2, x0 - i2 + 2 * G3, y0 - j2 + 2 * G3, z0 - k2 + 2 * G3);
		n += this.corner(ii + 1, jj + 1, kk + 1, x0 - 1 + 3 * G3, y0 - 1 + 3 * G3, z0 - 1 + 3 * G3);
		return 32.0 * n;
	}

	private double corner(int i, int j, int k, double x, double y, double z) {
		double t = 0.6 - x * x - y * y - z * z;
		if (t <= 0) {
			return 0;
		}
		int g = this.perm[(i & 255) + (this.perm[(j & 255) + (this.perm[k & 255] & 255)] & 255)] & 15;
		t *= t;
		return t * t * (G3X[g] * x + G3Y[g] * y + G3Z[g] * z);
	}

	/** Fractal sum, normalised to roughly [-1, 1]. */
	public double fbm(double x, double z, int octaves) {
		double sum = 0;
		double amp = 1;
		double norm = 0;
		for (int o = 0; o < octaves; o++) {
			sum += amp * this.at(x + o * 37.13, z - o * 91.7);
			norm += amp;
			amp *= 0.5;
			x *= 2.03;
			z *= 2.03;
		}
		return sum / norm;
	}

	/** Ridged multifractal in [0, 1]; sharp crests at 1. Higher octaves only roughen existing ridges. */
	public double ridged(double x, double z, int octaves) {
		double sum = 0;
		double amp = 1;
		double norm = 0;
		double prev = 1;
		for (int o = 0; o < octaves; o++) {
			double n = 1.0 - Math.abs(this.at(x - o * 53.3, z + o * 17.9));
			n *= n;
			sum += n * amp * prev;
			norm += amp;
			prev = n;
			amp *= 0.5;
			x *= 2.07;
			z *= 2.07;
		}
		return sum / norm;
	}

	/** Cellular noise: writes nearest and second-nearest feature distance (in cells) to {@code out}. */
	public static void cellular(long seed, double x, double z, double jitter, double[] out) {
		int ix = floor(x);
		int iz = floor(z);
		double f1 = 9;
		double f2 = 9;
		double id = 0;
		for (int a = -1; a <= 1; a++) {
			for (int b = -1; b <= 1; b++) {
				long h = Hash.of(seed, ix + a, iz + b);
				double px = ix + a + 0.5 + (Hash.unit(h) - 0.5) * jitter;
				double pz = iz + b + 0.5 + (Hash.unit(h >>> 21 ^ h << 9) - 0.5) * jitter;
				double d = Math.hypot(px - x, pz - z);
				if (d < f1) {
					f2 = f1;
					f1 = d;
					id = Hash.unit(Hash.mix(h));
				} else if (d < f2) {
					f2 = d;
				}
			}
		}
		out[0] = f1;
		out[1] = f2;
		out[2] = id;
	}
}
