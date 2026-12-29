package dev.hearthwild.landscape;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.PriorityQueue;

/**
 * Roads between neighbouring settlements. The network is the relative-neighbourhood graph of the sites; each road
 * is routed over the terrain with A*, smoothed, and given a graded elevation profile that the terrain is cut and
 * filled to meet.
 */
public final class Roads {
	private static final int GRID = 18;
	private static final double CORRIDOR = 120;
	private static final int TILE = 64;

	public enum Surface {
		ASPHALT(4.0), COBBLE(2.6), DIRT(2.1);

		public final double half;

		Surface(double half) {
			this.half = half;
		}
	}

	public static final class Road {
		public Surface surface;
		public long seed;
		double[] x, z, y, s;
		boolean[] wet;
		double minX = 1e18, minZ = 1e18, maxX = -1e18, maxZ = -1e18;
	}

	private record Piece(Road road, int index) {
	}

	/** Result of querying the road network at a column. */
	public static final class Hit {
		/** Distance from the centre line; large when there is no road nearby. */
		public double distance = 1e9;
		/** Signed offset from the centre line, positive to the right of the direction of travel. */
		public double lateral;
		/** Distance travelled along the road. */
		public double along;
		public double elevation;
		public Road road;
		public double dirX, dirZ;

		public boolean on() {
			return this.road != null && this.distance <= this.road.surface.half;
		}

		public double edge() {
			return this.road == null ? 1e9 : this.distance - this.road.surface.half;
		}
	}

	private final long seed;
	private final Landscape land;
	private final Sites sites;
	private final Cache<List<Link>> links = new Cache<>(512);
	private final Cache<List<Piece>> tiles = new Cache<>(4096);

	Roads(long seed, Landscape land, Sites sites) {
		this.seed = seed;
		this.land = land;
		this.sites = sites;
	}

	/** An unrouted connection. Routing is deferred until some chunk actually comes close to it. */
	private final class Link {
		final Site a;
		final Site b;
		final Site.Gate ga;
		final Site.Gate gb;
		private volatile Optional<Road> road;

		Link(Site a, Site b) {
			this.a = a;
			this.b = b;
			this.ga = closest(a, b);
			this.gb = closest(b, a);
		}

		boolean near(double x0, double z0, double x1, double z1) {
			return Math.min(this.ga.x(), this.gb.x()) - CORRIDOR < x1 && Math.max(this.ga.x(), this.gb.x()) + CORRIDOR > x0
				&& Math.min(this.ga.z(), this.gb.z()) - CORRIDOR < z1 && Math.max(this.ga.z(), this.gb.z()) + CORRIDOR > z0;
		}

		Road road() {
			Optional<Road> r = this.road;
			if (r == null) {
				synchronized (this) {
					r = this.road;
					if (r == null) {
						r = Optional.ofNullable(Roads.this.route(this));
						this.road = r;
					}
				}
			}
			return r.orElse(null);
		}
	}

	private static Site.Gate closest(Site from, Site to) {
		Site.Gate best = null;
		double d = 1e18;
		for (Site.Gate g : from.gates()) {
			double e = Math.hypot(g.x() - to.x, g.z() - to.z);
			if (e < d) {
				d = e;
				best = g;
			}
		}
		return best;
	}

	/** Links whose canonical (lexicographically smaller) endpoint lies in the given cell. */
	private List<Link> links(int cx, int cz) {
		return this.links.get(cx, cz, () -> {
			Site a = this.sites.inCell(cx, cz);
			if (a == null || !a.kind.road || a.gates().isEmpty()) {
				return List.of();
			}
			List<Link> out = new ArrayList<>();
			List<Site> around = this.sites.around(cx, cz, 2);
			for (Site b : around) {
				if (b == a || !b.kind.road || b.gates().isEmpty() || b.cellX < cx || b.cellX == cx && b.cellZ < cz) {
					continue;
				}
				double d = Math.hypot(a.x - b.x, a.z - b.z);
				if (d > 1050) {
					continue;
				}
				boolean blocked = false;
				for (Site c : around) {
					if (c != a && c != b && c.kind.road && Math.max(Math.hypot(a.x - c.x, a.z - c.z), Math.hypot(b.x - c.x, b.z - c.z)) < d) {
						blocked = true;
						break;
					}
				}
				if (!blocked) {
					out.add(new Link(a, b));
				}
			}
			return List.copyOf(out);
		});
	}

