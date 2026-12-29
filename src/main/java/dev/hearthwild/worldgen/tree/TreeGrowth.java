package dev.hearthwild.worldgen.tree;

import dev.hearthwild.block.HangingBlock;
import dev.hearthwild.block.HwBlocks;
import dev.hearthwild.landscape.Rng;
import dev.hearthwild.worldgen.tree.Species.Blocks;
import net.minecraft.core.Direction;
import net.minecraft.world.level.block.LeavesBlock;
import net.minecraft.world.level.block.PipeBlock;
import net.minecraft.world.level.block.RotatedPillarBlock;
import net.minecraft.world.level.block.VineBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.HorizontalDirectionalBlock;

/** Grows a tree from its species' habit: trunk path, forking limbs, then foliage around the tips. */
public final class TreeGrowth {
	private static final ThreadLocal<TreeVolume> VOLUME = ThreadLocal.withInitial(TreeVolume::new);
	private static final Direction[] FLAT = {Direction.NORTH, Direction.EAST, Direction.SOUTH, Direction.WEST};

	/** Block access for the finished tree. */
	public interface Sink {
		/** Whether wood may replace what is there. */
		boolean wood(int x, int y, int z, BlockState s);

		boolean leaf(int x, int y, int z, BlockState s);

		boolean free(int x, int y, int z);

		boolean solid(int x, int y, int z);
	}

	/** Environmental dressing of a tree. */
	public record Dress(double ivy, double moss, double lianas, boolean roots) {
		public static final Dress NONE = new Dress(0, 0, 0, false);
	}

	private final TreeVolume v;
	private final Rng rng;
	private final Species sp;
	private final double vigour;
	private double tipX, tipZ;

	private TreeGrowth(Species sp, Rng rng, double vigour) {
		this.v = VOLUME.get();
		this.v.clear();
		this.sp = sp;
		this.rng = rng;
		this.vigour = vigour;
	}

	/**
	 * @param vigour 0..1, small to large
	 * @param x trunk position; {@code y} is the first free block above the ground
	 */
	public static void grow(Species sp, long seed, double vigour, int x, int y, int z, Dress dress, Sink sink) {
		TreeGrowth t = new TreeGrowth(sp, new Rng(seed), vigour);
		t.shape();
		t.emit(x, y, z, dress, sink);
	}

	private void shape() {
		double h = sp.minHeight + (sp.maxHeight - sp.minHeight) * vigour;
		switch (sp.habit) {
			case BROAD -> broad(h);
			case SPREADING -> spreading(h);
			case SLENDER -> slender(h);
			case SCOTS -> scots(h);
			case CONIFER -> conifer(h);
			case WEEPING -> weeping(h);
			case EMERGENT -> emergent(h);
			case PALM -> palm(h);
			case COLUMN -> column(h);
			case SWAMP -> swamp(h);
			case UMBRELLA -> umbrella(h);
			case ELDER -> elder(h);
		}
	}

	// ------------------------------------------------------------------ building blocks

	/** A trunk that wanders slightly; returns its axis as x,z offsets per block of height. */
	private double[][] trunk(double from, double h, double r0, double r1, double lean, double wobble) {
		int n = (int) Math.ceil(h) + 1;
		double[][] path = new double[n][2];
		double a = rng.range(0, Math.PI * 2);
		double p1 = rng.range(0, 6.28), p2 = rng.range(0, 6.28);
		for (int i = 0; i < n; i++) {
			double t = i / h;
			double bend = lean * t * t * h;
			path[i][0] = Math.cos(a) * bend + wobble * t * Math.sin(p1 + t * 5.2);
			path[i][1] = Math.sin(a) * bend + wobble * t * Math.sin(p2 + t * 4.6);
		}
		for (int i = 0; i + 1 < n; i++) {
			double t = i / h;
			v.trunk(path[i][0], from + i, path[i][1], path[i + 1][0], from + i + 1, path[i + 1][1], r0 + (r1 - r0) * t, r0 + (r1 - r0) * (i + 1) / h);
		}
		tipX = path[n - 1][0];
		tipZ = path[n - 1][1];
		return path;
	}

