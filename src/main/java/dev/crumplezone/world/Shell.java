package dev.crumplezone.world;

import dev.crumplezone.physics.Lattice;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

import java.util.Arrays;
import java.util.function.Consumer;

/**
 * The current outside of a vehicle, whatever shape it is in, for everything that is not physics: standing on the
 * roof, bumping into a door, aiming at a panel. Works on both sides from plain node positions.
 */
public final class Shell {
	public static final double CELL = 0.25;

	public record Hit(double distance, int part, int wheel, Vec3 point) {
	}

	private final Lattice lattice;
	private double[] px;
	private double[] py;
	private double[] pz;
	private boolean[] on;
	private boolean[] wheelOn;

	private int gx;
	private int gz;
	private int nx;
	private int nz;
	private float[] low = new float[0];
	private float[] high = new float[0];

	public Shell(Lattice lattice) {
		this.lattice = lattice;
	}

	/** Points this shell at a new set of positions. The arrays are read again on later queries, not copied. */
	public void update(double[] px, double[] py, double[] pz, boolean[] on, boolean[] wheelOn, AABB bounds) {
		this.px = px;
		this.py = py;
		this.pz = pz;
		this.on = on;
		this.wheelOn = wheelOn;
		gx = cell(bounds.minX);
		gz = cell(bounds.minZ);
		nx = Math.min(80, cell(bounds.maxX) - gx + 1);
		nz = Math.min(80, cell(bounds.maxZ) - gz + 1);
		int n = nx * nz;
		if (low.length < n) {
			low = new float[n];
			high = new float[n];
		}
		Arrays.fill(low, 0, n, Float.MAX_VALUE);
		Arrays.fill(high, 0, n, -Float.MAX_VALUE);
		int[] tri = lattice.tri;
		for (int t = 0; t < lattice.tris; t++) {
			int a = tri[t * 3];
			int b = tri[t * 3 + 1];
			int c = tri[t * 3 + 2];
			if (solid(a, b, c)) {
				raster(a, b, c);
			}
		}
		for (int w = 0; w < lattice.wheels.length; w++) {
			int h = lattice.wheels[w].hub;
			if (!wheelOn[w] || !on[h]) {
				continue;
			}
			double r = lattice.wheels[w].radius;
			for (int k = cell(pz[h] - r * 0.7); k <= cell(pz[h] + r * 0.7); k++) {
				for (int i = cell(px[h] - r * 0.7); i <= cell(px[h] + r * 0.7); i++) {
					mark(i, k, py[h] - r);
					mark(i, k, py[h] + r * 0.9);
				}
			}
		}
	}

	private static int cell(double v) {
		return (int) Math.floor(v / CELL);
	}

	private boolean solid(int a, int b, int c) {
		return on[a] && on[b] && on[c] && !torn(a, b) && !torn(b, c) && !torn(c, a);
	}

	private boolean torn(int a, int b) {
		double now = sq(px[a] - px[b]) + sq(py[a] - py[b]) + sq(pz[a] - pz[b]);
		double was = sq(lattice.x[a] - lattice.x[b]) + sq(lattice.y[a] - lattice.y[b]) + sq(lattice.z[a] - lattice.z[b]);
		return now > was * 4.8 + 0.02;
	}

	private static double sq(double v) {
		return v * v;
	}

	private void mark(int i, int k, double y) {
		i -= gx;
		k -= gz;
		if (i < 0 || k < 0 || i >= nx || k >= nz) {
			return;
		}
		int o = k * nx + i;
		low[o] = Math.min(low[o], (float) y);
		high[o] = Math.max(high[o], (float) y);
	}

	private void raster(int a, int b, int c) {
		mark(cell(px[a]), cell(pz[a]), py[a]);
		mark(cell(px[b]), cell(pz[b]), py[b]);
		mark(cell(px[c]), cell(pz[c]), py[c]);
		double abx = px[b] - px[a];
		double abz = pz[b] - pz[a];
		double acx = px[c] - px[a];
		double acz = pz[c] - pz[a];
		double area = abx * acz - abz * acx;
		if (Math.abs(area) < 1e-5) {
			return;
		}
		int i0 = cell(Math.min(px[a], Math.min(px[b], px[c])));
		int i1 = cell(Math.max(px[a], Math.max(px[b], px[c])));
		int k0 = cell(Math.min(pz[a], Math.min(pz[b], pz[c])));
		int k1 = cell(Math.max(pz[a], Math.max(pz[b], pz[c])));
		for (int k = k0; k <= k1; k++) {
			for (int i = i0; i <= i1; i++) {
				double x = (i + 0.5) * CELL - px[a];
				double z = (k + 0.5) * CELL - pz[a];
				double u = (x * acz - z * acx) / area;
				double v = (abx * z - abz * x) / area;
				if (u >= -0.02 && v >= -0.02 && u + v <= 1.02) {
					mark(i, k, py[a] + (py[b] - py[a]) * u + (py[c] - py[a]) * v);
				}
			}
		}
	}

