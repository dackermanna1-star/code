package dev.crumplezone.vehicle;

/** Monotone cubic interpolation through control points (no overshoot, clamped at both ends). */
public final class Curve {
	private final double[] x;
	private final double[] y;
	private final double[] m;

	private Curve(double[] x, double[] y) {
		int n = x.length;
		this.x = x;
		this.y = y;
		this.m = new double[n];
		if (n < 2) {
			return;
		}
		double[] d = new double[n - 1];
		for (int i = 0; i < n - 1; i++) {
			d[i] = (y[i + 1] - y[i]) / (x[i + 1] - x[i]);
		}
		m[0] = d[0];
		m[n - 1] = d[n - 2];
		for (int i = 1; i < n - 1; i++) {
			m[i] = d[i - 1] * d[i] <= 0 ? 0 : 0.5 * (d[i - 1] + d[i]);
		}
		for (int i = 0; i < n - 1; i++) {
			if (d[i] == 0) {
				m[i] = 0;
				m[i + 1] = 0;
				continue;
			}
			double a = m[i] / d[i];
			double b = m[i + 1] / d[i];
			double s = a * a + b * b;
			if (s > 9) {
				double t = 3 / Math.sqrt(s);
				m[i] = t * a * d[i];
				m[i + 1] = t * b * d[i];
			}
		}
	}

	/** Control points as {@code x0, y0, x1, y1, ...} in any x order. */
	public static Curve of(double... xy) {
		int n = xy.length / 2;
		Integer[] order = new Integer[n];
		for (int i = 0; i < n; i++) {
			order[i] = i;
		}
		java.util.Arrays.sort(order, java.util.Comparator.comparingDouble(i -> xy[i * 2]));
		double[] x = new double[n];
		double[] y = new double[n];
		for (int i = 0; i < n; i++) {
			x[i] = xy[order[i] * 2];
			y[i] = xy[order[i] * 2 + 1];
		}
		return new Curve(x, y);
	}

	public static Curve constant(double v) {
		return new Curve(new double[] {0}, new double[] {v});
	}

	public double at(double t) {
		int n = x.length;
		if (n == 1 || t <= x[0]) {
			return y[0];
		}
		if (t >= x[n - 1]) {
			return y[n - 1];
		}
		int i = 0;
		while (t > x[i + 1]) {
			i++;
		}
		double h = x[i + 1] - x[i];
		double s = (t - x[i]) / h;
		double s2 = s * s;
		double s3 = s2 * s;
		return (2 * s3 - 3 * s2 + 1) * y[i] + (s3 - 2 * s2 + s) * h * m[i] + (-2 * s3 + 3 * s2) * y[i + 1] + (s3 - s2) * h * m[i + 1];
	}
}