	private Road route(Link link) {
		double ax = link.ga.x();
		double az = link.ga.z();
		double bx = link.gb.x();
		double bz = link.gb.z();
		double minX = Math.min(ax, bx) - CORRIDOR + 24;
		double minZ = Math.min(az, bz) - CORRIDOR + 24;
		int w = (int) ((Math.abs(ax - bx) + 2 * CORRIDOR - 48) / GRID) + 1;
		int h = (int) ((Math.abs(az - bz) + 2 * CORRIDOR - 48) / GRID) + 1;
		double[] height = new double[w * h];
		double[] cost = new double[w * h];
		int[] from = new int[w * h];
		Arrays.fill(height, Double.NaN);
		Arrays.fill(cost, 1e18);
		Arrays.fill(from, -1);
		int start = (int) Math.round((az - minZ) / GRID) * w + (int) Math.round((ax - minX) / GRID);
		int goal = (int) Math.round((bz - minZ) / GRID) * w + (int) Math.round((bx - minX) / GRID);
		int gx = goal % w;
		int gz = goal / w;
		record Open(double f, int i) {
		}
		PriorityQueue<Open> open = new PriorityQueue<>((p, q) -> Double.compare(p.f, q.f));
		cost[start] = 0;
		open.add(new Open(0, start));
		Column c = new Column();
		boolean found = false;
		while (!open.isEmpty()) {
			Open o = open.poll();
			int i = o.i;
			if (i == goal) {
				found = true;
				break;
			}
			int x = i % w;
			int z = i / w;
			if (o.f > cost[i] + Math.hypot(x - gx, z - gz) + 1e-6) {
				continue;
			}
			double here = this.probe(height, i, minX + x * GRID, minZ + z * GRID, c, link);
			for (int dx = -1; dx <= 1; dx++) {
				for (int dz = -1; dz <= 1; dz++) {
					int nx = x + dx;
					int nz = z + dz;
					if (dx == 0 && dz == 0 || nx < 0 || nz < 0 || nx >= w || nz >= h) {
						continue;
					}
					int n = nz * w + nx;
					double there = this.probe(height, n, minX + nx * GRID, minZ + nz * GRID, c, link);
					double len = dx != 0 && dz != 0 ? 1.4142 : 1;
					boolean wet = there < 0;
					double grade = Math.abs(Math.abs(there) - Math.abs(here)) / (len * GRID);
					double step = len * (1 + 30 * grade * grade + (grade > 0.5 ? 12 : 0) + (wet ? 5 : 0));
					double total = cost[i] + step;
					if (total < cost[n]) {
						cost[n] = total;
						from[n] = i;
						open.add(new Open(total + Math.hypot(nx - gx, nz - gz), n));
					}
				}
			}
		}
		if (!found) {
			return null;
		}
		List<double[]> path = new ArrayList<>();
		int wetRun = 0;
		int worst = 0;
		for (int i = goal; i != -1; i = from[i]) {
			path.add(new double[] {minX + i % w * GRID, minZ + i / w * GRID});
			wetRun = height[i] < 0 ? wetRun + 1 : 0;
			worst = Math.max(worst, wetRun);
		}
		if (worst > 4) {
			return null;
		}
		java.util.Collections.reverse(path);
		// Approach gates head-on before turning.
		List<double[]> knots = new ArrayList<>();
		knots.add(new double[] {ax, az});
		knots.add(ahead(link.ga, 14));
		for (int i = 2; i < path.size() - 2; i += 2) {
			knots.add(path.get(i));
		}
		knots.add(ahead(link.gb, 14));
		knots.add(new double[] {bx, bz});
		return this.build(knots, link);
	}

	private static double[] ahead(Site.Gate g, double d) {
		return new double[] {g.x() + (g.facing() == 1 ? d : g.facing() == 3 ? -d : 0), g.z() + (g.facing() == 2 ? d : g.facing() == 0 ? -d : 0)};
	}

	/** Terrain height at a routing cell, negated when the cell is under water. */
	private double probe(double[] height, int i, double x, double z, Column c, Link link) {
		double v = height[i];
		if (v != v) {
			this.land.natural(x, z, c);
			boolean wet = c.submerged() || c.reach.edge < 1;
			v = Math.max(1, wet ? Math.max(c.height, c.water == Column.DRY ? 0 : c.water) : c.height);
			// Keep roads from cutting through other people's yards.
			Site s = this.land.sites().near(x, z);
			if (s != null && Math.abs(x - s.x) < s.halfX() + 6 && Math.abs(z - s.z) < s.halfZ() + 6) {
				double toGate = Math.min(Math.hypot(x - link.ga.x(), z - link.ga.z()), Math.hypot(x - link.gb.x(), z - link.gb.z()));
				if (toGate > GRID * 1.5) {
					v += 60;
				}
			}
			if (wet) {
				v = -v;
			}
			height[i] = v;
		}
		return v;
	}

