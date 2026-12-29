package dev.hearthwild.landscape;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/** Chooses where settlements stand and lays out their plots. One candidate per grid cell. */
public final class Sites {
	public static final int CELL = 544;

	private final long seed;
	private final Landscape land;
	private final double density;
	private final Cache<Optional<Site>> sites = new Cache<>(512);

	Sites(long seed, Landscape land, double density) {
		this.seed = seed;
		this.land = land;
		this.density = density;
	}

	public static int cell(double v) {
		return (int) Math.floor(v / CELL);
	}

	public Site inCell(int cx, int cz) {
		return this.sites.get(cx, cz, () -> Optional.ofNullable(this.plan(cx, cz))).orElse(null);
	}

	/** The site whose prepared ground can influence a position, or null. */
	public Site near(double x, double z) {
		// Sites keep clear of cell borders, so only the containing cell matters.
		Site s = this.inCell(cell(x), cell(z));
		if (s == null) {
			return null;
		}
		int reach = s.radius + 36;
		return Math.abs(x - s.x) <= reach && Math.abs(z - s.z) <= reach ? s : null;
	}

	private Site plan(int cx, int cz) {
		Rng rng = new Rng(Hash.of(this.seed + 1213, cx, cz));
		boolean home = cx == 0 && cz == 0;
		if (!home && rng.unit() > 0.80 * this.density) {
			return null;
		}
		Column c = new Column();
		for (int attempt = 0; attempt < 3; attempt++) {
			SiteKind kind = home ? SiteKind.VILLAGE : this.pickKind(rng);
			int margin = Math.max(kind.halfWidth, kind.halfDepth) + 38;
			int bestX = 0;
			int bestZ = 0;
			double best = 1e9;
			double bestY = 0;
			for (int k = 0; k < (home ? 14 : 7); k++) {
				int x = cx * CELL + rng.range(margin, CELL - margin);
				int z = cz * CELL + rng.range(margin, CELL - margin);
				double lo = 1e9;
				double hi = -1e9;
				double sum = 0;
				boolean wet = false;
				int n = 0;
				for (int a = -2; a <= 2 && !wet; a++) {
					for (int b = -2; b <= 2; b++) {
						this.land.natural(x + a * kind.halfWidth * 0.5, z + b * kind.halfDepth * 0.5, c);
						if (c.submerged() || c.height < 63.8 || c.reach.edge < 7) {
							wet = !kind.terraced() || Math.abs(a) < 2 && Math.abs(b) < 2;
							if (wet) {
								break;
							}
						}
						lo = Math.min(lo, c.height);
						hi = Math.max(hi, c.height);
						sum += c.height;
						n++;
					}
				}
				if (wet || n < 18) {
					continue;
				}
				double spread = hi - lo;
				if (spread < best) {
					best = spread;
					bestX = x;
					bestZ = z;
					bestY = sum / n;
				}
			}
			double limit = kind.terraced() ? 26 : kind == SiteKind.BUNKER ? 22 : 15;
			if (best > limit) {
				continue;
			}
			this.land.natural(bestX, bestZ, c);
			if (!this.suits(kind, c.region)) {
				continue;
			}
			long id = rng.next();
			int y = (int) Math.round(bestY);
			Site site = new Site(cx, cz, kind, bestX, bestZ, y, rng.below(4), id, c.region, c.geology);
			if (kind.terraced()) {
				VillagePlanner.plan(site, this.land);
				if (site.plots.size() < 7) {
					continue;
				}
			} else {
				this.campus(site);
			}
			return site;
		}
		return null;
	}

	private void campus(Site s) {
		int hx = s.halfX();
		int hz = s.halfZ();
		s.plots = List.of(new Plot(Plot.Use.CAMPUS, s.x - hx, s.z - hz, s.x + hx - 1, s.z + hz - 1, s.y, s.facing, s.seed));
		double gx = s.x + switch (s.facing) { case 1 -> hx + 1.0; case 3 -> -hx - 1.0; default -> 0; };
		double gz = s.z + switch (s.facing) { case 0 -> -hz - 1.0; case 2 -> hz + 1.0; default -> 0; };
		s.gates = List.of(new Site.Gate(gx, gz, s.facing));
	}

	private boolean suits(SiteKind kind, Region r) {
		if (r.isOcean() || r.isRiver() || r == Region.CRAGS || r == Region.GLACIAL_PEAKS || r == Region.REED_MARSH) {
			return false;
		}
		if (r == Region.CYPRESS_SWAMP) {
			return kind != SiteKind.VILLAGE && kind != SiteKind.FARMSTEAD;
		}
		if (kind == SiteKind.FARMSTEAD) {
			return !r.isArid() && !r.isFrozen() && r != Region.RAINFOREST;
		}
		if (kind == SiteKind.MALL || kind == SiteKind.SCHOOL || kind == SiteKind.APARTMENTS) {
			return r != Region.DUNE_SEA && r != Region.FROZEN_BARRENS;
		}
		return true;
	}

	private SiteKind pickKind(Rng rng) {
		int r = rng.below(100);
		int[] weight = {33, 12, 7, 6, 7, 6, 6, 5, 6, 6, 6};
		for (int i = 0; i < weight.length; i++) {
			r -= weight[i];
			if (r < 0) {
				return SiteKind.values()[i];
			}
		}
		return SiteKind.VILLAGE;
	}

	/** Sites in the cells surrounding a position, for road building. */
	List<Site> around(int cx, int cz, int r) {
		List<Site> out = new ArrayList<>();
		for (int a = -r; a <= r; a++) {
			for (int b = -r; b <= r; b++) {
				Site s = this.inCell(cx + a, cz + b);
				if (s != null) {
					out.add(s);
				}
			}
		}
		return out;
	}
}
