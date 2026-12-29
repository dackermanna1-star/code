package dev.hearthwild.landscape;

/**
 * The world as a pure function of (seed, settings, position). Composes relief, rivers, landmarks, settlements and
 * roads into a single {@link Column}. Thread-safe; all caches hold immutable, recomputable values.
 */
public final class Landscape {
	public static final int SEA = Relief.SEA;

	public final long seed;
	public final Settings settings;
	private final Relief relief;
	private final Rivers rivers;
	private final Landmarks landmarks;
	private final Sites sites;
	private final Roads roads;
	private final Noise dither;
	private final Cache<Tile> tiles = new Cache<>(1024);

	public Landscape(long seed, Settings settings) {
		this.seed = seed;
		this.settings = settings;
		this.relief = new Relief(seed);
		this.rivers = new Rivers(seed, this.relief);
		this.landmarks = new Landmarks(seed, this);
		this.sites = new Sites(seed, this, settings.structureDensity());
		this.roads = new Roads(seed, this, this.sites);
		this.dither = new Noise(Hash.mix(seed + 977));
	}

	public Sites sites() {
		return this.sites;
	}

	public Relief relief() {
		return this.relief;
	}

	public Landmarks landmarks() {
		return this.landmarks;
	}

	/** Column data for a whole chunk, with a two-block border. */
	public Tile tile(int chunkX, int chunkZ) {
		return this.tiles.get(chunkX, chunkZ, () -> new Tile(this, chunkX, chunkZ));
	}

	/** Terrain with rivers and landmarks but before any human influence. */
	public void natural(double x, double z, Column c) {
		this.shapeNatural(x, z, c, true);
		this.finish(x, z, c);
	}

	void shapeNatural(double x, double z, Column c, boolean withLandmarks) {
		Relief.Fields f = c.fields;
		c.site = 0;
		c.landmark = 0;
		this.relief.base(x, z, f);
		double h = this.relief.detail(x, z, f);
		if (withLandmarks) {
			h = this.landmarks.shape(h, x, z, c);
		}
		Rivers.Reach r = c.reach;
		r.edge = 1e9;
		c.water = Column.DRY;
		if (f.continent > -0.06) {
			this.rivers.query(x, z, r);
			if (r.edge < 0) {
				double k = Relief.clamp(-r.edge / r.half, 0, 1);
				double depth = r.lake ? Math.min(11, 2 + r.half * 0.22) : 1.3 + r.half * 0.42;
				double bed = r.level - 0.7 - depth * (1 - (1 - k) * (1 - k)) + 0.5 * this.relief.rough(x / 9, z / 9);
				h = r.level <= SEA && h < bed ? h : bed;
				c.water = r.level;
			} else if (r.edge < 110) {
				double wild = Math.max(f.mountain, f.canyon * 0.9);
				double width = r.lake ? 26 + 30 * (1 - wild) : 7 + r.half * 2.2 + 42 * (1 - wild) * Relief.clamp(r.half / 5, 0.25, 1);
				double s = Relief.smooth(0, width, r.edge);
				double bank = r.smoothLevel + 0.75 + Math.min(r.edge, 14) * 0.09 + 0.35 * this.relief.rough(x / 13, z / 13);
				if (h < bank && r.level <= SEA) {
					bank = Math.max(h, Math.min(bank, 64.2));
				}
				h = Relief.lerp(s, bank, h);
			}
		}
		c.height = Math.min(h, 308);
	}

	/** Natural terrain plus settlement grading; what roads are fitted to. */
	void settled(double x, double z, Column c) {
		this.shapeNatural(x, z, c, true);
		Site s = this.sites.near(x, z);
		if (s != null && c.reach.edge >= 0) {
			c.height = s.shape(c.height, x, z, c);
		}
		c.ground = (int) Math.floor(c.height + 0.5);
		if (c.water == Column.DRY && c.ground < SEA) {
			c.water = SEA;
		}
	}

	/** The complete column as it will be generated. */
	public void column(double x, double z, Column c) {
		this.shapeNatural(x, z, c, true);
		boolean channel = c.reach.edge < 0;
		Site s = this.sites.near(x, z);
		if (s != null && !channel) {
			c.height = s.shape(c.height, x, z, c);
		}
		c.road.road = null;
		c.road.distance = 1e9;
		if (this.settings.roads()) {
			this.roads.query(x, z, c.road);
			Roads.Hit hit = c.road;
			if (hit.road != null && !channel && c.height > 62.4) {
				double edge = hit.edge();
				double diff = Math.abs(c.height - hit.elevation);
				double shoulder = 1.2;
				double t = Relief.smooth(shoulder + 4 + diff * 1.15, shoulder, edge);
				if (s != null && s.kind.terraced()) {
					t *= 1 - c.site;
				} else if (c.site > 0.99) {
					t = 0;
				}
				c.height = Relief.lerp(t, c.height, hit.elevation);
				c.site = Math.max(c.site, (float) (t * 0.6));
			}
		}
		this.finish(x, z, c);
	}

