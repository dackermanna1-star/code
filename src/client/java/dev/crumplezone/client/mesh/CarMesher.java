package dev.crumplezone.client.mesh;

import dev.crumplezone.physics.Lattice;
import dev.crumplezone.vehicle.BodyShape;
import dev.crumplezone.vehicle.Fragile;
import dev.crumplezone.vehicle.VehicleSpec;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

/** Builds the visible car: body panels, glass, lights, interior, engine and underside. */
public final class CarMesher {
	private static final double GAP = 0.0045;
	private static final int WHITE = 0xFFFFFF;
	private static final int PAINTED = 0x01FFFFFF;

	private final VehicleSpec s;
	private final BodyShape shape;
	private final Lattice lattice;
	private final Style style;
	private final double detail;
	private final MeshData m = new MeshData();
	private final Map<Long, Integer> normals = new HashMap<>();
	private final int body;
	private final int hood;
	private final int trunk;
	private final int bumperF;
	private final int bumperR;
	private final boolean gate;

	/** What a cell of a sheet turns into; null means a hole. */
	private record Cell(int part, int tile, int tint, byte kind, int fragile, double u0, double v0, double u1, double v1) {
	}

	private interface Surface {
		void at(double u, double v, double[] out);
	}

	private interface Painter {
		Cell at(double u, double v, double[] p);
	}

	private CarMesher(VehicleSpec s, BodyShape shape, Lattice lattice, double detail) {
		this.s = s;
		this.shape = shape;
		this.lattice = lattice;
		this.detail = detail;
		this.style = Style.of(s);
		body = 0;
		hood = Math.max(0, lattice.partIndex("hood"));
		trunk = lattice.partIndex("trunk");
		bumperF = lattice.partIndex("bumper_f");
		bumperR = lattice.partIndex("bumper_r");
		gate = s.layout == VehicleSpec.Layout.HATCH || s.layout == VehicleSpec.Layout.VAN;
	}

	/** @param detail 1 for full quality, larger numbers for coarser meshes */
	public static MeshData build(VehicleSpec spec, BodyShape shape, Lattice lattice, double detail) {
		CarMesher c = new CarMesher(spec, shape, lattice, detail);
		c.run();
		return c.m;
	}

	private void run() {
		band();
		if (s.bed()) {
			hoodLid();
			bed();
		} else {
			hoodLid();
			rearLid();
		}
		glasshouse();
		arches();
		underside();
		interior();
		engine();
		details();
	}

	// ------------------------------------------------------------------ helpers

	private static Cell paint(int part) {
		return new Cell(part, Material.PAINT, PAINTED, MeshData.PLAIN, -1, Double.NaN, 0, 0, 0);
	}

	private static Cell flat(int part, int tile, int rgb) {
		return new Cell(part, tile, rgb, MeshData.PLAIN, -1, Double.NaN, 0, 0, 0);
	}

	private static Cell mapped(int part, int tile, int tint, byte kind, int fragile, double u0, double v0, double u1, double v1) {
		return new Cell(part, tile, tint, kind, fragile, u0, v0, u1, v1);
	}

	/** Mirrors part names and fragile ids for the right-hand side. */
	private int mirrorPart(int part) {
		String n = lattice.parts.get(part).name();
		return switch (n) {
			case "door_fl" -> lattice.partIndex("door_fr");
			case "door_rl" -> lattice.partIndex("door_rr");
			default -> part;
		};
	}

	private static int mirrorFragile(int f) {
		return f >= Fragile.FRONT_LEFT ? f + 1 : f;
	}

	private int normalId(double x, double y, double z, int part, int group) {
		if (group == 0) {
			return m.normals;
		}
		long k = Math.round(x * 2000) & 0xFFFF;
		k = k << 16 | Math.round(y * 2000) & 0xFFFF;
		k = k << 16 | Math.round(z * 2000) & 0xFFFF;
		k = k * 1000003 + part * 37L + group;
		return normals.computeIfAbsent(k, q -> m.normals);
	}

	private int vert(double x, double y, double z, double u, double v, int tint, int part, int group) {
		return m.vert(x, y, z, u, v, tint, part, normalId(x, y, z, part, group));
	}

	/** Turns a parametric surface into quads. Mirrored copies get flipped winding. */
	private void sheet(double[] us, double[] vs, Surface f, Painter painter, int group, boolean flip, boolean mirror) {
		sheet(us, vs, f, painter, group, flip, mirror, null);
	}