	/** Flared roots reaching into the ground. */
	private void roots(int count, double length, double rise, double r) {
		double a0 = rng.range(0, 6.28);
		for (int i = 0; i < count; i++) {
			double a = a0 + i * Math.PI * 2 / count + rng.range(-0.3, 0.3);
			double l = length * rng.range(0.7, 1.15);
			double c = Math.cos(a), s = Math.sin(a);
			double k = r > 2 ? 0.62 : 0.3;
			v.trunk(c * r, rise, s * r, c * (r + l * k), rise * 0.25, s * (r + l * k), 0.5, 0.5);
			v.limb(c * (r + l * k), rise * 0.25, s * (r + l * k), c * (r + l), -1.4, s * (r + l), TreeVolume.LIMB);
		}
	}

	private interface Tip {
		void at(double x, double y, double z, double size);
	}

	/** A limb that tapers from log to branch to twig and forks on the way. */
	private void limb(double x, double y, double z, double yaw, double pitch, double len, double thick, int forks, double droop, Tip tip) {
		double px = x, py = y, pz = z;
		int parts = Math.max(2, (int) Math.round(len / 2.2));
		double step = len / parts;
		for (int i = 1; i <= parts; i++) {
			double t = i / (double) parts;
			yaw += rng.range(-0.28, 0.28);
			pitch += rng.range(-0.12, 0.14) - droop * step * 0.1;
			double c = Math.cos(pitch);
			double nx = px + Math.cos(yaw) * c * step, ny = py + Math.sin(pitch) * step, nz = pz + Math.sin(yaw) * c * step;
			double w = thick * (1 - 0.62 * t);
			v.limb(px, py, pz, nx, ny, nz, w > 0.72 ? TreeVolume.LOG : w > 0.34 ? TreeVolume.LIMB : TreeVolume.TWIG);
			px = nx;
			py = ny;
			pz = nz;
			if (forks > 0 && i < parts && rng.chance(0.62)) {
				double side = rng.chance(0.5) ? 1 : -1;
				limb(px, py, pz, yaw + side * rng.range(0.55, 1.05), pitch + rng.range(-0.05, 0.4), len * (1 - t) * 0.6 + 1.6, w * 0.7, forks - 1, droop, tip);
			}
		}
		if (tip != null) {
			tip.at(px, py, pz, thick);
		}
	}

	private void leaves(double x, double y, double z, double rx, double ry, double ragged) {
		v.blob(x, y, z, rx, ry, rng, ragged, sp.blocks().alt() == sp.blocks().leaves() ? 0 : 0.18);
	}

	// ------------------------------------------------------------------ habits