	/** Feeds small boxes that together approximate the vehicle near an area. */
	public void boxes(AABB near, Consumer<AABB> out) {
		if (px == null) {
			return;
		}
		int i0 = Math.max(gx, cell(near.minX));
		int i1 = Math.min(gx + nx - 1, cell(near.maxX));
		int k0 = Math.max(gz, cell(near.minZ));
		int k1 = Math.min(gz + nz - 1, cell(near.maxZ));
		for (int k = k0; k <= k1; k++) {
			for (int i = i0; i <= i1; i++) {
				int o = (k - gz) * nx + i - gx;
				if (high[o] > low[o] && high[o] >= near.minY && low[o] <= near.maxY) {
					out.accept(new AABB(i * CELL, low[o], k * CELL, (i + 1) * CELL, high[o], (k + 1) * CELL));
				}
			}
		}
	}

	/** Highest point under a footprint, or NaN. */
	public double top(AABB feet) {
		double best = Double.NaN;
		if (px == null) {
			return best;
		}
		for (int k = Math.max(gz, cell(feet.minZ)); k <= Math.min(gz + nz - 1, cell(feet.maxZ)); k++) {
			for (int i = Math.max(gx, cell(feet.minX)); i <= Math.min(gx + nx - 1, cell(feet.maxX)); i++) {
				float h = high[(k - gz) * nx + i - gx];
				if (h > -1e30f && (Double.isNaN(best) || h > best)) {
					best = h;
				}
			}
		}
		return best;
	}

	/** How deep a box is inside the vehicle, measured vertically; 0 when they do not touch. */
	public double overlap(AABB box) {
		double worst = 0;
		if (px == null) {
			return 0;
		}
		for (int k = Math.max(gz, cell(box.minZ)); k <= Math.min(gz + nz - 1, cell(box.maxZ)); k++) {
			for (int i = Math.max(gx, cell(box.minX)); i <= Math.min(gx + nx - 1, cell(box.maxX)); i++) {
				int o = (k - gz) * nx + i - gx;
				worst = Math.max(worst, Math.min(high[o], box.maxY) - Math.max(low[o], box.minY));
			}
		}
		return worst;
	}

	/** Nearest panel or wheel along a segment. */
	@Nullable
	public Hit clip(Vec3 from, Vec3 to, double margin) {
		if (px == null) {
			return null;
		}
		double dx = to.x - from.x;
		double dy = to.y - from.y;
		double dz = to.z - from.z;
		double best = 1;
		int part = -1;
		int wheel = -1;
		int[] tri = lattice.tri;
		for (int t = 0; t < lattice.tris; t++) {
			int a = tri[t * 3];
			int b = tri[t * 3 + 1];
			int c = tri[t * 3 + 2];
			if (!solid(a, b, c)) {
				continue;
			}
			double e1x = px[b] - px[a];
			double e1y = py[b] - py[a];
			double e1z = pz[b] - pz[a];
			double e2x = px[c] - px[a];
			double e2y = py[c] - py[a];
			double e2z = pz[c] - pz[a];
			double hx = dy * e2z - dz * e2y;
			double hy = dz * e2x - dx * e2z;
			double hz = dx * e2y - dy * e2x;
			double det = e1x * hx + e1y * hy + e1z * hz;
			if (Math.abs(det) < 1e-9) {
				continue;
			}
			double inv = 1 / det;
			double sx = from.x - px[a];
			double sy = from.y - py[a];
			double sz = from.z - pz[a];
			double u = (sx * hx + sy * hy + sz * hz) * inv;
			if (u < -margin || u > 1 + margin) {
				continue;
			}
			double qx = sy * e1z - sz * e1y;
			double qy = sz * e1x - sx * e1z;
			double qz = sx * e1y - sy * e1x;
			double v = (dx * qx + dy * qy + dz * qz) * inv;
			if (v < -margin || u + v > 1 + margin) {
				continue;
			}
			double d = (e2x * qx + e2y * qy + e2z * qz) * inv;
			if (d >= 0 && d < best) {
				best = d;
				part = lattice.nodePart[a];
				wheel = -1;
			}
		}
		double len2 = dx * dx + dy * dy + dz * dz;
		for (int w = 0; w < lattice.wheels.length; w++) {
			int h = lattice.wheels[w].hub;
			if (!wheelOn[w] || !on[h] || len2 < 1e-9) {
				continue;
			}
			// A slightly shrunken sphere is close enough to a tyre for aiming.
			double r = lattice.wheels[w].radius * 0.92;
			double ox = from.x - px[h];
			double oy = from.y - py[h];
			double oz = from.z - pz[h];
			double b = ox * dx + oy * dy + oz * dz;
			double disc = b * b - len2 * (ox * ox + oy * oy + oz * oz - r * r);
			if (disc > 0) {
				double d = (-b - Math.sqrt(disc)) / len2;
				if (d >= 0 && d < best) {
					best = d;
					part = lattice.nodePart[h];
					wheel = w;
				}
			}
		}
		return part < 0 ? null : new Hit(best, part, wheel, new Vec3(from.x + dx * best, from.y + dy * best, from.z + dz * best));
	}
}