	private void finish(double x, double z, Column c) {
		c.ground = (int) Math.floor(c.height + 0.5);
		if (c.water == Column.DRY && c.ground < SEA) {
			c.water = SEA;
		}
		if (c.water != Column.DRY && c.water <= c.ground) {
			c.water = Column.DRY;
		}
		c.geology = this.relief.geology(x, z, c.fields);
		if (c.landmark == Landmarks.BUTTE) {
			c.geology = Geology.BASALT;
		}
		c.region = this.classify(x, z, c);
		double quiet = Relief.smooth(1, 14, c.reach.edge) * (1 - Math.min(1, c.site * 2)) * Relief.smooth(3, 16, c.road.edge());
		c.overhang = c.height > 60 ? (float) (c.fields.cliff * quiet * 6.5) : 0;
	}

	private Region classify(double x, double z, Column c) {
		Relief.Fields f = c.fields;
		double h = c.height;
		double fuzz = this.dither.at(x / 38, z / 38);
		double t = f.temperature - Math.max(0, h - 105) / 150 + 0.02 * fuzz;
		double m = f.moisture + 0.03 * fuzz;
		if (c.reach.edge < 0 && c.reach.half > 1.6 && c.water != Column.DRY && f.continent > -0.03) {
			return t < -0.55 ? Region.FROZEN_RIVER : Region.RIVER;
		}
		if (f.continent < -0.012 && h < 62.5) {
			if (t < -0.6) {
				return Region.FROZEN_OCEAN;
			}
			if (t > 0.45) {
				return Region.WARM_OCEAN;
			}
			if (t < -0.25) {
				return Region.COLD_OCEAN;
			}
			return h < 42 ? Region.DEEP_OCEAN : Region.OCEAN;
		}
		if (f.continent < 0.055 && h < 67.5 + fuzz && f.marsh < 0.4) {
			return t < -0.15 || f.cliffCoast > 0.3 || c.geology == Geology.SLATE ? Region.SHINGLE_SHORE : Region.BEACH;
		}
		double treeLine = 158 + 46 * f.temperature + 7 * fuzz;
		if (h > treeLine - 14 && f.mountain > 0.12) {
			double snow = treeLine + 34 + 12 * fuzz;
			if (h > snow && f.temperature < 0.45) {
				return Region.GLACIAL_PEAKS;
			}
			if (h > treeLine + 10) {
				return Region.CRAGS;
			}
			return Region.ALPINE_MEADOW;
		}
		if (t < -0.55) {
			return m < -0.02 ? Region.FROZEN_BARRENS : Region.FROSTPINE;
		}
		if (f.marsh > 0.35) {
			return t > 0.3 ? Region.CYPRESS_SWAMP : Region.REED_MARSH;
		}
		if (t < -0.18) {
			return m < -0.22 ? Region.HEATHER_MOOR : m < 0.22 ? Region.PINEWOOD : Region.CONIFER_FOREST;
		}
		double v = f.variety;
		if (t < 0.32) {
			if (m < -0.2 || v < -0.34) {
				return Region.ROLLING_MEADOWS;
			}
			if (v > 0.30) {
				return t < 0.14 ? Region.ASPEN_GROVE : Region.BLOSSOM_VALE;
			}
			if (f.grove > 0.24) {
				return Region.AMBERWOOD;
			}
			return Region.BROADWOOD;
		}
		if (t < 0.58) {
			if (m < -0.28) {
				return Region.GOLDEN_STEPPE;
			}
			if (m < 0.18) {
				return Region.OLIVE_COAST;
			}
			return m < 0.42 ? Region.BLOSSOM_VALE : Region.RAINFOREST;
		}
		if (m < -0.24) {
			return f.canyon > 0.3 ? Region.PAINTED_CANYON : f.dune > 0.3 ? Region.DUNE_SEA : Region.GOLDEN_STEPPE;
		}
		return m < 0.12 ? Region.GOLDEN_STEPPE : Region.RAINFOREST;
	}
}