	private Road build(List<double[]> k, Link link) {
		List<double[]> pts = new ArrayList<>();
		for (int i = 0; i < k.size() - 1; i++) {
			double[] p0 = k.get(Math.max(0, i - 1));
			double[] p1 = k.get(i);
			double[] p2 = k.get(i + 1);
			double[] p3 = k.get(Math.min(k.size() - 1, i + 2));
			int n = Math.max(2, (int) (Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 5));
			for (int j = 0; j < n; j++) {
				double t = j / (double) n;
				pts.add(new double[] {catmull(p0[0], p1[0], p2[0], p3[0], t), catmull(p0[1], p1[1], p2[1], p3[1], t)});
			}
		}
		pts.add(k.get(k.size() - 1));
		int n = pts.size();
		Road r = new Road();
		r.seed = Hash.mix(link.a.seed ^ link.b.seed * 31);
		r.surface = link.a.kind.modern || link.b.kind.modern ? Surface.ASPHALT : Hash.unit(r.seed) < 0.4 ? Surface.COBBLE : Surface.DIRT;
		r.x = new double[n];
		r.z = new double[n];
		r.y = new double[n];
		r.s = new double[n];
		r.wet = new boolean[n];
		double[] floor = new double[n];
		Column c = new Column();
		for (int i = 0; i < n; i++) {
			r.x[i] = pts.get(i)[0];
			r.z[i] = pts.get(i)[1];
			r.s[i] = i == 0 ? 0 : r.s[i - 1] + Math.hypot(r.x[i] - r.x[i - 1], r.z[i] - r.z[i - 1]);
			this.land.settled(r.x[i], r.z[i], c);
			r.wet[i] = c.submerged();
			floor[i] = c.submerged() ? c.water + 3.4 : c.reach.edge < 5 ? c.reach.level + 2.4 : -1e9;
			r.y[i] = Math.max(c.height, floor[i]);
			r.minX = Math.min(r.minX, r.x[i]);
			r.maxX = Math.max(r.maxX, r.x[i]);
			r.minZ = Math.min(r.minZ, r.z[i]);
			r.maxZ = Math.max(r.maxZ, r.z[i]);
		}
		double first = r.y[0];
		double last = r.y[n - 1];
		double[] tmp = new double[n];
		for (int pass = 0; pass < 26; pass++) {
			for (int i = 0; i < n; i++) {
				double a = r.y[Math.max(0, i - 1)];
				double b = r.y[Math.min(n - 1, i + 1)];
				tmp[i] = Math.max(floor[i], (a + 2 * r.y[i] + b) / 4);
			}
			System.arraycopy(tmp, 0, r.y, 0, n);
			r.y[0] = first;
			r.y[n - 1] = last;
		}
		return r;
	}

	private static double catmull(double a, double b, double c, double d, double t) {
		return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
	}

	private List<Piece> near(double x, double z) {
		int tx = (int) Math.floor(x / TILE);
		int tz = (int) Math.floor(z / TILE);
		return this.tiles.get(tx, tz, () -> {
			double reach = 26;
			double x0 = tx * TILE - reach;
			double z0 = tz * TILE - reach;
			double x1 = (tx + 1) * TILE + reach;
			double z1 = (tz + 1) * TILE + reach;
			int cx = Sites.cell(tx * TILE + TILE / 2.0);
			int cz = Sites.cell(tz * TILE + TILE / 2.0);
			List<Piece> out = new ArrayList<>();
			for (int a = -2; a <= 2; a++) {
				for (int b = -2; b <= 2; b++) {
					for (Link link : this.links(cx + a, cz + b)) {
						if (!link.near(x0, z0, x1, z1)) {
							continue;
						}
						Road r = link.road();
						if (r == null || r.minX > x1 || r.maxX < x0 || r.minZ > z1 || r.maxZ < z0) {
							continue;
						}
						for (int i = 0; i < r.x.length - 1; i++) {
							if (Math.min(r.x[i], r.x[i + 1]) < x1 && Math.max(r.x[i], r.x[i + 1]) > x0
								&& Math.min(r.z[i], r.z[i + 1]) < z1 && Math.max(r.z[i], r.z[i + 1]) > z0) {
								out.add(new Piece(r, i));
							}
						}
					}
				}
			}
			return List.copyOf(out);
		});
	}

	public void query(double x, double z, Hit out) {
		out.distance = 1e9;
		out.road = null;
		double best = 1e18;
		for (Piece p : this.near(x, z)) {
			Road r = p.road;
			int i = p.index;
			double bx = r.x[i + 1] - r.x[i];
			double bz = r.z[i + 1] - r.z[i];
			double len2 = bx * bx + bz * bz + 1e-9;
			double t = ((x - r.x[i]) * bx + (z - r.z[i]) * bz) / len2;
			t = t < 0 ? 0 : t > 1 ? 1 : t;
			double dx = x - r.x[i] - bx * t;
			double dz = z - r.z[i] - bz * t;
			double d = dx * dx + dz * dz;
			if (d < best) {
				best = d;
				double len = Math.sqrt(len2);
				out.road = r;
				out.lateral = (dx * -bz + dz * bx) / len;
				out.along = r.s[i] + (r.s[i + 1] - r.s[i]) * t;
				out.elevation = r.y[i] + (r.y[i + 1] - r.y[i]) * t;
				out.dirX = bx / len;
				out.dirZ = bz / len;
			}
		}
		if (out.road != null) {
			out.distance = Math.sqrt(best);
		}
	}
}
