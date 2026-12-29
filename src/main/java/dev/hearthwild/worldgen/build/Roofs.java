package dev.hearthwild.worldgen.build;

import dev.hearthwild.block.HwBlocks;
import java.util.ArrayList;
import java.util.List;
import net.minecraft.core.Direction;

/**
 * Pitched roofs made of 45 degree slope blocks. Several gables may overlap; wherever they do, the higher surface wins,
 * which gives correct valleys for wings and dormers.
 */
final class Roofs {
	/** Outer extents including eaves. {@code y} is the level of the lowest course, {@code sill} that of the end walls. */
	private record Gable(int x0, int z0, int x1, int z1, int y, boolean alongX, int verge, String wall, boolean hip, int sill, int eaves) {
		boolean covers(int x, int z) {
			return x >= x0 && x <= x1 && z >= z0 && z <= z1;
		}

		int rise(int x, int z) {
			int a = alongX ? Math.min(z - z0, z1 - z) : Math.min(x - x0, x1 - x);
			int b = alongX ? Math.min(x - x0, x1 - x) : Math.min(z - z0, z1 - z);
			return hip ? Math.min(a, b) : a;
		}

		/** Outside the walls, where the roof only overhangs. */
		boolean overhang(int x, int z) {
			int ex = alongX ? verge : eaves, ez = alongX ? eaves : verge;
			return x < x0 + ex || x > x1 - ex || z < z0 + ez || z > z1 - ez;
		}
	}

	private final Draft d;
	private final String family;
	private final List<Gable> gables = new ArrayList<>();

	Roofs(Draft d, String family) {
		this.d = d;
		this.family = family;
	}

	/**
	 * Adds a gable over walls x0..x1, z0..z1 (outer faces) whose top course is at {@code top}.
	 *
	 * @param eaves overhang along the slopes
	 * @param verge overhang beyond the gable ends
	 */
	Roofs gable(int x0, int z0, int x1, int z1, int top, boolean alongX, int eaves, int verge, String wall) {
		int ex = alongX ? verge : eaves, ez = alongX ? eaves : verge;
		gables.add(new Gable(x0 - ex, z0 - ez, x1 + ex, z1 + ez, top + 1 - eaves, alongX, verge, wall, false, top + 2 - eaves, eaves));
		return this;
	}

	/** A small gable standing on the slope of a larger one, its front wall starting at {@code sill}. */
	Roofs dormer(int x0, int z0, int x1, int z1, int top, int sill, String wall) {
		gables.add(new Gable(x0 - 1, z0 - 1, x1 + 1, z1 + 1, top, false, 1, wall, false, sill, 1));
		return this;
	}

	Roofs hip(int x0, int z0, int x1, int z1, int top, int eaves) {
		boolean alongX = x1 - x0 >= z1 - z0;
		gables.add(new Gable(x0 - eaves, z0 - eaves, x1 + eaves, z1 + eaves, top + 1 - eaves, alongX, eaves, null, true, top, eaves));
		return this;
	}

	private String family(int x, int y, int z) {
		String aged = switch (family) {
			case "terracotta_roof", "thatch" -> "mossy_" + family;
			case "shingle_roof" -> "weathered_shingle_roof";
			default -> family;
		};
		return aged.equals(family) || Mat.smooth(77, d.wx(x, z) / 3.1, d.wy(y) / 3.1, d.wz(x, z) / 3.1) < 0.6 || !HwBlocks.has(aged + "_slope") ? family : aged;
	}

	/** Highest roof surface over a column, or a very low value outside the roof. */
	int top(int x, int z) {
		int best = -999;
		for (Gable g : gables) {
			if (g.covers(x, z)) {
				best = Math.max(best, g.y + g.rise(x, z));
			}
		}
		return best;
	}

	/** Builds everything. {@code from} is the lowest attic level to clear, or a large number to leave the inside alone. */
	void build(int from) {
		int x0 = 999, z0 = 999, x1 = -999, z1 = -999;
		for (Gable g : gables) {
			x0 = Math.min(x0, g.x0);
			z0 = Math.min(z0, g.z0);
			x1 = Math.max(x1, g.x1);
			z1 = Math.max(z1, g.z1);
		}
		for (int x = x0; x <= x1; x++) {
			for (int z = z0; z <= z1; z++) {
				Gable best = null;
				int h = -999;
				for (Gable g : gables) {
					if (g.covers(x, z) && g.y + g.rise(x, z) > h) {
						best = g;
						h = g.y + g.rise(x, z);
					}
				}
				if (best == null) {
					continue;
				}
				for (int y = from; y < h; y++) {
					if (d.open(x, y, z) && inner(best, x, z)) {
						d.set(x, y, z, Draft.AIR);
					}
				}
				gableWall(best, x, z, h);
				surface(best, x, h, z);
				if (best.overhang(x, z)) {
					under(best, x, z, h);
				}
			}
		}
	}

	/** Eaves and verges of one gable shade the slope of another; that slope still has to be closed. */
	private void under(Gable upper, int x, int z, int h) {
		Gable next = null;
		int y = -999;
		for (Gable g : gables) {
			if (g != upper && g.covers(x, z) && g.y + g.rise(x, z) > y) {
				next = g;
				y = g.y + g.rise(x, z);
			}
		}
		if (next != null && y < h) {
			surface(next, x, y, z);
		}
	}

	private static boolean inner(Gable g, int x, int z) {
		return g.alongX ? x >= g.x0 + g.verge && x <= g.x1 - g.verge : z >= g.z0 + g.verge && z <= g.z1 - g.verge;
	}

	private void gableWall(Gable g, int x, int z, int h) {
		if (g.wall == null) {
			return;
		}
		boolean end = g.alongX ? x == g.x0 + g.verge || x == g.x1 - g.verge : z == g.z0 + g.verge || z == g.z1 - g.verge;
		if (end) {
			Mat m = Draft.mat(g.wall);
			for (int y = g.sill; y < h; y++) {
				if (d.open(x, y, z)) {
					d.set(x, y, z, m);
				}
			}
		}
	}

	private void surface(Gable g, int x, int h, int z) {
		String f = family(x, h, z);
		int l = x - g.x0, r = g.x1 - x, n = z - g.z0, s = g.z1 - z;
		int across = g.alongX ? Math.min(n, s) : Math.min(l, r);
		int along = g.alongX ? Math.min(l, r) : Math.min(n, s);
		Direction face;
		if (g.hip && along < across) {
			face = g.alongX ? l < r ? Draft.W : Draft.E : n < s ? Draft.N : Draft.S;
		} else if (g.alongX ? n == s : l == r) {
			d.set(x, h, z, f + "_ridge[axis=" + (g.alongX ? "x" : "z") + "]");
			return;
		} else {
			face = g.alongX ? n < s ? Draft.N : Draft.S : l < r ? Draft.W : Draft.E;
		}
		d.set(x, h, z, f + "_slope", face);
	}
}