	private void sheet(double[] us, double[] vs, Surface f, Painter painter, int group, boolean flip, boolean mirror, double[][][] grid) {
		int nu = us.length;
		int nv = vs.length;
		double[][][] p = grid;
		if (p == null) {
			p = new double[nu][nv][3];
			for (int i = 0; i < nu; i++) {
				for (int j = 0; j < nv; j++) {
					f.at(us[i], vs[j], p[i][j]);
				}
			}
		}
		Map<Long, Integer> made = new HashMap<>();
		double[] c = new double[3];
		for (int i = 0; i + 1 < nu; i++) {
			for (int j = 0; j + 1 < nv; j++) {
				for (int k = 0; k < 3; k++) {
					c[k] = (p[i][j][k] + p[i + 1][j][k] + p[i][j + 1][k] + p[i + 1][j + 1][k]) / 4;
				}
				Cell cell = painter.at((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2, c);
				if (cell == null) {
					continue;
				}
				for (int side = 0; side < (mirror ? 2 : 1); side++) {
					int part = side == 0 ? cell.part : mirrorPart(cell.part);
					int[] id = new int[4];
					for (int k = 0; k < 4; k++) {
						int a = i + (k == 1 || k == 2 ? 1 : 0);
						int b = j + (k >= 2 ? 1 : 0);
						double x = side == 0 ? p[a][b][0] : -p[a][b][0];
						double y = p[a][b][1];
						double z = p[a][b][2];
						double u;
						double v;
						if (Double.isNaN(cell.u0)) {
							u = Material.u(cell.tile, (z - s.zRear) / (s.zFront - s.zRear));
							v = Material.v(cell.tile, y / 2.6);
						} else {
							u = Material.u(cell.tile, (us[a] - cell.u0) / (cell.u1 - cell.u0));
							v = Material.v(cell.tile, (vs[b] - cell.v0) / (cell.v1 - cell.v0));
						}
						long key = ((long) (a * nv + b) << 12 | cell.tile << 6 | part) * 4 + side * 2 + (cell.kind != 0 ? 1 : 0);
						Integer had = made.get(key);
						if (had == null) {
							had = vert(x, y, z, u, v, cell.tint, part, group);
							made.put(key, had);
						}
						id[k] = had;
					}
					int fr = cell.fragile < 0 ? -1 : side == 0 ? cell.fragile : mirrorFragile(cell.fragile);
					if (flip ^ side == 1) {
						m.quad(id[0], id[3], id[2], id[1], cell.kind, fr);
					} else {
						m.quad(id[0], id[1], id[2], id[3], cell.kind, fr);
					}
				}
			}
		}
	}

	/** Sorted, de-duplicated grid lines with no gap wider than max. Values in {@code hard} are kept exactly. */
	private double[] lines(double lo, double hi, double max, double... hard) {
		TreeSet<Double> set = new TreeSet<>();
		set.add(lo);
		set.add(hi);
		for (double h : hard) {
			if (h > lo + 1e-4 && h < hi - 1e-4) {
				set.add(h);
			}
		}
		List<Double> out = new ArrayList<>();
		Double prev = null;
		for (double d : set) {
			if (prev != null) {
				if (d - prev < 5e-4) {
					continue;
				}
				int n = (int) Math.ceil((d - prev) / (max * detail) - 1e-6);
				for (int i = 1; i < n; i++) {
					out.add(prev + (d - prev) * i / n);
				}
			}
			out.add(d);
			prev = d;
		}
		double[] r = new double[out.size()];
		for (int i = 0; i < r.length; i++) {
			r[i] = out.get(i);
		}
		return r;
	}

	private static double[] both(double... v) {
		double[] r = new double[v.length * 2];
		for (int i = 0; i < v.length; i++) {
			r[i * 2] = v[i] - GAP;
			r[i * 2 + 1] = v[i] + GAP;
		}
		return r;
	}

	private static double[] join(double[]... a) {
		int n = 0;
		for (double[] d : a) {
			n += d.length;
		}
		double[] r = new double[n];
		n = 0;
		for (double[] d : a) {
			System.arraycopy(d, 0, r, n, d.length);
			n += d.length;
		}
		return r;
	}

	private static double mix(double a, double b, double t) {
		return a + (b - a) * t;
	}

	/** Axis-aligned box with optional open bottom, skinned to one part. */
	private void box(int part, double x0, double y0, double z0, double x1, double y1, double z1, int tile, int rgb) {
		double[][] c = {
				{x0, y0, z0}, {x1, y0, z0}, {x1, y0, z1}, {x0, y0, z1},
				{x0, y1, z0}, {x1, y1, z0}, {x1, y1, z1}, {x0, y1, z1}};
		hexa(part, c, tile, rgb);
	}

	/** Box from eight corners: bottom ring then top ring, each counter-clockwise from (x0,z0) seen from below... */
	private void hexa(int part, double[][] c, int tile, int rgb) {
		int[][] f = {{4, 7, 6, 5}, {0, 1, 2, 3}, {3, 2, 6, 7}, {1, 0, 4, 5}, {0, 3, 7, 4}, {2, 1, 5, 6}};
		for (int[] q : f) {
			int[] id = new int[4];
			int n = m.normals;
			for (int k = 0; k < 4; k++) {
				double[] p = c[q[k]];
				id[k] = m.vert(p[0], p[1], p[2], Material.u(tile, k == 1 || k == 2 ? 0.95 : 0.05), Material.v(tile, k >= 2 ? 0.95 : 0.05), rgb, part, n);
			}
			m.quad(id[0], id[1], id[2], id[3], MeshData.PLAIN, -1);
		}
	}

	/** Tube along a polyline. */
	private void tube(int part, double[][] path, double r, int sides, int tile, int rgb, boolean mirror) {
		sides = Math.max(4, (int) Math.round(sides / Math.sqrt(detail)));
		int n = path.length;
		double[][][] g = new double[n][sides + 1][3];
		for (int i = 0; i < n; i++) {
			double[] a = path[Math.max(0, i - 1)];
			double[] b = path[Math.min(n - 1, i + 1)];
			double[] t = norm(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
			double[] ref = Math.abs(t[1]) > 0.9 ? new double[] {1, 0, 0} : new double[] {0, 1, 0};
			double[] e1 = cross(ref, t);
			e1 = norm(e1[0], e1[1], e1[2]);
			double[] e2 = cross(t, e1);
			for (int j = 0; j <= sides; j++) {
				double w = 2 * Math.PI * j / sides;
				double c = Math.cos(w) * r;
				double d = Math.sin(w) * r;
				for (int k = 0; k < 3; k++) {
					g[i][j][k] = path[i][k] + e1[k] * c + e2[k] * d;
				}
			}
		}
		double[] us = new double[n];
		for (int i = 0; i < n; i++) {
			us[i] = i;
		}
		double[] vs = new double[sides + 1];
		for (int i = 0; i <= sides; i++) {
			vs[i] = i;
		}
		Cell cell = mapped(part, tile, rgb, MeshData.PLAIN, -1, 0, 0, Math.max(1, n - 1), sides);
		sheet(us, vs, null, (u, v, p) -> cell, groupSeq++, true, mirror, g);
	}

	private int groupSeq = 100;

	private static double[] norm(double x, double y, double z) {
		double l = Math.sqrt(x * x + y * y + z * z);
		return new double[] {x / l, y / l, z / l};
	}

	private static double[] cross(double[] a, double[] b) {
		return new double[] {a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]};
	}

	// ------------------------------------------------------------------ lower body

	private boolean inDoor(double z, double y) {
		return doorAt(z) >= 0 && y > s.bottom.at(z) + doorSill();
	}

	private double doorSill() {
		return s.bed() || s.panelSides ? 0.07 : 0.085;
	}

	private int doorAt(double z) {
		if (z < s.frontDoorFront && z > s.frontDoorRear) {
			return lattice.partIndex("door_fl");
		}
		if (s.fourDoor && z <= s.frontDoorRear && z > s.rearDoorRear) {
			return lattice.partIndex("door_rl");
		}
		return -1;
	}

	private void band() {
		double len = shape.length;
		double ra = s.archRadius();
		double w = s.halfWidth;
		double af = s.frontAxle;
		double ar = s.rearAxle;
		double sFrontArch = shape.sAtZ(af + ra);
		double sRearArch = shape.sAtZ(ar - ra);
		double sLampIn = shape.sAtX(w * style.lampIn, true);
		double sLampOut = shape.sAtZ(s.zFront - style.lampWrap);
		double sGrille = shape.sAtX(w * style.grille, true);
		double sIntake = shape.sAtX(w * style.intake, true);
		double sTailIn = shape.sAtX(w * style.tailIn, false);
		double sTailOut = shape.sAtZ(s.zRear + style.tailWrap);
		double sPlate = 0.26;
		double sGate = shape.sAtX(w * (s.bed() ? 0.82 : gate ? 0.80 : 0.80), false);
		double sDoorF = shape.sAtZ(s.frontDoorFront);
		double sDoorM = shape.sAtZ(s.frontDoorRear);
		double sDoorR = shape.sAtZ(s.rearDoorRear);
		double vBf = style.bumperTop;
		double vBr = style.rearBumperTop;
		double vGate = gate ? Math.max(vBr, 0.42) : s.bed() ? Math.max(vBr, 0.36) : 0.60;

		double[] cuts = both(sFrontArch, sRearArch, sGate, sDoorF, sDoorM);
		if (s.fourDoor) {
			cuts = join(cuts, both(sDoorR));
		}
		double[] a = lines(0, sFrontArch + 0.02, 0.075, join(cuts, new double[] {sLampIn, sLampOut, sGrille, sGrille - 0.03, sIntake, sPlate}));
		double[] b = lines(sFrontArch + 0.02, sRearArch - 0.02, 0.085, cuts);
		double[] c = lines(sRearArch - 0.02, len, 0.075, join(cuts, new double[] {sTailIn, sTailOut, len - sPlate}));
		double[] us = merge(a, b, c);
		double doorV = doorSill() / (s.belt.at(0) - s.bottom.at(0));
		double[] vs = lines(0, 1, 0.095, join(both(vBf, vBr, vGate), new double[] {style.lampLo, style.lampHi, style.grilleLo, style.grilleHi, style.grilleLo + 0.025, style.grilleHi - 0.025,
				style.intakeLo, style.intakeHi, style.tailLo, style.tailHi, style.sill, doorV - 0.008, doorV + 0.008, 0.95, 0.985}));

		double[][][] g = new double[us.length][vs.length][3];
		for (int i = 0; i < us.length; i++) {
			for (int j = 0; j < vs.length; j++) {
				shape.band(us[i], vs[j], g[i][j]);
			}
		}
		snapArch(g, us, vs, af, ra);
		snapArch(g, us, vs, ar, ra);

		Painter painter = (u, v, p) -> {
			double z = p[2];
			double y = p[1];
			if (u > sFrontArch - 0.3 && u < sRearArch + 0.3
					&& (Math.hypot(z - af, y - s.archY()) < ra || Math.hypot(z - ar, y - s.archY()) < ra)) {
				return null;
			}
			if (y < s.archY() && (Math.abs(z - af) < ra * 0.98 || Math.abs(z - ar) < ra * 0.98) && u > sFrontArch - 0.3 && u < sRearArch + 0.3) {
				return null;
			}
			// Shut lines first.
			boolean lineF = near(v, vBf) && u < sFrontArch;
			boolean lineR = near(v, vBr) && u > sRearArch;
			boolean doorZone = u > sDoorF - GAP && u < (s.fourDoor ? sDoorR : sDoorM) + GAP;
			if (doorZone && Math.abs(v - doorV) < 0.008) {
				return flat(body, Material.GAP, WHITE);
			}
			if (v > doorV && (near(u, sDoorF) || near(u, sDoorM) || s.fourDoor && near(u, sDoorR))) {
				return flat(body, Material.GAP, WHITE);
			}
			if (lineF || lineR) {
				return flat(body, Material.GAP, WHITE);
			}
			if (u > sGate && v > vGate && near(v, vGate) || near(u, sGate) && v > vGate) {
				return flat(body, Material.GAP, WHITE);
			}
			if (u < sFrontArch) {
				return nose(u, v, vBf, sGrille, sIntake, sLampIn, sLampOut, sPlate);
			}
			if (u > sRearArch) {
				return tail(u, v, len, vBr, vGate, sGate, sTailIn, sTailOut, sPlate);
			}
			if (doorZone && v > doorV && doorAt(z) >= 0) {
				return paint(doorAt(z));
			}
			if (v < style.sill) {
				return flat(body, Material.TRIM, WHITE);
			}
			return paint(body);
		};
		sheet(us, vs, null, painter, 1, false, true, g);
	}

	private static boolean near(double a, double b) {
		return Math.abs(a - b) < GAP * 1.01;
	}

	private Cell nose(double u, double v, double vBf, double sGrille, double sIntake, double sLampIn, double sLampOut, double sPlate) {
		int part = v < vBf ? bumperF : body;
		if (u < sGrille && v > style.grilleLo && v < style.grilleHi) {
			boolean frame = !s.id.equals("stiletto") && (u > sGrille - 0.03 || v < style.grilleLo + 0.025 || v > style.grilleHi - 0.025);
			if (frame) {
				return flat(part, style.darkBumpers ? Material.TRIM : Material.CHROME, WHITE);
			}
			return mapped(part, Material.GRILLE, WHITE, MeshData.PLAIN, -1, 0, style.grilleHi, sGrille, style.grilleLo);
		}
		if (u > sLampIn && u < sLampOut && v > style.lampLo && v < style.lampHi) {
			return mapped(part, Material.HEADLIGHT, WHITE, MeshData.HEADLAMP, Fragile.HEAD_LEFT, sLampIn, style.lampHi, sLampOut, style.lampLo);
		}
		if (u < sIntake && v > style.intakeLo && v < style.intakeHi) {
			return mapped(part, Material.GRILLE, 0x9A9A9A, MeshData.PLAIN, -1, 0, style.intakeHi, sIntake, style.intakeLo);
		}
		if (v < vBf) {
			if (style.chromeBumpers) {
				return flat(part, Material.CHROME, WHITE);
			}
			if (style.darkBumpers || v < style.intakeLo) {
				return flat(part, Material.TRIM, WHITE);
			}
		}
		return paint(part);
	}

	private Cell tail(double u, double v, double len, double vBr, double vGate, double sGate, double sTailIn, double sTailOut, double sPlate) {
		boolean onGate = u > sGate && v > vGate;
		int part = onGate ? trunk : v < vBr ? bumperR : body;
		if (u < sTailIn && u > sTailOut && v > style.tailLo && v < style.tailHi) {
			return mapped(part, Material.TAILLIGHT, WHITE, MeshData.TAILLAMP, Fragile.TAIL_LEFT, sTailIn, style.tailHi, sTailOut, style.tailLo);
		}
		if (v < vBr) {
			if (style.chromeBumpers && v > 0.1) {
				return flat(part, Material.CHROME, WHITE);
			}
			if (style.darkBumpers || v < (s.id.equals("stiletto") ? 0.32 : 0.14)) {
				return flat(part, Material.TRIM, WHITE);
			}
		}
		return paint(part);
	}

	private static double[] merge(double[]... a) {
		TreeSet<Double> t = new TreeSet<>();
		for (double[] d : a) {
			for (double v : d) {
				Double f = t.floor(v + 5e-4);
				if (f == null || v - f > 5e-4) {
					t.add(v);
				}
			}
		}
		return t.stream().mapToDouble(d -> d).toArray();
	}

	/** Pulls grid vertices that straddle a wheel arch onto the arch circle so the opening is round. */
	private void snapArch(double[][][] g, double[] us, double[] vs, double axle, double ra) {
		int nu = us.length;
		int nv = vs.length;
		boolean[][] keep = new boolean[nu][nv];
		for (int i = 0; i + 1 < nu; i++) {
			for (int j = 0; j + 1 < nv; j++) {
				double y = (g[i][j][1] + g[i + 1][j][1] + g[i][j + 1][1] + g[i + 1][j + 1][1]) / 4;
				double z = (g[i][j][2] + g[i + 1][j][2] + g[i][j + 1][2] + g[i + 1][j + 1][2]) / 4;
				if (Math.hypot(z - axle, y - s.archY()) >= ra) {
					keep[i][j] = keep[i + 1][j] = keep[i][j + 1] = keep[i + 1][j + 1] = true;
				}
			}
		}
		for (int i = 0; i < nu; i++) {
			for (int j = 0; j < nv; j++) {
				double y = g[i][j][1];
				double z = g[i][j][2];
				double d = Math.hypot(z - axle, y - s.archY());
				if (keep[i][j] && d < ra && d > 1e-6 && Math.abs(z - axle) < ra * 1.05) {
					double ny = s.archY() + (y - s.archY()) * ra / d;
					double nz = axle + (z - axle) * ra / d;
					if (ny < s.belt.at(nz)) {
						g[i][j][0] = shape.sideX(nz, ny);
						g[i][j][1] = ny;
						g[i][j][2] = nz;
					}
				}
			}
		}
	}

	private void arches() {
		double ra = s.archRadius();
		int n = (int) Math.max(8, 26 / detail);
		for (int axle = 0; axle < 2; axle++) {
			double az = axle == 0 ? s.frontAxle : s.rearAxle;
			double low = Math.asin(Math.max(-0.95, Math.min(0.6, (s.bottom.at(az) - s.archY()) / ra)));
			double[] us = new double[n + 1];
			for (int i = 0; i <= n; i++) {
				us[i] = mix(low + 0.01, Math.PI - low - 0.01, (double) i / n);
			}
			// Lip.
			double[] vs = {0, 0.25, 0.75, 1, 1.2};
			double fl = style.flare;
			double fo = style.flareOut;
			Cell lip = style.darkFlares ? flat(body, Material.TRIM, WHITE) : paint(body);
			sheet(us, vs, (u, v, p) -> {
				double r = v <= 1 ? ra + fl * (1 - v) : ra;
				double z = az + Math.cos(u) * r;
				double y = Math.min(s.archY() + Math.sin(u) * r, s.belt.at(z) - 0.012);
				double x = shape.sideX(z, Math.max(y, s.bottom.at(z)));
				p[0] = x + (v == 0 ? 0.0015 : v > 1 ? -0.05 : fo + 0.002);
				p[1] = y;
				p[2] = z;
			}, (u, v, p) -> lip, 2 + axle, true, true);
			// Liner.
			double depth = Math.min(0.42, s.wheelWidth + 0.16);
			sheet(us, new double[] {0, 0.5, 1}, (u, v, p) -> {
				double r = ra + 0.012;
				p[2] = az + Math.cos(u) * r;
				p[1] = Math.min(s.archY() + Math.sin(u) * r, s.belt.at(p[2]) - 0.02);
				p[0] = shape.sideX(p[2], Math.max(p[1], s.bottom.at(p[2]))) - 0.03 - depth * v;
			}, (u, v, p) -> flat(body, Material.UNDERBODY, 0x707070), 4 + axle, true, true);
			// Inner wall of the wheel well.
			sheet(us, new double[] {0, 1}, (u, v, p) -> {
				double r = (ra + 0.012) * (1 - v);
				p[2] = az + Math.cos(u) * r;
				p[1] = Math.min(s.archY() + Math.sin(u) * r, s.belt.at(p[2]) - 0.02);
				p[0] = shape.sideX(az, s.archY() + ra * 0.7) - 0.03 - depth;
			}, (u, v, p) -> flat(body, Material.UNDERBODY, 0x606060), 0, false, true);
		}
	}

	// ------------------------------------------------------------------ bonnet and boot

	/** Coons patch between the band's top edge at one end of the car and a straight edge near the cabin. */
	private Surface lid(boolean front, double zEnd, double bow) {
		double xc = s.halfWidth * (front ? 0.80 : 0.86);
		double sc = shape.sAtX(xc, front);
		double sEnd = shape.sAtZ(zEnd);
		double[] e = new double[3];
		return (b, r, p) -> {
			// Edge curves.
			shape.band(front ? shape.sAtX(b * xc, true) : shape.sAtX(b * xc, false), 1, e);
			double fx = e[0];
			double fy = e[1];
			double fz = e[2];
			shape.band(front ? 0 : shape.length, 1, e);
			double f0y = e[1];
			double f0z = e[2];
			shape.band(sc, 1, e);
			double f1x = e[0];
			double f1y = e[1];
			double f1z = e[2];
			shape.band(mix(sc, sEnd, r), 1, e);
			double ex = e[0];
			double ey = e[1];
			double ez = e[2];
			shape.band(sEnd, 1, e);
			double bx = e[0];
			double by = e[1];
			double bz = e[2];
			double cz = mix(f0z, zEnd + bow, r);
			double cy = mix(f0y, s.top.at(cz), BodyShape.smooth(Math.min(1, r * 2.6)));
			double endX = b * bx;
			double endZ = zEnd + bow * (1 - b * b) + (bz - zEnd) * b;
			double endY = mix(by, s.top.at(zEnd), 1 - Math.pow(b, 2.4));
			double c0y = s.top.at(zEnd);
			p[0] = (1 - r) * fx + r * endX + b * ex - ((1 - r) * b * f1x + r * b * bx);
			p[1] = (1 - r) * fy + r * endY + (1 - b) * cy + b * ey - ((1 - r) * (1 - b) * f0y + (1 - r) * b * f1y + r * (1 - b) * c0y + r * b * by);
			p[2] = (1 - r) * fz + r * endZ + (1 - b) * cz + b * ez
					- ((1 - r) * (1 - b) * f0z + (1 - r) * b * f1z + r * (1 - b) * (zEnd + bow) + r * b * bz);
			// Blend the crown so that the middle of the panel follows the profile, not a tent.
			double tent = (1 - b) * cy + b * ey;
			double round = mix(ey, cy, 1 - Math.pow(b, 2.4));
			p[1] += (round - tent) * Math.sin(Math.PI * Math.min(1, r)) * 0.9;
		};
	}

	private void hoodLid() {
		double bow = 0.10;
		double z0 = s.zFront - s.noseProfile.at(1);
		double len = z0 - s.cowlZ;
		double bl = 0.80;
		double vent = 1 - 0.075 / Math.max(0.3, len);
		double[] bs = lines(0, 1, 0.105, join(new double[] {bl - 0.006, bl + 0.006, style.stripes ? 0.07 : 0.4, style.stripes ? 0.27 : 0.4}));
		double[] rs = lines(0, 1, 0.095 / Math.max(0.4, len), 0.012, vent - 0.006, vent);
		Surface f = lid(true, s.cowlZ, bow);
		sheet(bs, rs, (b, r, p) -> {
			f.at(b, r, p);
			// Power bulge.
			if (b < 0.62) {
				double k = BodyShape.smooth((0.62 - b) / 0.12) * BodyShape.smooth(r * 3.5) * BodyShape.smooth((1 - r) * 6);
				p[1] += (s.id.equals("pip") ? 0.0 : 0.014) * k;
			}
		}, (b, r, p) -> {
			if (r > vent) {
				return flat(body, Material.TRIM, WHITE);
			}
			if (Math.abs(b - bl) < 0.006 || r < 0.012 && b < bl || r > vent - 0.006 && b < bl) {
				return flat(body, Material.GAP, WHITE);
			}
			if (style.stripes && b > 0.07 && b < 0.27) {
				return flat(b < bl ? hood : body, Material.STRIPE, WHITE);
			}
			return paint(b < bl ? hood : body);
		}, 1, false, true);
	}

	private void rearLid() {
		if (gate) {
			// Only a small ledge below the rear window.
			Surface f = lid(false, s.backZ, 0);
			sheet(lines(0, 1, 0.15), new double[] {0, 1}, f, (b, r, p) -> paint(b < 0.82 ? trunk : body), 1, true, true);
			return;
		}
		double bow = -0.10;
		double bl = 0.80;
		double len = s.backZ - s.zRear;
		double[] bs = lines(0, 1, 0.105, bl - 0.006, bl + 0.006, style.stripes ? 0.07 : 0.4, style.stripes ? 0.27 : 0.4);
		double[] rs = lines(0, 1, 0.095 / Math.max(0.3, len), 0.90, 0.915);
		Surface f = lid(false, s.backZ, bow);
		sheet(bs, rs, (b, r, p) -> {
			f.at(b, r, p);
			if (style.spoiler) {
				p[1] += 0.035 * BodyShape.smooth((0.35 - r) / 0.35) * BodyShape.smooth(r * 12);
			}
		}, (b, r, p) -> {
			if (Math.abs(b - bl) < 0.006 && r < 0.915 || r > 0.90 && r < 0.915 && b < bl) {
				return flat(body, Material.GAP, WHITE);
			}
			if (style.stripes && b > 0.07 && b < 0.27) {
				return flat(b < bl && r < 0.9 ? trunk : body, Material.STRIPE, WHITE);
			}
			return paint(b < bl && r < 0.90 ? trunk : body);
		}, 1, true, true);
	}

	private void bed() {
		double z0 = s.backZ - 0.02;
		double z1 = s.zRear + s.tailProfile.at(1);
		double floor = s.bottom.at(-1.5) + 0.34;
		double wall = 0.10;
		double[] zs = lines(z1, z0, 0.16);
		// Rails.
		sheet(zs, new double[] {0, 1}, (z, v, p) -> {
			double x = shape.edgeX(z);
			p[0] = x - wall * v;
			p[1] = s.belt.at(z) + 0.006 * v;
			p[2] = z;
		}, (z, v, p) -> flat(body, Material.TRIM, WHITE), 0, true, true);
		// Inner walls and floor.
		sheet(zs, new double[] {0, 0.5, 1}, (z, v, p) -> {
			p[0] = shape.edgeX(z) - wall;
			p[1] = mix(s.belt.at(z) + 0.006, floor, v);
			p[2] = z;
		}, (z, v, p) -> flat(body, Material.BED, 0xB0B0B0), 0, true, true);
		sheet(zs, new double[] {0, 0.5, 1}, (z, v, p) -> {
			p[0] = (shape.edgeX(z) - wall) * (1 - v);
			p[1] = floor;
			p[2] = z;
		}, (z, v, p) -> mapped(body, Material.BED, WHITE, MeshData.PLAIN, -1, z1, 0, z0, 1), 0, true, true);
		// Headboard and inside of the tailgate.
		double w = shape.edgeX(z0) - wall;
		sheet(new double[] {0, 0.5, 1}, new double[] {0, 1}, (u, v, p) -> {
			p[0] = u * w;
			p[1] = mix(floor, s.belt.at(z0), v);
			p[2] = z0 - 0.03;
		}, (u, v, p) -> flat(body, Material.BED, 0xA0A0A0), 0, true, true);
		sheet(new double[] {0, 0.5, 1}, new double[] {0, 1, 1.2}, (u, v, p) -> {
			p[0] = u * (s.halfWidth * 0.82);
			p[1] = v > 1 ? s.belt.at(z1) + 0.004 : mix(floor, s.belt.at(z1), v);
			p[2] = v > 1 ? z1 - 0.01 : z1 + 0.05;
		}, (u, v, p) -> flat(trunk, Material.BED, 0xA0A0A0), 0, false, true);
	}

	// ------------------------------------------------------------------ glasshouse

	private double roofX(double z) {
		double t = (s.headerZ - z) / (s.headerZ - s.rearHeaderZ);
		return s.roofHalf * (1 - 0.035 * BodyShape.smooth(1 - t * 3) - (s.panelSides ? 0.01 : 0.05) * BodyShape.smooth((t - 0.66) * 3));
	}

	private double roofTop(double b, double z) {
		return shape.roofY(z) - shape.roofEdgeDrop() * Math.pow(Math.abs(b), 2.6);
	}

	private void glasshouse() {
		double bowBase = 0.10;
		double bowTop = 0.07;
		double gb = s.glassBulge;
		double cowlX = shape.edgeX(s.cowlZ) - 0.015;
		double backX = shape.edgeX(s.backZ) - 0.015;
		boolean solidBack = s.bed();

		// Windscreen.
		Surface ws = (t, v, p) -> {
			double xb = t * cowlX;
			double xt = t * roofX(s.headerZ);
			double zb = s.cowlZ + bowBase * (1 - t * t);
			double zt = s.headerZ + bowTop * (1 - t * t);
			double yb = mix(s.belt.at(s.cowlZ), s.top.at(s.cowlZ), 1 - Math.pow(t, 2.4)) - 0.006;
			double k = Math.sin(Math.PI * v) * gb * (1 - Math.pow(t, 6));
			p[0] = mix(xb, xt, v);
			p[1] = mix(yb, roofTop(t, s.headerZ), v) + k * 0.7;
			p[2] = mix(zb, zt, v) + k * 0.7;
		};
		double[] gv = {0, 0.045, 0.23, 0.42, 0.6, 0.78, 0.945, 1};
		double[] gvs = detail > 1.5 ? new double[] {0, 0.045, 0.5, 0.945, 1} : gv;
		sheet(lines(0, 1, 0.13, 0.925, 0.955), gvs, ws, (t, v, p) -> {
			if (t < 0.925 && v > 0.045 && v < 0.945) {
				return mapped(body, Material.GLASS, WHITE, MeshData.WINDOW, Fragile.WINDSCREEN, 0, 0, 1, 1);
			}
			return t < 0.955 ? flat(body, Material.TRIM, WHITE) : paint(body);
		}, 7, false, true);

		// Rear window.
		int rearPart = gate ? trunk : body;
		Surface rw = (t, v, p) -> {
			double xb = t * backX;
			double xt = t * roofX(s.rearHeaderZ);
			double zb = s.backZ - (s.bed() || s.panelSides ? 0.02 : 0.10) * (1 - t * t);
			double zt = s.rearHeaderZ - (s.bed() || s.panelSides ? 0.02 : 0.06) * (1 - t * t);
			double yb = mix(s.belt.at(s.backZ), s.top.at(s.backZ), 1 - Math.pow(t, 2.4)) - 0.006;
			double k = Math.sin(Math.PI * v) * gb * (1 - Math.pow(t, 6));
			p[0] = mix(xb, xt, v);
			p[1] = mix(yb, roofTop(t, s.rearHeaderZ), v) + k * 0.5;
			p[2] = mix(zb, zt, v) - k * 0.7;
		};
		double edge = s.panelSides ? 0.72 : 0.84;
		double gLo = s.panelSides ? 0.30 : 0.10;
		double gHi = s.panelSides ? 0.80 : 0.92;
		double[] rv = lines(0, 1, 0.22, gLo, gHi);
		sheet(lines(0, 1, 0.13, edge, edge + 0.03, 0.905, 0.92), rv, rw, (t, v, p) -> {
			if (t < edge && v > gLo && v < gHi) {
				return mapped(rearPart, Material.GLASS, WHITE, MeshData.WINDOW, Fragile.REAR_WINDOW, 0, 0, 1, 1);
			}
			if (gate && t > 0.905 && t < 0.92) {
				return flat(body, Material.GAP, WHITE);
			}
			if (t < edge + 0.03 && v > gLo - 0.05) {
				return flat(t < 0.905 ? rearPart : body, solidBack ? Material.PAINT : Material.TRIM, solidBack ? PAINTED : WHITE);
			}
			return paint(t < 0.905 ? rearPart : body);
		}, 7, true, true);

		// Sides: t runs over [0, 1] per bay so that pillars stay upright.
		double[][] bays;
		if (s.fourDoor) {
			double c = s.rearDoorRear - 0.02;
			bays = new double[][] {{s.cowlZ, s.headerZ}, {s.frontDoorRear, s.frontDoorRear}, {c - 0.10, s.rearHeaderZ + 0.05}, {s.backZ, s.rearHeaderZ}};
		} else {
			bays = new double[][] {{s.cowlZ, s.headerZ}, {s.frontDoorRear, s.frontDoorRear + (s.id.equals("stiletto") ? 0.04 : 0)}, {s.backZ, s.rearHeaderZ}};
		}
		int fl = lattice.partIndex("door_fl");
		int rl = lattice.partIndex("door_rl");
		for (int k = 0; k + 1 < bays.length; k++) {
			double[] p0 = bays[k];
			double[] p1 = bays[k + 1];
			double span = p0[0] - p1[0];
			boolean first = k == 0;
			boolean last = k == bays.length - 2;
			int bay = k;
			double t0 = first ? 0.115 / span * 1.0 : 0.03 / span;
			double t1 = 1 - (last && !s.bed() ? (s.fourDoor ? 0.55 : s.panelSides ? 0.06 : 0.30) : 0.035 / span);
			boolean glazed = !(s.fourDoor && last) && !(s.bed() && last) && !(s.panelSides && !first);
			boolean window2 = s.panelSides && !first;
			int part = first ? fl : k == 1 && s.fourDoor ? rl : body;
			int fragile = first ? Fragile.FRONT_LEFT : Fragile.REAR_LEFT;
			Surface side = (t, v, p) -> {
				double zb = mix(p0[0], p1[0], t);
				double zt = mix(p0[1], p1[1], t);
				double xb = shape.edgeX(zb) - 0.015;
				double b = Math.sin(Math.PI * v) * gb * (first ? BodyShape.smooth(t / 0.2) : 1) * (last ? BodyShape.smooth((1 - t) / 0.2) : 1);
				p[2] = mix(zb, zt, v);
				p[0] = mix(xb, roofX(zt), v) + b;
				p[1] = mix(s.belt.at(zb) - 0.004, roofTop(1, zt), v) + b * 0.2;
			};
			double w0 = 0.12;
			double w1 = 0.40;
			sheet(lines(0, 1, 0.16 / span, t0, t1, t0 + 0.02 / span, t1 - 0.02 / span, window2 ? w0 : t0, window2 ? w1 : t0), lines(0, 1, 0.24, 0.05, 0.90, 0.93, 0.36, 0.82), side, (t, v, p) -> {
				if (window2) {
					if (t > w0 && t < w1 && v > 0.36 && v < 0.82) {
						return mapped(body, Material.GLASS, WHITE, MeshData.WINDOW, fragile, w0, 0.36, w1, 0.82);
					}
					return paint(body);
				}
				if (!glazed) {
					return paint(body);
				}
				if (t > t0 && t < t1 && v < 0.90) {
					boolean rim = v < 0.05 || t < t0 + 0.02 / span || t > t1 - 0.02 / span;
					if (rim) {
						return flat(part, Material.TRIM, WHITE);
					}
					return mapped(part, Material.GLASS, WHITE, MeshData.WINDOW, fragile, t0, 0.05, t1, 0.90);
				}
				if (v > 0.90 && v < 0.93 && t > t0 && t < t1 || bay > 0 && t < t0 || !last && t > t1) {
					return flat(body, Material.TRIM, WHITE);
				}
				return paint(body);
			}, 7, false, true);
		}

		// Roof skin.
		double rl0 = s.headerZ - s.rearHeaderZ;
		sheet(lines(0, 1, 0.17, style.stripes ? 0.1 : 0.5, style.stripes ? 0.36 : 0.5), lines(0, 1, 0.19 / rl0), (b, r, p) -> {
			double zf = s.headerZ + bowTop * (1 - b * b);
			double zr = s.rearHeaderZ - (s.bed() || s.panelSides ? 0.02 : 0.06) * (1 - b * b);
			double z = mix(zf, zr, r);
			double ze = mix(s.headerZ, s.rearHeaderZ, r);
			p[0] = b * roofX(ze);
			p[1] = roofTop(b, ze);
			p[2] = z;
		}, (b, r, p) -> style.stripes && b > 0.1 && b < 0.36 ? flat(body, Material.STRIPE, WHITE) : paint(body), 7, false, true);
	}

	// ------------------------------------------------------------------ underside, cabin, engine

	private void underside() {
		double[] zs = lines(s.zRear + 0.25, s.zFront - 0.25, 0.30);
		double ra = s.archRadius();
		double inner = Math.min(s.frontTrack / 2 - s.wheelWidth / 2 - 0.10, s.halfWidth * 0.62);
		sheet(new double[] {0, 0.5, 1}, zs, (b, z, p) -> {
			boolean arch = Math.abs(z - s.frontAxle) < ra + 0.08 || Math.abs(z - s.rearAxle) < ra + 0.08;
			double x = arch ? inner : shape.sideX(z, s.bottom.at(z) + 0.02) - 0.02;
			p[0] = b * x;
			p[1] = Math.max(s.floorY - 0.02, s.bottom.at(z) - 0.005);
			p[2] = z;
		}, (b, z, p) -> flat(body, Material.UNDERBODY, WHITE), 0, true, true);
		double y = Math.max(s.floorY - 0.02, s.bottom.at(0) - 0.005);
		// Exhaust, driveshaft and frame rails.
		double ex = s.halfWidth * style.exhaustX;
		double tip = s.bottom.at(s.zRear + 0.1) + 0.015;
		tube(body, new double[][] {{0.18, y - 0.02, s.engineZ - 0.3}, {0.20, y - 0.03, 0}, {0.22, y - 0.02, s.rearAxle + 0.5}, {ex * 0.8, y + 0.02, s.rearAxle - 0.35}, {ex, tip, s.zRear + 0.32}, {ex, tip, s.zRear + 0.10}},
				0.032, 8, Material.CHROME, 0x8A8478, style.exhausts >= 2);
		if (style.exhausts == 4) {
			tube(body, new double[][] {{ex + 0.10, tip, s.zRear + 0.35}, {ex + 0.10, tip, s.zRear + 0.10}}, 0.04, 10, Material.CHROME, 0xC0C0C0, true);
		}
		if (s.drive != VehicleSpec.Drive.FWD) {
			tube(body, new double[][] {{0, y + 0.0, s.engineZ - 0.3}, {0, y + 0.01, s.rearAxle}}, 0.04, 8, Material.CHROME, 0x707070, false);
		}
		if (s.bed()) {
			box(body, 0.38, y - 0.09, s.zRear + 0.3, 0.48, y + 0.03, s.zFront - 0.3, Material.UNDERBODY, 0x505050);
			box(body, -0.48, y - 0.09, s.zRear + 0.3, -0.38, y + 0.03, s.zFront - 0.3, Material.UNDERBODY, 0x505050);
		}
	}

	private void interior() {
		double fy = s.floorY + 0.035;
		double z0 = s.cowlZ - 0.12;
		double z1 = Math.max(s.backZ + 0.05, s.zRear + 0.2);
		if (s.layout == VehicleSpec.Layout.SEDAN || s.layout == VehicleSpec.Layout.COUPE) {
			z1 = s.layout == VehicleSpec.Layout.SEDAN ? s.rearAxle + 0.15 : s.frontDoorRear - 0.12;
		}
		double end = z1;
		double wx = s.halfWidth - 0.15;
		// Floor, firewall, rear bulkhead, tunnel.
		sheet(new double[] {0, 0.5, 1}, lines(end, z0, 0.35), (b, z, p) -> {
			p[0] = b * wx;
			p[1] = fy;
			p[2] = z;
		}, (b, z, p) -> flat(body, Material.CARPET, WHITE), 0, false, true);
		sheet(new double[] {0, 0.5, 1}, new double[] {0, 1}, (b, v, p) -> {
			p[0] = b * wx;
			p[1] = mix(fy, s.belt.at(s.cowlZ) - 0.02, v);
			p[2] = z0 + 0.03;
		}, (b, v, p) -> flat(body, Material.CARPET, 0xC0C0C0), 0, true, true);
		sheet(new double[] {0, 0.5, 1}, new double[] {0, 1}, (b, v, p) -> {
			p[0] = b * wx;
			p[1] = mix(fy, s.belt.at(end) - (s.panelSides ? 0.3 : 0.02), v);
			p[2] = end;
		}, (b, v, p) -> flat(body, Material.CARPET, 0xB0B0B0), 0, false, true);
		if (s.layout == VehicleSpec.Layout.SEDAN || s.layout == VehicleSpec.Layout.COUPE) {
			// Parcel shelf up to the rear window.
			sheet(new double[] {0, 1}, new double[] {0, 1}, (b, v, p) -> {
				p[0] = b * (shape.edgeX(end) - 0.05);
				p[1] = s.belt.at(end) - 0.02;
				p[2] = mix(s.backZ, end, v);
			}, (b, v, p) -> flat(body, Material.CARPET, 0x909090), 0, false, true);
		}
		if (!s.panelSides) {
			box(body, -0.10, fy, end + 0.1, 0.10, fy + 0.15, z0 - 0.1, Material.DASH, 0xD0D0D0);
		}
		// Door cards and rear side trim.
		double doorEnd = s.fourDoor ? s.rearDoorRear : s.frontDoorRear;
		sheet(lines(doorEnd, s.frontDoorFront, 0.3, s.frontDoorRear), new double[] {0, 0.45, 0.55, 1}, (z, v, p) -> {
			double y = mix(s.bottom.at(z) + 0.10, s.belt.at(z) - 0.01, v);
			p[0] = shape.sideX(z, y) - 0.075 - (v > 0.4 && v < 0.6 ? 0.035 : 0);
			p[1] = y;
			p[2] = z;
		}, (z, v, p) -> flat(Math.max(0, doorAt(z)), Material.DASH, 0xE0E0E0), 0, false, true);
		if (doorEnd - end > 0.15) {
			sheet(lines(end, doorEnd, 0.4), new double[] {0, 1}, (z, v, p) -> {
				double y = mix(fy, s.belt.at(z) - 0.01, v);
				p[0] = shape.edgeX(z) - 0.06;
				p[1] = y;
				p[2] = z;
			}, (z, v, p) -> flat(body, Material.DASH, 0xC8C8C8), 0, false, true);
		}
		// Dashboard.
		double dy = s.belt.at(s.cowlZ) - 0.015;
		double dz = Math.min(s.cowlZ - 0.05, s.seats[0][2] + 1.02);
		double dw = shape.edgeX(s.cowlZ) - 0.07;
		double depth = 0.34;
		double[][] prof = {{dy - 0.42, dz - 0.06}, {dy - 0.30, dz - depth + 0.08}, {dy - 0.10, dz - depth}, {dy, dz - depth + 0.06}, {dy + 0.015, dz - 0.1}, {dy, Math.max(dz, s.cowlZ - 0.02)}};
		sheet(lines(0, 1, 0.34), new double[] {0, 1, 2, 3, 4, 5}, (b, v, p) -> {
			int i = (int) v;
			p[0] = b * dw;
			p[1] = prof[i][0];
			p[2] = prof[i][1];
		}, (b, v, p) -> flat(body, Material.DASH, WHITE), 40, true, true);
		// The rest of the scuttle, up to the curved foot of the windscreen.
		double rearEdge = Math.max(dz, s.cowlZ - 0.02);
		double footX = shape.edgeX(s.cowlZ) - 0.02;
		sheet(lines(0, 1, 0.125), new double[] {0, 1}, (b, v, p) -> {
			p[0] = mix(b * dw, b * footX, v);
			p[1] = mix(dy, mix(s.belt.at(s.cowlZ), s.top.at(s.cowlZ), 1 - Math.pow(b, 2.4)) - 0.012, v);
			p[2] = mix(rearEdge, s.cowlZ + 0.10 * (1 - b * b) - 0.004, v);
		}, (b, v, p) -> flat(body, Material.DASH, 0xC0C0C0), 40, true, true);
		// Instruments in front of the driver.
		double gx = s.seats[0][0];
		double[][] gauge = {{gx + 0.17, dy - 0.075, dz - depth - 0.004}, {gx - 0.17, dy - 0.075, dz - depth - 0.004}, {gx - 0.17, dy + 0.055, dz - depth + 0.035}, {gx + 0.17, dy + 0.055, dz - depth + 0.035}};
		int n = m.normals;
		int[] id = new int[4];
		for (int i = 0; i < 4; i++) {
			id[i] = m.vert(gauge[i][0], gauge[i][1], gauge[i][2], Material.u(Material.GAUGES, i == 1 || i == 2 ? 1 : 0), Material.v(Material.GAUGES, i >= 2 ? 0 : 1), WHITE, body, n);
		}
		m.quad(id[0], id[1], id[2], id[3], MeshData.PLAIN, -1);
		steeringWheel(gx, dy - 0.115, dz - depth - 0.175);

		for (double[] seat : s.seats) {
			if (!s.bed() || seat[2] > s.backZ) {
				seat(seat[0], seat[1], seat[2]);
			}
		}
		if (s.seats.length >= 4 && !s.bed()) {
			// Middle of the rear bench.
			double[] r = s.seats[2];
			box(body, -0.2, r[1] - 0.2, r[2] - 0.16, 0.2, r[1] - 0.045, r[2] + 0.3, Material.SEAT, 0xE8E8E8);
		}
	}

	private void steeringWheel(double x, double y, double z) {
		double r = s.belt.at(0) > 1.1 ? 0.205 : 0.18;
		double lean = Math.toRadians(27);
		// Up along the rim, and out towards the driver.
		double uy = Math.cos(lean);
		double uz = Math.sin(lean);
		double ay = Math.sin(lean);
		double az = -Math.cos(lean);
		tube(body, new double[][] {{x, y - ay * 0.02, z - az * 0.02}, {x, y - ay * 0.26, z - az * 0.26}}, 0.034, 8, Material.DASH, 0xB0B0B0, false);
		m.steerFrom = m.verts;
		int n = 18;
		double[][] rim = new double[n + 1][];
		for (int i = 0; i <= n; i++) {
			double a = 2 * Math.PI * (i % n) / n;
			rim[i] = new double[] {x + Math.sin(a) * r, y + Math.cos(a) * r * uy, z + Math.cos(a) * r * uz};
		}
		tube(body, rim, 0.0155, 6, Material.DASH, 0xB8B8B8, false);
		for (double a : new double[] {Math.PI / 2, Math.PI, -Math.PI / 2}) {
			double c = Math.cos(a);
			tube(body, new double[][] {{x, y, z}, {x + Math.sin(a) * r, y + c * r * uy, z + c * r * uz}}, 0.013, 6, Material.DASH, 0xFFFFFF, false);
		}
		tube(body, new double[][] {{x, y - ay * 0.02, z - az * 0.02}, {x, y + ay * 0.022, z + az * 0.022}}, 0.056, 12, Material.DASH, 0xD8D8D8, false);
		m.steerTo = m.verts;
		for (int k = 0; k < 3; k++) {
			double a = 2 * Math.PI * k / 3;
			double best = Double.MAX_VALUE;
			for (int i = m.steerFrom; i < m.steerTo; i++) {
				double d = Math.hypot(Math.hypot(m.x[i] - x - Math.sin(a) * r, m.y[i] - y - Math.cos(a) * r * uy), m.z[i] - z - Math.cos(a) * r * uz);
				if (d < best) {
					best = d;
					m.steerRim[k] = i;
				}
			}
		}
	}

	private void seat(double x, double y, double z) {
		double w = 0.215;
		double top = y - 0.03;
		double lo = Math.max(top - 0.17, Math.min(top - 0.05, s.floorY + 0.03));
		double[][] cushion = {{x - w, lo, z - 0.16}, {x + w, lo, z - 0.16}, {x + w, lo + 0.03, z + 0.34}, {x - w, lo + 0.03, z + 0.34},
				{x - w, top - 0.02, z - 0.16}, {x + w, top - 0.02, z - 0.16}, {x + w, top + 0.02, z + 0.36}, {x - w, top + 0.02, z + 0.36}};
		hexa(body, cushion, Material.SEAT, WHITE);
		double[][] back = {{x - w, top - 0.10, z - 0.28}, {x + w, top - 0.10, z - 0.28}, {x + w, top - 0.04, z - 0.14}, {x - w, top - 0.04, z - 0.14},
				{x - w * 0.82, top + 0.55, z - 0.42}, {x + w * 0.82, top + 0.55, z - 0.42}, {x + w * 0.82, top + 0.55, z - 0.32}, {x - w * 0.82, top + 0.55, z - 0.32}};
		hexa(body, back, Material.SEAT, WHITE);
		box(body, x - 0.12, top + 0.59, z - 0.44, x + 0.12, top + 0.75, z - 0.35, Material.SEAT, 0xF0F0F0);
		if (top - 0.15 > s.floorY + 0.05) {
			box(body, x - 0.16, s.floorY + 0.03, z - 0.12, x + 0.16, top - 0.15, z + 0.26, Material.UNDERBODY, 0x505050);
		}
	}

	private void engine() {
		int e = lattice.partIndex("engine");
		double z = s.engineZ;
		double y0 = s.floorY + 0.05;
		double y1 = Math.min(s.belt.at(z) - 0.12, y0 + 0.46);
		double h = y1 - y0;
		box(e, -0.17, y0 + 0.06, z - 0.27, 0.17, y0 + h * 0.62, z + 0.27, Material.ENGINE, 0xB8B8B8);
		box(e, -0.13, y0 - 0.02, z - 0.24, 0.13, y0 + 0.06, z + 0.24, Material.UNDERBODY, 0x808080);
		if (s.engineVoice >= 2 && s.engineVoice != 4) {
			// Vee: two leaning heads with red covers.
			for (int k = -1; k <= 1; k += 2) {
				double[][] head = {{k * 0.05, y0 + h * 0.5, z - 0.26}, {k * 0.24, y0 + h * 0.42, z - 0.26}, {k * 0.24, y0 + h * 0.42, z + 0.26}, {k * 0.05, y0 + h * 0.5, z + 0.26},
						{k * 0.12, y1 - 0.02, z - 0.25}, {k * 0.30, y1 - 0.10, z - 0.25}, {k * 0.30, y1 - 0.10, z + 0.25}, {k * 0.12, y1 - 0.02, z + 0.25}};
				if (k < 0) {
					for (int i = 0; i < 8; i += 4) {
						Collections.swap(java.util.Arrays.asList(head), i, i + 1);
						Collections.swap(java.util.Arrays.asList(head), i + 2, i + 3);
					}
				}
				hexa(e, head, Material.ENGINE, 0xD03020);
			}
			tube(e, new double[][] {{0, y1 - 0.03, z + 0.24}, {0, y1 + 0.005, z}, {0, y1 - 0.03, z - 0.24}}, 0.07, 8, Material.ENGINE, 0xE0E0E0, false);
		} else {
			box(e, -0.10, y0 + h * 0.62, z - 0.26, 0.10, y1 - 0.03, z + 0.26, Material.ENGINE, 0x4A4A4E);
			box(e, -0.075, y1 - 0.03, z - 0.24, 0.075, y1, z + 0.24, Material.ENGINE, 0x2C2C30);
			for (int i = 0; i < 4; i++) {
				double cz = z - 0.18 + i * 0.12;
				tube(e, new double[][] {{0.10, y1 - 0.10, cz}, {0.20, y1 - 0.13, cz}, {0.24, y0 + 0.15, cz}}, 0.022, 6, Material.CHROME, 0xA0988C, false);
			}
		}
		// Pulleys.
		tube(e, new double[][] {{0.07, y0 + 0.16, z + 0.27}, {0.07, y0 + 0.16, z + 0.31}}, 0.07, 12, Material.CHROME, 0x808080, false);
		tube(e, new double[][] {{-0.10, y0 + 0.28, z + 0.27}, {-0.10, y0 + 0.28, z + 0.31}}, 0.045, 10, Material.CHROME, 0x909090, false);

		// Radiator, battery, tanks and slam panel live on the body.
		double rz = Math.min(s.zFront - 0.30, Math.max(s.frontAxle + s.archRadius() + 0.06, z + 0.40));
		double ry = s.belt.at(rz) - 0.14;
		int nn = m.normals;
		double[][] rad = {{0.40, s.floorY + 0.06, rz}, {-0.40, s.floorY + 0.06, rz}, {-0.40, ry, rz}, {0.40, ry, rz}};
		int[] id = new int[4];
		for (int i = 0; i < 4; i++) {
			id[i] = m.vert(rad[i][0], rad[i][1], rad[i][2], Material.u(Material.RADIATOR, i == 1 || i == 2 ? 1 : 0), Material.v(Material.RADIATOR, i >= 2 ? 0 : 1), WHITE, body, nn);
		}
		m.quad(id[0], id[1], id[2], id[3], MeshData.PLAIN, -1);
		box(body, -0.42, ry, rz - 0.03, 0.42, ry + 0.035, rz + 0.05, Material.TRIM, WHITE);
		double by = s.belt.at(s.frontAxle) - 0.32;
		if (s.zFront - s.cowlZ > 0.9) {
			box(body, 0.44, by, z - 0.10, 0.62, by + 0.17, z + 0.16, Material.TRIM, 0xD0D0D0);
			box(body, -0.62, by, z - 0.05, -0.46, by + 0.15, z + 0.12, Material.ENGINE, 0xE8E8E0);
		}
	}

	// ------------------------------------------------------------------ bits and pieces

	private void details() {
		int fl = lattice.partIndex("door_fl");
		// Mirrors.
		double mz = Math.min(s.frontDoorFront - 0.10, mix(s.cowlZ, s.headerZ, 0.25));
		double my = s.belt.at(mz) + 0.055;
		double mx = shape.edgeX(mz);
		double[][] mir = {{mx + 0.05, my, mz - 0.05}, {mx + 0.23, my + 0.01, mz - 0.05}, {mx + 0.21, my + 0.01, mz + 0.06}, {mx + 0.05, my, mz + 0.08},
				{mx + 0.05, my + 0.12, mz - 0.05}, {mx + 0.23, my + 0.12, mz - 0.05}, {mx + 0.20, my + 0.11, mz + 0.04}, {mx + 0.05, my + 0.12, mz + 0.06}};
		mirrored(fl, mir, Material.PAINT, PAINTED);
		double[][] glass = {{mx + 0.065, my + 0.015, mz - 0.054}, {mx + 0.22, my + 0.02, mz - 0.054}, {mx + 0.22, my + 0.02, mz - 0.050}, {mx + 0.065, my + 0.015, mz - 0.050},
				{mx + 0.065, my + 0.108, mz - 0.054}, {mx + 0.22, my + 0.108, mz - 0.054}, {mx + 0.22, my + 0.108, mz - 0.050}, {mx + 0.065, my + 0.108, mz - 0.050}};
		mirrored(fl, glass, Material.CHROME, 0xD8E4F0);
		double[][] arm = {{mx - 0.04, my - 0.03, mz - 0.02}, {mx + 0.07, my + 0.01, mz - 0.02}, {mx + 0.07, my + 0.01, mz + 0.04}, {mx - 0.04, my - 0.03, mz + 0.05},
				{mx - 0.04, my + 0.01, mz - 0.02}, {mx + 0.07, my + 0.05, mz - 0.02}, {mx + 0.07, my + 0.05, mz + 0.04}, {mx - 0.04, my + 0.01, mz + 0.05}};
		mirrored(fl, arm, Material.TRIM, WHITE);

		// Door handles.
		handle(fl, s.frontDoorRear + 0.10);
		if (s.fourDoor) {
			handle(lattice.partIndex("door_rl"), s.rearDoorRear + 0.12);
		}

		// Plates.
		double[] p = new double[3];
		plate(bumperF, true, s.id.equals("stiletto") ? 0.50 : style.bumperTop - 0.075);
		plate(gate || s.bed() ? trunk : bumperR, false, gate ? Math.max(style.rearBumperTop, 0.42) + 0.16 : s.bed() ? 0.62 : style.rearBumperTop - 0.12);

		// Wipers.
		double wy = s.top.at(s.cowlZ) - 0.005;
		tube(body, new double[][] {{0.10, wy + 0.005, s.cowlZ + 0.10}, {0.62, wy + 0.0, s.cowlZ + 0.035}}, 0.009, 4, Material.TRIM, WHITE, false);
		tube(body, new double[][] {{-0.52, wy + 0.0, s.cowlZ + 0.06}, {0.02, wy + 0.012, s.cowlZ + 0.115}}, 0.009, 4, Material.TRIM, WHITE, false);

		// Rear-view mirror and aerial.
		double hz = s.headerZ + 0.10;
		box(body, -0.11, s.roofFront - 0.16, hz - 0.02, 0.11, s.roofFront - 0.09, hz + 0.015, Material.TRIM, WHITE);
		if (!s.bed()) {
			double az = s.rearHeaderZ + 0.12;
			double ay = shape.roofY(az);
			double[][] fin = {{-0.025, ay - 0.01, az - 0.10}, {0.025, ay - 0.01, az - 0.10}, {0.02, ay - 0.01, az + 0.08}, {-0.02, ay - 0.01, az + 0.08},
					{-0.006, ay + 0.055, az - 0.09}, {0.006, ay + 0.055, az - 0.09}, {0.004, ay + 0.0, az + 0.07}, {-0.004, ay + 0.0, az + 0.07}};
			hexa(body, fin, Material.PAINT, PAINTED);
		}

		if (style.splitter) {
			double[] q = new double[3];
			sheet(lines(0, shape.sAtX(s.halfWidth * 0.93, true), 0.10), new double[] {0, 1, 2, 3}, (u, v, o) -> {
				shape.band(u, 0.04, q);
				double k = v == 0 || v == 3 ? -0.10 : 0.075;
				double l = Math.hypot(q[0], q[2] - s.zFront + 0.9);
				o[0] = q[0] + q[0] / l * k;
				o[2] = q[2] + (q[2] - s.zFront + 0.9) / l * k;
				o[1] = q[1] - (v >= 2 ? 0.022 : 0.004);
			}, (u, v, o) -> flat(bumperF, Material.TRIM, 0xB0B0B0), 0, true, true);
			// Diffuser fins.
			for (int i = -2; i <= 2; i++) {
				box(bumperR, i * 0.2 - 0.008, s.bottom.at(s.zRear) - 0.05, s.zRear + 0.10, i * 0.2 + 0.008, s.bottom.at(s.zRear) + 0.08, s.zRear + 0.42, Material.TRIM, WHITE);
			}
		}
		if (style.spoiler) {
			double sy = s.top.at(s.zRear) + 0.23;
			double sz = s.zRear + 0.14;
			sheet(lines(0, 1, 0.25, 0.93), new double[] {0, 1, 2, 3, 4}, (u, v, o) -> {
				double[][] w = {{-0.13, 0.012}, {0.02, 0.030}, {0.14, 0.0}, {0.02, -0.006}, {-0.13, 0.012}};
				int i = (int) v;
				o[0] = u * s.halfWidth * 0.88;
				o[1] = sy + w[i][1] + (u > 0.94 ? -0.0 : 0);
				o[2] = sz + w[i][0];
			}, (u, v, o) -> flat(trunk, Material.TRIM, WHITE), 0, true, true);
			double[][] leg = {{0.52, sy - 0.26, sz - 0.03}, {0.545, sy - 0.26, sz - 0.03}, {0.545, sy - 0.26, sz + 0.11}, {0.52, sy - 0.26, sz + 0.11},
					{0.52, sy, sz - 0.07}, {0.545, sy, sz - 0.07}, {0.545, sy, sz + 0.05}, {0.52, sy, sz + 0.05}};
			mirrored(trunk, leg, Material.TRIM, WHITE);
			double[][] end = {{s.halfWidth * 0.88, sy - 0.06, sz - 0.14}, {s.halfWidth * 0.88 + 0.012, sy - 0.06, sz - 0.14}, {s.halfWidth * 0.88 + 0.012, sy - 0.04, sz + 0.15}, {s.halfWidth * 0.88, sy - 0.04, sz + 0.15},
					{s.halfWidth * 0.88, sy + 0.05, sz - 0.14}, {s.halfWidth * 0.88 + 0.012, sy + 0.05, sz - 0.14}, {s.halfWidth * 0.88 + 0.012, sy + 0.03, sz + 0.15}, {s.halfWidth * 0.88, sy + 0.03, sz + 0.15}};
			mirrored(trunk, end, Material.PAINT, PAINTED);
		}
		if (style.bullBar) {
			shape.band(0, 0.45, p);
			double bz = p[2] + 0.10;
			double b0 = s.bottom.at(s.zFront) + 0.02;
			double b1 = s.belt.at(s.zFront) - 0.10;
			tube(bumperF, new double[][] {{0.44, b0, bz - 0.12}, {0.46, b0 + 0.12, bz}, {0.44, b1 - 0.10, bz + 0.01}, {0.34, b1, bz - 0.01}, {0, b1 + 0.015, bz}}, 0.034, 8, Material.CHROME, style.darkBumpers ? 0x303034 : 0xC8C8C8, true);
			tube(bumperF, new double[][] {{0.45, mix(b0, b1, 0.45), bz}, {0, mix(b0, b1, 0.45), bz + 0.01}}, 0.026, 8, Material.CHROME, style.darkBumpers ? 0x303034 : 0xC8C8C8, true);
		}
		if (style.lightBar) {
			double rz = s.headerZ - 0.12;
			double ry = shape.roofY(rz) + 0.02;
			box(body, -0.58, ry, rz - 0.04, 0.58, ry + 0.035, rz + 0.03, Material.TRIM, WHITE);
			for (int i = 0; i < 5; i++) {
				double cx = -0.46 + i * 0.23;
				lamp(body, cx, ry + 0.095, rz + 0.05, 0.075);
			}
			// Roll hoop behind the cab.
			double hx = s.halfWidth * 0.80;
			double hy = s.belt.at(s.backZ);
			double top = s.roofRear + 0.03;
			double zz = s.backZ - 0.16;
			tube(body, new double[][] {{hx, hy, zz}, {hx - 0.06, mix(hy, top, 0.7), zz}, {hx - 0.16, top, zz}, {0, top + 0.02, zz}}, 0.036, 8, Material.CHROME, 0x2C2C30, true);
			tube(body, new double[][] {{hx - 0.12, top - 0.04, zz}, {hx, hy, zz - 0.75}}, 0.030, 8, Material.CHROME, 0x2C2C30, true);
		}
		if (style.stacks) {
			double zz = s.backZ - 0.10;
			tube(body, new double[][] {{0.62, s.belt.at(zz) - 0.4, zz}, {0.62, s.roofMid + 0.30, zz}, {0.62, s.roofMid + 0.42, zz - 0.08}}, 0.055, 10, Material.CHROME, 0xD0D0D0, true);
		}
	}

	private void lamp(int part, double x, double y, double z, double r) {
		int n = (int) Math.max(6, 10 / detail);
		int nn = m.normals;
		int c = m.vert(x, y, z, Material.u(Material.HEADLIGHT, 0.3), Material.v(Material.HEADLIGHT, 0.5), WHITE, part, nn);
		int[] ring = new int[n];
		for (int i = 0; i < n; i++) {
			double a = 2 * Math.PI * i / n;
			ring[i] = m.vert(x + Math.cos(a) * r, y + Math.sin(a) * r, z, Material.u(Material.HEADLIGHT, 0.3 + Math.cos(a) * 0.2), Material.v(Material.HEADLIGHT, 0.5 + Math.sin(a) * 0.4), WHITE, part, nn);
		}
		for (int i = 0; i < n; i += 2) {
			m.quad(c, ring[i], ring[(i + 1) % n], ring[(i + 2) % n], MeshData.HEADLAMP, Fragile.HEAD_LEFT);
		}
		tube(part, new double[][] {{x, y, z - 0.07}, {x, y, z + 0.004}}, r * 1.06, 10, Material.TRIM, WHITE, false);
	}

	private void handle(int part, double z) {
		double y = s.belt.at(z) - 0.13;
		double x = shape.sideX(z, y);
		double[][] c = {{x - 0.01, y - 0.014, z - 0.07}, {x + 0.022, y - 0.010, z - 0.07}, {x + 0.022, y - 0.010, z + 0.07}, {x - 0.01, y - 0.014, z + 0.07},
				{x - 0.01, y + 0.014, z - 0.07}, {x + 0.022, y + 0.012, z - 0.07}, {x + 0.022, y + 0.012, z + 0.07}, {x - 0.01, y + 0.014, z + 0.07}};
		mirrored(part, c, style.darkBumpers ? Material.TRIM : Material.CHROME, WHITE);
	}

	private void mirrored(int part, double[][] c, int tile, int rgb) {
		hexa(part, c, tile, rgb);
		double[][] o = new double[8][];
		int[] map = {1, 0, 3, 2, 5, 4, 7, 6};
		for (int i = 0; i < 8; i++) {
			double[] p = c[map[i]];
			o[i] = new double[] {-p[0], p[1], p[2]};
		}
		hexa(mirrorPart(part), o, tile, rgb);
	}

	private void plate(int part, boolean front, double v) {
		double[] a = new double[3];
		double[] b = new double[3];
		double w = 0.24;
		double sEnd = front ? shape.sAtX(w, true) : shape.sAtX(w, false);
		double sMid = front ? 0 : shape.length;
		double span = 0.115 / (s.belt.at(front ? s.zFront : s.zRear) - s.bottom.at(front ? s.zFront : s.zRear));
		shape.band(sMid, v - span / 2, a);
		shape.band(sMid, v + span / 2, b);
		double z0 = a[2] + (front ? 0.012 : -0.012);
		double z1 = b[2] + (front ? 0.012 : -0.012);
		double k = front ? 1 : -1;
		double[][] c = {{-w * k, a[1], z0}, {w * k, a[1], z0}, {w * k, b[1], z1}, {-w * k, b[1], z1}};
		int n = m.normals;
		int[] id = new int[4];
		for (int i = 0; i < 4; i++) {
			id[i] = m.vert(c[i][0], c[i][1], c[i][2], Material.u(Material.PLATE, i == 1 || i == 2 ? 1 : 0), Material.v(Material.PLATE, i >= 2 ? 0 : 1), WHITE, part, n);
		}
		m.quad(id[0], id[1], id[2], id[3], MeshData.PLAIN, -1);
	}
}