	private void broad(double h) {
		double r = vigour > 0.66 ? 0.95 : 0.5;
		double[][] p = trunk(-1, h * 0.86 + 1, r, 0.4, 0.05, 0.9);
		roots(rng.range(3, 5), 1.6 + vigour, 0.6, r);
		double bottom = h * sp.clear;
		int limbs = 5 + (int) (h * 0.32);
		double yaw = rng.range(0, 6.28);
		for (int i = 0; i < limbs; i++) {
			double t = i / (double) (limbs - 1);
			double y = bottom + (h * 0.84 - bottom) * t;
			yaw += 2.4 + rng.range(-0.35, 0.35);
			// Widest a third of the way up the crown.
			double reach = sp.crown * (0.55 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.85))) * rng.range(0.75, 1.1) * (0.7 + 0.4 * vigour);
			int k = (int) Math.min(p.length - 1, y + 1);
			limb(p[k][0], y, p[k][1], yaw, 0.35 + 0.45 * t, reach, 0.72 - 0.3 * t, 1, 0, (x, yy, z, s) -> leaves(x, yy + 0.4, z, rng.range(2.1, 3.0) + vigour * 0.5, rng.range(1.5, 2.1), 0.55));
		}
		leaves(tipX, h - 1.2, tipZ, 2.9 + vigour, 2.5, 0.5);
		leaves(tipX * 0.5, h * 0.72, tipZ * 0.5, sp.crown * 0.62, h * 0.14 + 1, 0.8);
	}

	private void spreading(double h) {
		double r = vigour > 0.6 || sp == Species.OLD_OAK ? 1.0 : 0.5;
		double fork = Math.max(1.6, h * sp.clear);
		double[][] p = trunk(-1, fork + 1, r + 0.1, r, 0.14, 0.5);
		roots(rng.range(3, 6), 1.8 + 1.4 * vigour, 0.8, r);
		int n = p.length - 1;
		int limbs = rng.range(4, 6) + (sp == Species.OLD_OAK ? 2 : 0);
		double yaw = rng.range(0, 6.28);
		boolean dead = sp.blocks().leaves() == null;
		for (int i = 0; i < limbs; i++) {
			yaw += Math.PI * 2 / limbs + rng.range(-0.3, 0.3);
			double pitch = i == 0 ? 1.2 : rng.range(0.32, 0.85);
			double len = (i == 0 ? h - fork - 1 : sp.crown * rng.range(0.85, 1.25)) * (0.72 + 0.4 * vigour);
			limb(p[n][0], fork, p[n][1], yaw, pitch, len, r > 0.6 ? 1.25 : 0.95, 2, 0.08,
				dead ? null : (x, y, z, s) -> leaves(x, y + 0.5, z, 1.7 + s * 1.5, 1.2 + s * 0.8, 0.55));
		}
		if (!dead) {
			leaves(p[n][0], fork + (h - fork) * 0.66, p[n][1], sp.crown * 0.6, (h - fork) * 0.32, 0.85);
		}
	}

	private void slender(double h) {
		double[][] p = trunk(-1, h, 0.45, 0.4, 0.05, 0.7);
		double yaw = rng.range(0, 6.28);
		double bottom = h * sp.clear;
		for (double y = bottom; y < h - 1; y += rng.range(1.0, 1.7)) {
			yaw += 2.4 + rng.range(-0.3, 0.3);
			double t = (y - bottom) / (h - bottom);
			double reach = sp.crown * (0.5 + 0.7 * Math.sin(Math.PI * (0.18 + 0.78 * t)));
			int k = (int) Math.min(p.length - 1, y + 1);
			limb(p[k][0], y, p[k][1], yaw, 0.6, reach, 0.33, 0, 0, (x, yy, z, s) -> leaves(x, yy, z, 1.7, 1.3, 0.6));
		}
		leaves(tipX, h - 0.6, tipZ, 1.8, 2.4, 0.5);
	}

	private void scots(double h) {
		double r = vigour > 0.5 ? 0.9 : 0.5;
		double[][] p = trunk(-1, h, r, 0.4, 0.07, 1.5);
		roots(3, 1.8, 0.5, r);
		double yaw = rng.range(0, 6.28);
		// A few dead snags below the crown.
		for (int i = 0; i < 4; i++) {
			double y = h * rng.range(0.28, sp.clear);
			int k = (int) Math.min(p.length - 1, y + 1);
			limb(p[k][0], y, p[k][1], rng.range(0, 6.28), 0.1, rng.range(1.2, 2.6), 0.3, 0, 0, null);
		}
		int limbs = 6 + (int) (3 * vigour);
		for (int i = 0; i < limbs; i++) {
			double t = i / (double) limbs;
			double y = h * (sp.clear + (0.96 - sp.clear) * t);
			yaw += 2.4 + rng.range(-0.4, 0.4);
			int k = (int) Math.min(p.length - 1, y + 1);
			limb(p[k][0], y, p[k][1], yaw, 0.25 + 0.4 * t, sp.crown * (1.05 - 0.55 * t) * rng.range(0.75, 1.1), 0.62, 1, -0.1, (x, yy, z, s) -> leaves(x, yy + 0.6, z, rng.range(1.9, 2.6), 1.15, 0.6));
		}
		leaves(tipX, h, tipZ, 2.7, 1.5, 0.5);
	}

	private void conifer(double h) {
		double r = h > 27 ? 1.05 : 0.5;
		double[][] p = trunk(-1, h, r, 0.35, 0.015, 0.2);
		if (h > 20) {
			roots(4, 1.8, 0.6, r);
		}
		double bottom = Math.max(1.4, h * sp.clear);
		double phase = rng.range(0, 6.28);
		double y = bottom;
		boolean sparse = sp == Species.LARCH;
		while (y < h - 1.5) {
			double t = (y - bottom) / (h - bottom);
			double reach = (sp.crown * Math.pow(1 - t, 0.82) + 0.7) * (0.82 + 0.3 * vigour) * rng.range(0.86, 1.1);
			int k = (int) Math.min(p.length - 1, y + 1);
			int arms = Math.max(4, (int) Math.round(3.5 + reach * 0.9));
			phase += 0.7;
			for (int i = 0; i < arms; i++) {
				double a = phase + i * Math.PI * 2 / arms + rng.range(-0.18, 0.18);
				double l = reach * rng.range(0.78, 1.12);
				double cx = Math.cos(a), cz = Math.sin(a);
				double drop = l * 0.24;
				if (l > 2) {
					v.limb(p[k][0], y, p[k][1], p[k][0] + cx * (l - 1), y - drop * 0.6, p[k][1] + cz * (l - 1), TreeVolume.TWIG);
				}
				// Each bough is a flat spray that hangs a little at its end.
				for (double q = 0.4; q <= l; q += 0.7) {
					double width = 0.45 + 0.95 * Math.sin(Math.PI * Math.min(1, 0.18 + 0.72 * q / l));
					for (double w = -width; w <= width + 0.01; w += 0.8) {
						if (sparse && rng.chance(0.24)) {
							continue;
						}
						double lx = p[k][0] + cx * q - cz * w, lz = p[k][1] + cz * q + cx * w;
						int ly = TreeVolume.round(y - drop * (q / l) * (q / l) + 0.2);
						v.leaf(TreeVolume.round(lx), ly, TreeVolume.round(lz), (int) (1 + Math.min(q, l - q + 1)), false);
						if (q > l - 1.2 && rng.chance(0.4)) {
							v.leaf(TreeVolume.round(lx), ly - 1, TreeVolume.round(lz), 3, false);
						}
					}
				}
			}
			y += Math.max(1.15, 1.95 - 0.5 * t);
		}
		for (int i = -1; i <= 2; i++) {
			int yy = TreeVolume.round(h - 1) + i;
			v.leaf(TreeVolume.round(tipX), yy, TreeVolume.round(tipZ), 1 + Math.max(0, i), false);
			if (i < 1) {
				for (Direction d : FLAT) {
					v.leaf(TreeVolume.round(tipX) + d.getStepX(), yy, TreeVolume.round(tipZ) + d.getStepZ(), 2, false);
				}
			}
		}
	}

	private void weeping(double h) {
		double r = vigour > 0.4 ? 1.0 : 0.5;
		double fork = h * sp.clear;
		double[][] p = trunk(-1, fork + 1, r + 0.1, r, 0.16, 0.4);
		roots(5, 2.2, 0.7, r);
		int n = p.length - 1;
		int limbs = 6;
		double yaw = rng.range(0, 6.28);
		for (int i = 0; i < limbs; i++) {
			yaw += Math.PI * 2 / limbs + rng.range(-0.25, 0.25);
			limb(p[n][0], fork, p[n][1], yaw, 0.95, sp.crown * rng.range(0.95, 1.25), 1.0, 1, 0.55, (x, y, z, s) -> leaves(x, y, z, 2.5, 1.5, 0.5));
		}
		leaves(p[n][0], h - 1.6, p[n][1], sp.crown * 0.72, 2.6, 0.6);
	}

	private void emergent(double h) {
		double[][] p = trunk(-1, h * 0.9, 1.55, 0.95, 0.04, 1.2);
		// Buttresses: thin walls that sweep up the trunk.
		double a0 = rng.range(0, 6.28);
		for (int i = 0; i < 5; i++) {
			double a = a0 + i * Math.PI * 2 / 5 + rng.range(-0.2, 0.2);
			for (double q = 1; q < 5; q += 0.5) {
				double top = 7.5 * Math.pow(1 - (q - 1) / 4.4, 1.7);
				for (double y = -2; y <= top; y++) {
					v.log(TreeVolume.round(Math.cos(a) * q), TreeVolume.round(y), TreeVolume.round(Math.sin(a) * q), Direction.Axis.Y);
				}
			}
		}
		double yaw = rng.range(0, 6.28);
		for (int tier = 0; tier < 3; tier++) {
			double y = h * (0.66 + 0.12 * tier);
			int arms = 4;
			double reach = sp.crown * (0.95 - 0.16 * tier) * (0.8 + 0.25 * vigour);
			int k = (int) Math.min(p.length - 1, y + 1);
			for (int i = 0; i < arms; i++) {
				yaw += Math.PI * 2 / arms + rng.range(-0.3, 0.3);
				limb(p[k][0], y, p[k][1], yaw, 0.5, reach * rng.range(0.8, 1.05), 1.15, 2, 0.12, (x, yy, z, s) -> leaves(x, yy + 0.6, z, 2.9 + s, 1.5, 0.55));
			}
			yaw += 0.6;
		}
		leaves(tipX, h * 0.92, tipZ, 4.2, 2.2, 0.55);
	}

	private void palm(double h) {
		double a = rng.range(0, 6.28);
		double lean = rng.range(0.6, 3.6) * h / 11;
		double px = 0, pz = 0;
		for (int i = -1; i <= h; i++) {
			double t = Math.max(0, i / h);
			double x = Math.cos(a) * lean * Math.pow(t, 1.7), z = Math.sin(a) * lean * Math.pow(t, 1.7);
			v.trunk(px, i, pz, x, i, z, 0.4, 0.4);
			px = x;
			pz = z;
		}
		tipX = px;
		tipZ = pz;
	}

	private void column(double h) {
		trunk(-1, h, 0.4, 0.35, 0.01, 0.1);
		for (int y = 1; y <= h + 1; y++) {
			double t = (y - 1) / h;
			double r = sp.crown * (0.75 + 0.35 * vigour) * Math.min(1, 0.55 + 2.4 * t) * Math.pow(Math.max(0, 1.06 - t), 0.55);
			for (int z = -2; z <= 2; z++) {
				for (int x = -2; x <= 2; x++) {
					if (x * x + z * z <= r * r + rng.range(-0.4, 0.4)) {
						v.leaf(x, y, z, Math.abs(x) + Math.abs(z), false);
					}
				}
			}
		}
	}

	private void swamp(double h) {
		// The base swells where it stands in water.
		trunk(-3, h, 0.95, 0.4, 0.03, 0.6);
		for (int y = -4; y < 4; y++) {
			double r = 2.5 * Math.pow(1 - (y + 4) / 9.0, 1.4) + 0.4;
			v.trunk(0, y, 0, 0, y, 0, r, r);
		}
		roots(6, 2.4, 0.8, 1.2);
		double yaw = rng.range(0, 6.28);
		int limbs = 8;
		for (int i = 0; i < limbs; i++) {
			double t = i / (double) limbs;
			double y = h * (sp.clear + (0.95 - sp.clear) * t);
			yaw += 2.4 + rng.range(-0.3, 0.3);
			limb(0, y, 0, yaw, 0.12 + 0.3 * t, sp.crown * (1.1 - 0.5 * t) * rng.range(0.8, 1.1), 0.6, 1, 0, (x, yy, z, s) -> leaves(x, yy + 0.4, z, 2.5, 1.0, 0.6));
		}
		leaves(tipX, h, tipZ, 3, 1.4, 0.55);
	}

	private void umbrella(double h) {
		double fork = h * sp.clear;
		double[][] p = trunk(-1, fork + 1, 0.5, 0.45, 0.3, 0.6);
		int n = p.length - 1;
		int limbs = rng.range(3, 5);
		double yaw = rng.range(0, 6.28);
		for (int i = 0; i < limbs; i++) {
			yaw += Math.PI * 2 / limbs + rng.range(-0.4, 0.4);
			double len = (h - fork) * 1.25;
			limb(p[n][0], fork, p[n][1], yaw, 0.8, len, 0.95, 1, 0.12, (x, y, z, s) -> leaves(x, h - rng.range(0, 1.2), z, 3.0, 0.95, 0.4));
		}
		leaves(p[n][0], h, p[n][1], sp.crown * 0.75, 1.0, 0.5);
	}

	private void elder(double h) {
		double[][] p = trunk(-3, h * 0.5, 3.9, 2.5, 0.05, 1.0);
		roots(9, 6.5, 3.2, 3.2);
		int n = p.length - 1;
		double y0 = h * 0.5 - 3;
		double yaw = rng.range(0, 6.28);
		for (int i = 0; i < 9; i++) {
			yaw += 2.4 + rng.range(-0.25, 0.25);
			double t = i / 9.0;
			double y = y0 * (0.62 + 0.38 * t);
			double pitch = 0.28 + 0.75 * t;
			limb(p[n][0], y, p[n][1], yaw, pitch, 13.5 * rng.range(0.85, 1.05), 2.0, 2, 0.05, (x, yy, z, s) -> leaves(x, yy + 0.6, z, 2.5 + s * 0.9, 1.7 + s * 0.3, 0.55));
		}
		limb(p[n][0], y0, p[n][1], yaw, 1.4, h * 0.4, 2.2, 2, 0, (x, yy, z, s) -> leaves(x, yy, z, 4, 3, 0.55));
		leaves(p[n][0], h * 0.72, p[n][1], 8.5, 5.5, 0.95);
	}

	// ------------------------------------------------------------------ output

	private void emit(int ox, int oy, int oz, Dress dress, Sink out) {
		Blocks b = sp.blocks();
		for (int pass = 0; pass < 2; pass++) {
			for (int h = v.minY; h <= v.maxY; h++) {
				int y = h - TreeVolume.LOW;
				for (int z = -TreeVolume.R; z <= TreeVolume.R; z++) {
					for (int x = -TreeVolume.R; x <= TreeVolume.R; x++) {
						int i = TreeVolume.index(x, y, z);
						byte k = v.kind[i];
						if (k == TreeVolume.NONE || (k > TreeVolume.LEAF_ALT) != (pass == 0)) {
							continue;
						}
						if (pass == 1) {
							BlockState s = k == TreeVolume.LEAF ? b.leaves() : b.alt();
							if (s != null) {
								out.leaf(ox + x, oy + y, oz + z, s.setValue(LeavesBlock.DISTANCE, (int) v.data[i]));
							}
						} else if (k == TreeVolume.LOG) {
							Direction.Axis axis = Direction.Axis.VALUES[v.data[i]];
							int ax = axis == Direction.Axis.X ? 1 : 0, ay = axis == Direction.Axis.Y ? 1 : 0, az = 1 - ax - ay;
							// Bark all round wherever a cut end would otherwise show.
							boolean open = v.at(x + ax, y + ay, z + az) != TreeVolume.LOG || v.at(x - ax, y - ay, z - az) != TreeVolume.LOG;
							BlockState s = open ? b.wood() : b.log();
							out.wood(ox + x, oy + y, oz + z, s.hasProperty(RotatedPillarBlock.AXIS) ? s.setValue(RotatedPillarBlock.AXIS, axis) : s);
						} else {
							BlockState s = k == TreeVolume.LIMB ? b.limb() : b.twig();
							for (Direction d : Direction.values()) {
								if ((v.data[i] & 1 << d.ordinal()) != 0) {
									s = s.setValue(PipeBlock.PROPERTY_BY_DIRECTION.get(d), true);
								}
							}
							out.wood(ox + x, oy + y, oz + z, s);
						}
					}
				}
			}
		}
		if (sp.habit == Species.Habit.PALM) {
			fronds(ox + TreeVolume.round(tipX), oy + TreeVolume.round(sp.minHeight + (sp.maxHeight - sp.minHeight) * vigour), oz + TreeVolume.round(tipZ), out);
		}
		hang(ox, oy, oz, dress, out);
		climb(ox, oy, oz, dress, out);
		if (dress.roots) {
			surfaceRoots(ox, oy, oz, out);
		}
	}

	private void fronds(int x, int y, int z, Sink out) {
		BlockState core = HwBlocks.state("palm_fronds").setValue(LeavesBlock.DISTANCE, 1);
		BlockState tip = HwBlocks.state("palm_frond_tip");
		out.leaf(x, y + 1, z, core);
		for (Direction d : FLAT) {
			int dx = d.getStepX(), dz = d.getStepZ();
			out.leaf(x + dx, y + 1, z + dz, core.setValue(LeavesBlock.DISTANCE, 2));
			out.leaf(x + 2 * dx, y + 1, z + 2 * dz, core.setValue(LeavesBlock.DISTANCE, 3));
			out.leaf(x + 3 * dx, y, z + 3 * dz, tip.setValue(HorizontalDirectionalBlock.FACING, d));
			Direction e = d.getClockWise();
			int ex = dx + e.getStepX(), ez = dz + e.getStepZ();
			out.leaf(x + ex, y + 1, z + ez, core.setValue(LeavesBlock.DISTANCE, 3));
			out.leaf(x + ex + dx, y, z + ez + dz, tip.setValue(HorizontalDirectionalBlock.FACING, d));
			if (rng.chance(0.5)) {
				out.leaf(x + dx, y, z + dz, tip.setValue(HorizontalDirectionalBlock.FACING, d));
			}
		}
	}

	/** Willow strands, hanging moss and lianas below the crown. */
	private void hang(int ox, int oy, int oz, Dress dress, Sink out) {
		boolean willow = sp.habit == Species.Habit.WEEPING;
		if (!willow && dress.moss <= 0 && dress.lianas <= 0) {
			return;
		}
		BlockState strands = HwBlocks.state(willow ? "willow_strands" : dress.lianas > 0 ? "lianas" : "hanging_moss");
		double chance = willow ? 0.55 : Math.max(dress.moss, dress.lianas);
		for (int z = -TreeVolume.R; z <= TreeVolume.R; z++) {
			for (int x = -TreeVolume.R; x <= TreeVolume.R; x++) {
				if (!rng.chance(chance)) {
					continue;
				}
				for (int y = 2; y < v.maxY - TreeVolume.LOW; y++) {
					byte k = v.at(x, y, z);
					if (k == TreeVolume.NONE || k > TreeVolume.LEAF_ALT && dress.lianas <= 0) {
						continue;
					}
					if (v.at(x, y - 1, z) != TreeVolume.NONE) {
						continue;
					}
					double edge = Math.hypot(x, z) / sp.crown;
					int len = willow ? (int) (1 + rng.range(1.5, 5.5) * Math.min(1.1, edge)) : dress.lianas > 0 ? rng.range(3, 12) : rng.range(1, 4);
					int n = 0;
					while (n < len && out.free(ox + x, oy + y - 1 - n, oz + z) && y - 1 - n > 0) {
						n++;
					}
					for (int i = 0; i < n; i++) {
						out.leaf(ox + x, oy + y - 1 - i, oz + z, strands.setValue(HangingBlock.TIP, i == n - 1));
					}
					break;
				}
			}
		}
	}

	private void climb(int ox, int oy, int oz, Dress dress, Sink out) {
		if (!rng.chance(dress.ivy)) {
			return;
		}
		BlockState ivy = HwBlocks.state(sp.name().startsWith("MAPLE") ? "autumn_creeper" : "ivy");
		int top = rng.range(3, 9);
		for (int z = -4; z <= 4; z++) {
			for (int x = -4; x <= 4; x++) {
				for (int y = 0; y < top; y++) {
					if (v.at(x, y, z) != TreeVolume.NONE || !rng.chance(0.75 - 0.6 * y / top)) {
						continue;
					}
					BlockState s = ivy;
					boolean any = false;
					for (Direction d : FLAT) {
						if (v.at(x + d.getStepX(), y, z + d.getStepZ()) == TreeVolume.LOG) {
							s = s.setValue(VineBlock.getPropertyForFace(d), true);
							any = true;
						}
					}
					if (any) {
						out.leaf(ox + x, oy + y, oz + z, s);
					}
				}
			}
		}
	}

	private void surfaceRoots(int ox, int oy, int oz, Sink out) {
		BlockState root = HwBlocks.state("surface_roots");
		for (int i = 0; i < 10; i++) {
			double a = rng.range(0, 6.28), d = rng.range(1.4, 3.8);
			int x = ox + TreeVolume.round(Math.cos(a) * d), z = oz + TreeVolume.round(Math.sin(a) * d);
			for (int y = oy + 1; y > oy - 3; y--) {
				if (out.free(x, y, z) && out.solid(x, y - 1, z)) {
					out.leaf(x, y, z, root);
					break;
				}
			}
		}
	}
}
