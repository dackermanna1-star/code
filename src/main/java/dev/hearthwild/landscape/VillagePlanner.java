package dev.hearthwild.landscape;

import java.util.ArrayList;
import java.util.List;

/** Lays out a village: a main street, side lanes, a square, and lots that face the nearest lane. */
final class VillagePlanner {
	private final Site site;
	private final Landscape land;
	private final Rng rng;
	private final Column scratch = new Column();
	private final List<Plot> plots = new ArrayList<>();
	private final List<Site.Lane> lanes = new ArrayList<>();

	private VillagePlanner(Site site, Landscape land) {
		this.site = site;
		this.land = land;
		this.rng = new Rng(site.seed);
	}

	static void plan(Site site, Landscape land) {
		new VillagePlanner(site, land).run();
	}

	private void run() {
		Site s = this.site;
		boolean x = (s.facing & 1) == 1;
		int r = s.radius;
		double main = x ? s.z : s.x;
		int mid = x ? s.x : s.z;
		Site.Lane high = new Site.Lane(x, mid - r, mid + r, main, this.rng.range(3.0, 7.0), this.rng.range(0, 6.0), 2.6);
		this.lanes.add(high);
		int side = this.rng.range(2, 3);
		int[] offsets = side == 2 ? new int[] {-this.rng.range(24, 40), this.rng.range(24, 40)} : new int[] {-this.rng.range(46, 58), this.rng.range(-6, 6), this.rng.range(44, 58)};
		for (int o : offsets) {
			int up = this.rng.range(44, 76);
			int down = this.rng.range(44, 76);
			int at = (int) Math.round(high.at(mid + o));
			this.lanes.add(new Site.Lane(!x, at - up, at + down, mid + o, this.rng.range(1.5, 4.5), this.rng.range(0, 6.0), 1.9));
		}

		// The square sits where the middle side lane meets the main street.
		int so = side == 3 ? offsets[1] : offsets[this.rng.below(2)];
		int sq = this.rng.range(8, 10);
		int a = mid + so;
		int b = (int) Math.round(high.at(a));
		this.force(Plot.Use.SQUARE, x ? a - sq : b - sq, x ? b - sq : a - sq, sq * 2 + 1, sq * 2 + 1, x ? 0 : 1);

		// Civic buildings claim the best frontage first.
		this.front(high, Plot.Use.CHAPEL, 15, 23, a, 60);
		this.front(high, Plot.Use.INN, 19, 17, a, 60);
		this.front(high, Plot.Use.SMITHY, 14, 13, a, 80);
		this.front(high, Plot.Use.SHOP, 12, 13, a, 60);
		this.front(high, Plot.Use.SHOP, 11, 12, a, 80);
		for (Site.Lane lane : this.lanes) {
			for (int k = 0; k < 16; k++) {
				boolean big = this.rng.chance(0.5);
				this.front(lane, big ? Plot.Use.HOUSE : Plot.Use.COTTAGE, big ? this.rng.range(13, 17) : this.rng.range(9, 12),
					big ? this.rng.range(12, 15) : this.rng.range(9, 11), (lane.from() + lane.to()) / 2, (lane.to() - lane.from()) / 2 - 6);
			}
		}
		if (!s.region.isArid() && !s.region.isFrozen()) {
			for (int k = 0; k < 14 && this.count(Plot.Use.FIELD) < 5; k++) {
				Site.Lane lane = this.rng.pick(this.lanes);
				this.front(lane, Plot.Use.FIELD, this.rng.range(15, 23), this.rng.range(14, 22), (lane.from() + lane.to()) / 2, (lane.to() - lane.from()) / 2);
			}
			this.front(this.rng.pick(this.lanes), Plot.Use.BARN, 15, 21, mid, r);
			this.front(high, Plot.Use.WINDMILL, 13, 13, mid, r);
		}
		for (int k = 0; k < 10; k++) {
			Site.Lane lane = this.rng.pick(this.lanes);
			this.front(lane, Plot.Use.GARDEN, this.rng.range(7, 11), this.rng.range(7, 10), (lane.from() + lane.to()) / 2, (lane.to() - lane.from()) / 2);
		}

		s.plots = List.copyOf(this.plots);
		s.lanes = List.copyOf(this.lanes);
		List<Site.Gate> gates = new ArrayList<>();
		for (Site.Lane lane : this.lanes) {
			for (int end = 0; end < 2; end++) {
				double along = end == 0 ? lane.from() : lane.to();
				double across = lane.at(along);
				double gx = lane.alongX() ? along : across;
				double gz = lane.alongX() ? across : along;
				this.land.natural(gx, gz, this.scratch);
				if (!this.scratch.submerged()) {
					gates.add(new Site.Gate(gx, gz, lane.alongX() ? end == 0 ? 3 : 1 : end == 0 ? 0 : 2));
				}
			}
		}
		s.gates = List.copyOf(gates);
	}

