package dev.hearthwild.landscape;

import java.util.Optional;

/** Rare geological set pieces, at most one per large grid cell. */
public final class Landmarks {
	public static final byte NONE = 0;
	public static final byte BUTTE = 1;
	public static final byte CALDERA = 2;
	public static final byte CENOTE = 3;
	public static final byte ARCH = 4;
	public static final byte ELDER_TREE = 5;

	private static final int CELL = 1100;

	public record Landmark(byte kind, double x, double z, double base, double radius, double height, double angle, long seed) {
	}

	private final long seed;
	private final Landscape land;
	private final Noise noise;
	private final Cache<Optional<Landmark>> cache = new Cache<>(256);

	Landmarks(long seed, Landscape land) {
		this.seed = seed + 8089;
		this.land = land;
		this.noise = new Noise(Hash.mix(this.seed));
	}

	public Landmark inCell(int cx, int cz) {
		return this.cache.get(cx, cz, () -> {
			Rng rng = new Rng(Hash.of(this.seed, cx, cz));
			for (int i = 0; i < 6; i++) {
				double x = cx * CELL + rng.range(230.0, CELL - 230.0);
				double z = cz * CELL + rng.range(230.0, CELL - 230.0);
				if (Math.hypot(x, z) < 300) {
					continue;
				}
				Column c = new Column();
				this.land.shapeNatural(x, z, c, false);
				if (c.height < 66 || c.reach.edge < 45 || c.fields.continent < 0.08) {
					continue;
				}
				Relief.Fields f = c.fields;
				byte kind;
				double r = rng.unit();
				if (f.mountain > 0.25) {
					kind = r < 0.6 ? CALDERA : ARCH;
				} else if (f.temperature > 0.35 && f.moisture < -0.1) {
					kind = r < 0.5 ? ARCH : BUTTE;
				} else if (f.temperature > 0.2 && f.moisture > 0.1) {
					kind = r < 0.6 ? CENOTE : ELDER_TREE;
				} else {
					kind = r < 0.35 ? BUTTE : r < 0.75 ? ELDER_TREE : r < 0.9 ? ARCH : CENOTE;
				}
				double radius = switch (kind) {
					case BUTTE -> rng.range(24.0, 38.0);
					case CALDERA -> rng.range(95.0, 135.0);
					case CENOTE -> rng.range(12.0, 19.0);
					case ARCH -> rng.range(13.0, 20.0);
					default -> 14;
				};
				double height = switch (kind) {
					case BUTTE -> rng.range(46.0, 74.0);
					case CALDERA -> rng.range(58.0, 84.0);
					default -> rng.range(24.0, 32.0);
				};
				return Optional.of(new Landmark(kind, x, z, c.height, radius, height, rng.range(0, Math.PI), rng.next()));
			}
			return Optional.empty();
		}).orElse(null);
	}

	public Landmark near(double x, double z) {
		return this.inCell((int) Math.floor(x / CELL), (int) Math.floor(z / CELL));
	}

	double shape(double h, double x, double z, Column c) {
		Landmark m = this.near(x, z);
		if (m == null) {
			return h;
		}
		double d = Math.hypot(x - m.x, z - m.z);
		if (d > 220) {
			return h;
		}
		switch (m.kind) {
			case BUTTE -> {
				double r = m.radius * (1 + 0.13 * this.noise.at(x / 30, z / 30));
				if (d < r * 2.4) {
					double[] cell = new double[3];
					Noise.cellular(m.seed, x / 4.6, z / 4.6, 0.55, cell);
					double top = m.height * (1 - 0.12 * (d / r) * (d / r)) + (cell[2] - 0.5) * 5 - (cell[1] - cell[0] < 0.10 ? 1.3 : 0);
					double shaft = Relief.smooth(r * 1.12, r * 0.86, d + (cell[2] - 0.5) * 7);
					double talus = 19 * Relief.smooth(r * 2.4, r * 0.9, d);
					c.landmark = d < r * 1.25 ? BUTTE : NONE;
					h = Math.max(h, h + talus + (m.base + top - h - talus) * shaft);
				}
			}
			case CALDERA -> {
				double w = 1 + 0.12 * this.noise.at(x / 70, z / 70);
				double u = d / (m.radius * w);
				if (u < 1.5) {
					double cone = m.height * Math.pow(Relief.clamp(1 - u / 1.5, 0, 1), 1.25) * 1.45;
					double rim = 0.34;
					double lift = u < rim ? cone - (m.height * 0.62) * Relief.smooth(rim, 0.13, u) : cone;
					h += lift * Relief.smooth(1.5, 1.2, u);
					c.landmark = CALDERA;
					c.fields.cliff = Math.max(c.fields.cliff, u < 0.42 ? 0.6 : c.fields.cliff);
				}
			}
			case CENOTE -> {
				double r = m.radius * (1 + 0.16 * this.noise.at(x / 11, z / 11));
				if (d < r + 5) {
					double pit = Relief.smooth(r + 1.2, r - 1.2, d);
					h = Relief.lerp(pit, h, Math.min(h - 24, 50) + 2 * this.noise.at(x / 6, z / 6));
					c.landmark = CENOTE;
				}
			}
			default -> {
				if (d < 60) {
					c.landmark = m.kind;
				}
			}
		}
		return h;
	}

	/** Signed solidity of the rock arch at a point: positive inside the stone. */
	public double arch(Landmark m, double x, double y, double z) {
		double cos = Math.cos(m.angle);
		double sin = Math.sin(m.angle);
		double u = (x - m.x) * cos + (z - m.z) * sin;
		double v = -(x - m.x) * sin + (z - m.z) * cos;
		double h = (y - (m.base - 3)) * (m.radius / (m.height * 0.82));
		double ring = Math.hypot(u, h) - m.radius;
		double thick = 3.6 + 2.6 * Relief.smooth(m.radius * 0.7, 0, h) + 1.3 * this.noise.at(x / 7, y / 6, z / 7);
		return thick - Math.hypot(ring, v * 0.9);
	}
}
