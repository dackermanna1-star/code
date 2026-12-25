package dev.crumplezone.car;

/** Smooth curve through (t, value) pairs with monotone tangents, so profiles never overshoot their control points. */
public final class Curve {
	private final double[] t;
	private final double[] v;
	private final double[] m;

	private Curve(double[] t, double[] v) {
		this.t = t;
		this.v = v;
		int n = t.length;
		this.m = new double[n];

		for (int i = 0; i < n; i++) {
			if (i == 0) {
				this.m[i] = this.slope(0);
			} else if (i == n - 1) {
				this.m[i] = this.slope(n - 2);
			} else {
				double a = this.slope(i - 1);
				double b = this.slope(i);
				this.m[i] = a * b <= 0 ? 0 : 2 * a * b / (a + b);
			}
		}
	}

	/** Builds a curve from alternating t, value arguments with t ascending. */
	public static Curve of(double... tv) {
		double[] t = new double[tv.length / 2];
		double[] v = new double[t.length];

		for (int i = 0; i < t.length; i++) {
			t[i] = tv[i * 2];
			v[i] = tv[i * 2 + 1];

			if (i > 0 && t[i] <= t[i - 1]) {
				throw new IllegalArgumentException("Curve parameters must ascend");
			}
		}

		return new Curve(t, v);
	}

	private double slope(int i) {
		return (this.v[i + 1] - this.v[i]) / (this.t[i + 1] - this.t[i]);
	}

	public double at(double x) {
		int n = this.t.length;

		if (x <= this.t[0]) {
			return this.v[0];
		}

		if (x >= this.t[n - 1]) {
			return this.v[n - 1];
		}

		int i = 0;

		while (x > this.t[i + 1]) {
			i++;
		}

		double h = this.t[i + 1] - this.t[i];
		double s = (x - this.t[i]) / h;
		double s2 = s * s;
		double s3 = s2 * s;
		return (2 * s3 - 3 * s2 + 1) * this.v[i] + (s3 - 2 * s2 + s) * h * this.m[i]
				+ (3 * s2 - 2 * s3) * this.v[i + 1] + (s3 - s2) * h * this.m[i + 1];
	}
}