	private long count(Plot.Use use) {
		return this.plots.stream().filter(p -> p.use() == use).count();
	}

	private void force(Plot.Use use, int x0, int z0, int w, int d, int facing) {
		int y = this.level(x0, z0, x0 + w - 1, z0 + d - 1, 99);
		this.plots.add(new Plot(use, x0, z0, x0 + w - 1, z0 + d - 1, y == Integer.MIN_VALUE ? this.site.y : y, facing, this.rng.next()));
	}

	/** Tries to place a lot with its frontage on the given lane, somewhere within {@code spread} of {@code near}. */
	private void front(Site.Lane lane, Plot.Use use, int across, int deep, int near, int spread) {
		for (int attempt = 0; attempt < 14; attempt++) {
			int along = near + this.rng.range(-spread, spread);
			if (along - across / 2 < lane.from() - 6 || along + across / 2 > lane.to() + 6) {
				continue;
			}
			int sign = this.rng.chance(0.5) ? 1 : -1;
			// Set back from the outermost bulge of the lane across the whole frontage.
			double bulge = -1e9;
			for (int k = -across / 2; k <= across / 2; k += 2) {
				bulge = Math.max(bulge, sign * lane.at(along + k));
			}
			int set = use == Plot.Use.HOUSE || use == Plot.Use.COTTAGE ? this.rng.range(3, 5) : 2;
			int near0 = (int) Math.ceil(bulge + lane.half() + set);
			int b0 = sign > 0 ? near0 : -near0 - deep + 1;
			int a0 = along - across / 2;
			int x0 = lane.alongX() ? a0 : b0;
			int z0 = lane.alongX() ? b0 : a0;
			int w = lane.alongX() ? across : deep;
			int d = lane.alongX() ? deep : across;
			if (this.blocked(x0, z0, x0 + w - 1, z0 + d - 1, lane)) {
				continue;
			}
			int y = this.level(x0, z0, x0 + w - 1, z0 + d - 1, 5);
			if (y == Integer.MIN_VALUE) {
				continue;
			}
			int facing = lane.alongX() ? sign > 0 ? 0 : 2 : sign > 0 ? 3 : 1;
			this.plots.add(new Plot(use, x0, z0, x0 + w - 1, z0 + d - 1, y, facing, this.rng.next()));
			return;
		}
	}

	private boolean blocked(int x0, int z0, int x1, int z1, Site.Lane own) {
		int far = this.site.radius + 6;
		if (x0 < this.site.x - far || x1 > this.site.x + far || z0 < this.site.z - far || z1 > this.site.z + far) {
			return true;
		}
		for (Plot p : this.plots) {
			if (p.overlaps(x0, z0, x1, z1, 3)) {
				return true;
			}
		}
		for (Site.Lane lane : this.lanes) {
			for (int x = x0; x <= x1; x += 3) {
				for (int z = z0; z <= z1; z += 3) {
					if (lane.edge(x, z) < (lane == own ? 1 : 2)) {
						return true;
					}
				}
			}
		}
		return false;
	}

	/** Mean settled elevation under a lot, or MIN_VALUE when it is wet or too steep. */
	private int level(int x0, int z0, int x1, int z1, double limit) {
		double lo = 1e9;
		double hi = -1e9;
		double sum = 0;
		int n = 0;
		for (int i = 0; i <= 2; i++) {
			for (int j = 0; j <= 2; j++) {
				double x = x0 + (x1 - x0) * i / 2.0;
				double z = z0 + (z1 - z0) * j / 2.0;
				this.land.natural(x, z, this.scratch);
				if (this.scratch.submerged() || this.scratch.reach.edge < 3) {
					return Integer.MIN_VALUE;
				}
				double h = this.site.settle(this.scratch.height, x, z);
				lo = Math.min(lo, h);
				hi = Math.max(hi, h);
				sum += h;
				n++;
			}
		}
		return hi - lo > limit ? Integer.MIN_VALUE : (int) Math.round(sum / n);
	}
}
