package dev.hearthwild.landscape;

import java.util.List;

/** A planned settlement or structure. Immutable once published by {@link Sites}. */
public final class Site {
	/** A village street: a gently meandering centre line along one axis. */
	public record Lane(boolean alongX, int from, int to, double centre, double sway, double phase, double half) {
		public double at(double along) {
			return this.centre + this.sway * Math.sin(along * 0.052 + this.phase) + this.sway * 0.35 * Math.sin(along * 0.13 + this.phase * 2.1);
		}

		/** Distance from the lane's edge; negative on the lane. */
		public double edge(double x, double z) {
			double a = this.alongX ? x : z;
			double b = this.alongX ? z : x;
			double over = Math.max(Math.max(this.from - a, a - this.to), 0);
			double c = a < this.from ? this.from : Math.min(a, this.to);
			return Math.hypot(over, b - this.at(c)) - this.half;
		}
	}

	public record Gate(double x, double z, int facing) {
	}

	public final int cellX;
	public final int cellZ;
	public final SiteKind kind;
	public final int x;
	public final int z;
	public final int y;
	public final int facing;
	public final long seed;
	public final Region region;
	public final Geology geology;
	public final int radius;
	List<Plot> plots = List.of();
	List<Lane> lanes = List.of();
	List<Gate> gates = List.of();

	Site(int cellX, int cellZ, SiteKind kind, int x, int z, int y, int facing, long seed, Region region, Geology geology) {
		this.cellX = cellX;
		this.cellZ = cellZ;
		this.kind = kind;
		this.x = x;
		this.z = z;
		this.y = y;
		this.facing = facing;
		this.seed = seed;
		this.region = region;
		this.geology = geology;
		this.radius = Math.max(kind.halfWidth, kind.halfDepth);
	}

	public List<Plot> plots() {
		return this.plots;
	}

	public List<Lane> lanes() {
		return this.lanes;
	}

	public List<Gate> gates() {
		return this.gates;
	}

	public int halfX() {
		return (this.facing & 1) == 0 ? this.kind.halfWidth : this.kind.halfDepth;
	}

	public int halfZ() {
		return (this.facing & 1) == 0 ? this.kind.halfDepth : this.kind.halfWidth;
	}

	/** Compresses natural relief inside a village so streets stay walkable without looking bulldozed. */
	double settle(double h, double x, double z) {
		if (!this.kind.terraced()) {
			return h;
		}
		double d = Math.hypot(x - this.x, z - this.z);
		double mask = Relief.smooth(this.radius + 30, this.radius - 26, d);
		return Relief.lerp(mask * 0.72, h, this.y + 0.4);
	}

	/** Applies prepared ground to a terrain height. Writes the site influence to the column. */
	double shape(double h, double x, double z, Column c) {
		double out = this.settle(h, x, z);
		if (this.kind.terraced()) {
			double best = 1e9;
			double level = 0;
			for (Plot p : this.plots) {
				double d = p.distance(x, z);
				if (d < best) {
					best = d;
					level = p.y() + 0.4;
				}
			}
			if (best < 5) {
				out = Relief.lerp(Relief.smooth(4.5, 0.5, best), out, level);
				c.site = Math.max(c.site, (float) Relief.smooth(5, 0.5, best));
			}
			return out;
		}
		double dx = Math.max(Math.abs(x - this.x) - this.halfX(), 0);
		double dz = Math.max(Math.abs(z - this.z) - this.halfZ(), 0);
		double d = Math.hypot(dx, dz);
		if (d < 34) {
			double lift = Math.abs(h - this.y);
			double t = Relief.smooth(10 + Math.min(24, lift * 1.6), 0.5, d);
			if (this.kind == SiteKind.BUNKER) {
				t *= 0.85;
			}
			out = Relief.lerp(t, h, this.y + 0.4);
			c.site = Math.max(c.site, (float) t);
		}
		return out;
	}
}
