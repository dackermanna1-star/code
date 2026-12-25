package dev.crumplezone.vehicle;

import dev.crumplezone.physics.Lattice;
import dev.crumplezone.physics.Lattice.Latch;
import dev.crumplezone.physics.Lattice.Part;
import dev.crumplezone.physics.Lattice.WheelMount;
import dev.crumplezone.physics.SoftBody;

import java.util.ArrayList;
import java.util.List;
import java.util.TreeSet;
import java.util.function.IntPredicate;

/** Generates the node/beam structure of a vehicle from its shape. */
public final class LatticeBuilder {
	private static final double HUB_MASS = 26;

	private final VehicleSpec s;
	private final BodyShape shape;

	private record Node(double x, double y, double z, double weight, int part) {
	}

	private static final class Beam {
		int a;
		int b;
		double ea;
		double yield;
		double breakStrain;
		double strength;
		byte type;
		int latch = -1;
		double crush = 2;
		double rest = -1;
	}

	/** Nodes of one cross-section; -1 where a position does not exist. */
	private static final class Station {
		double z;
		boolean cabin;
		boolean arch;
		int f0;
		int fl;
		int fr;
		int sl = -1;
		int sr = -1;
		int ml = -1;
		int mr = -1;
		int bl;
		int br;
		int il = -1;
		int ir = -1;
		int t = -1;
	}

	private final List<Node> nodes = new ArrayList<>();
	private final List<Beam> beams = new ArrayList<>();
	private final List<int[]> tris = new ArrayList<>();
	private final List<Part> parts = new ArrayList<>();
	private final List<Latch> latches = new ArrayList<>();
	private final double[] partMass = new double[32];
	private final List<Station> stations = new ArrayList<>();
	private final java.util.Set<Integer> pickups = new java.util.HashSet<>();
	private int part;

	private LatticeBuilder(VehicleSpec s, BodyShape shape) {
		this.s = s;
		this.shape = shape;
	}

	public static Lattice build(VehicleSpec spec, BodyShape shape) {
		return new LatticeBuilder(spec, shape).run();
	}

	private int node(double x, double y, double z, double w) {
		nodes.add(new Node(x, y, z, w, part));
		return nodes.size() - 1;
	}

	private void begin(double mass) {
		partMass[part] = mass;
	}

	private void end(String name, int first) {
		parts.add(new Part(name, first, nodes.size() - first));
		part++;
	}

	private double dist(int a, int b) {
		Node p = nodes.get(a);
		Node q = nodes.get(b);
		return Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y) + (p.z - q.z) * (p.z - q.z));
	}

	private Beam beam(int a, int b, double ea, double yield, double breakStrain, double strength) {
		Beam m = new Beam();
		m.a = a;
		m.b = b;
		m.ea = ea;
		m.yield = yield;
		m.breakStrain = breakStrain;
		m.strength = strength;
		beams.add(m);
		return m;
	}

	private void web(int first, int last, double radius, double ea, double yield, double breakStrain) {
		for (int a = first; a < last; a++) {
			for (int b = a + 1; b < last; b++) {
				if (dist(a, b) < radius) {
					beam(a, b, ea, yield, breakStrain, yield * 6);
				}
			}
		}
	}

	private void quad(int a, int b, int c, int d) {
		if (a < 0 || b < 0 || c < 0 || d < 0) {
			return;
		}
		tris.add(new int[] {a, b, c});
		tris.add(new int[] {a, c, d});
	}

	private void tri(int a, int b, int c) {
		if (a >= 0 && b >= 0 && c >= 0) {
			tris.add(new int[] {a, b, c});
		}
	}

	private Lattice run() {
		int first = nodes.size();
		begin(0);
		stationsAndFloor();
		int roofFirst = nodes.size();
		List<int[]> roof = roof();
		bodyBeams(first, roofFirst);
		roofBraces(roof);
		bodyShell(roof);
		int bodyEnd = nodes.size();
		end("body", first);

		engine(bodyEnd);
		hood(bodyEnd);
		rearLid(bodyEnd, roof);
		door("door_fl", 1, s.frontDoorFront, s.frontDoorRear, bodyEnd);
		door("door_fr", -1, s.frontDoorFront, s.frontDoorRear, bodyEnd);
		if (s.fourDoor) {
			door("door_rl", 1, s.frontDoorRear, s.rearDoorRear, bodyEnd);
			door("door_rr", -1, s.frontDoorRear, s.rearDoorRear, bodyEnd);
		}
		bumper(true, bodyEnd);
		bumper(false, bodyEnd);

		first = nodes.size();
		begin(HUB_MASS * 4 * Math.pow(s.wheelRadius / 0.37, 2));
		int[] hubs = {
				node(s.frontTrack / 2, s.wheelRadius, s.frontAxle, 1),
				node(-s.frontTrack / 2, s.wheelRadius, s.frontAxle, 1),
				node(s.rearTrack / 2, s.wheelRadius, s.rearAxle, 1),
				node(-s.rearTrack / 2, s.wheelRadius, s.rearAxle, 1)};
		end("wheels", first);
		return finish(hubs, bodyEnd);
	}

	private void stationsAndFloor() {
		double ra = s.archRadius();
		TreeSet<Double> zs = new TreeSet<>(java.util.Comparator.reverseOrder());
		double nose = s.zFront - 0.17;
		double ff = s.frontAxle + ra + 0.05;
		double fr = s.frontAxle - ra - 0.05;
		double rf = s.rearAxle + ra + 0.05;
		double rr = s.rearAxle - ra - 0.05;
		double tail = s.zRear + 0.15;
		zs.add(nose);
		if (nose - ff > 0.12) {
			zs.add(ff);
		}
		if (nose - ff > 0.55) {
			zs.add((nose + ff) / 2);
		}
		zs.add(s.frontAxle);
		zs.add(fr);
		int n = (int) Math.max(1, Math.round((fr - rf) / 0.44));
		for (int i = 1; i < n; i++) {
			zs.add(BodyShape.mix(fr, rf, (double) i / n));
		}
		zs.add(rf);
		zs.add(s.rearAxle);
		if (rr - tail > 0.12) {
			zs.add(rr);
		}
		int m = (int) Math.floor((rr - tail) / 0.5);
		for (int i = 1; i <= m; i++) {
			zs.add(BodyShape.mix(rr, tail, (double) i / (m + 1)));
		}
		zs.add(tail);

		double w = s.halfWidth;
		for (double z : zs) {
			Station q = new Station();
			q.z = z;
			q.arch = Math.abs(z - s.frontAxle) < ra || Math.abs(z - s.rearAxle) < ra;
			q.cabin = z <= s.cowlZ + 0.12 && z >= s.backZ - 0.05;
			boolean open = q.cabin && !q.arch;
			double yb = s.bottom.at(z) + 0.03;
			double belt = s.belt.at(z);
			double inset = open ? 0.09 : 0.02;
			double fy = Math.max(s.floorY, yb - 0.02);
			q.f0 = node(0, fy, z, 1.8);
			double xi = Math.min(0.45 * w, shape.sideX(z, yb) - 0.12);
			q.fl = node(xi, fy, z, 1.8);
			q.fr = node(-xi, fy, z, 1.8);
			if (!q.arch) {
				double x = shape.sideX(z, yb + 0.05) - 0.02;
				q.sl = node(x, yb + 0.02, z, 1.5);
				q.sr = node(-x, yb + 0.02, z, 1.5);
			}
			double my = q.arch ? s.archY() + ra - 0.02 : yb + 0.48 * (belt - yb);
			if (my < belt - 0.12) {
				double x = shape.sideX(z, my) - inset;
				q.ml = node(x, my, z, 1.0);
				q.mr = node(-x, my, z, 1.0);
			}
			double x = shape.edgeX(z) - (open ? 0.03 : 0.01);
			q.bl = node(x, belt - 0.01, z, 0.9);
			q.br = node(-x, belt - 0.01, z, 0.9);
			boolean axle = z == s.frontAxle || z == s.rearAxle;
			if (!q.cabin || axle) {
				double track = z == s.rearAxle ? s.rearTrack : s.frontTrack;
				double ix = axle ? Math.min(track / 2 - 0.23, 0.72 * w) : 0.5 * w;
				double iy = Math.max(axle ? s.wheelRadius + 0.42 : 0, belt - 0.13);
				q.il = node(ix, iy, z, 1.3);
				q.ir = node(-ix, iy, z, 1.3);
			}
			if (!q.cabin) {
				q.t = node(0, belt - 0.13, z, 0.7);
			}
			stations.add(q);
		}
	}

	/** Roof bows from front to rear, each {left, centre, right}. */
	private List<int[]> roof() {
		List<int[]> r = new ArrayList<>();
		int n = (int) Math.max(1, Math.round((s.headerZ - s.rearHeaderZ) / 0.5));
		double drop = shape.roofEdgeDrop();
		for (int i = 0; i <= n; i++) {
			double z = BodyShape.mix(s.headerZ, s.rearHeaderZ, (double) i / n);
			double y = shape.roofY(z);
			r.add(new int[] {node(s.roofHalf * 0.97, y - drop, z, 0.55), node(0, y, z, 0.5), node(-s.roofHalf * 0.97, y - drop, z, 0.55)});
		}
		pillar(s.cowlZ, s.headerZ);
		pillar(s.backZ, s.rearHeaderZ);
		return r;
	}

	private void pillar(double z0, double z1) {
		double x = (shape.edgeX(z0) + s.roofHalf) / 2;
		double y = (s.belt.at(z0) + shape.roofY(z1) - shape.roofEdgeDrop()) / 2;
		double z = (z0 + z1) / 2;
		node(x, y, z, 0.6);
		node(-x, y, z, 0.6);
	}

	private void bodyBeams(int first, int roofFirst) {
		double ra = s.archRadius();
		double k = s.structure;
		int end = nodes.size();
		for (int a = first; a < end; a++) {
			for (int b = a + 1; b < end; b++) {
				double d = dist(a, b);
				if (d > 0.78) {
					continue;
				}
				double z = (nodes.get(a).z + nodes.get(b).z) / 2;
				boolean ar = a >= roofFirst;
				boolean br = b >= roofFirst;
				double ea;
				double y;
				double brk = 0.7;
				if (ar && br) {
					ea = 5e5;
					y = 13000;
				} else if (ar != br) {
					// Window openings: only the pillars carry real load.
					boolean post = s.panelSides || z > s.headerZ - 0.1 || z < s.rearHeaderZ + 0.1;
					ea = post ? 5e5 : 1.6e5;
					y = post ? 15000 : 4200;
				} else if (z > s.frontAxle + ra) {
					ea = 2.4e5;
					y = 5200;
					brk = 0.9;
				} else if (z > s.frontAxle - ra * 0.6) {
					ea = 6e5;
					y = 14500;
				} else if (z > s.rearAxle + ra * 0.7) {
					ea = 1.2e6;
					y = 42000;
				} else if (z > s.rearAxle - ra) {
					ea = 7e5;
					y = 20000;
				} else {
					ea = 2.6e5;
					y = 6500;
					brk = 0.9;
				}
				beam(a, b, ea * k, y * k, brk, y * k * 6);
			}
		}
		for (Station q : stations) {
			double z = q.z;
			boolean soft = z > s.frontAxle + ra || z < s.rearAxle - ra;
			double ea = (soft ? 2.4e5 : 7e5) * k;
			double y = (soft ? 3500 : 16000) * k;
			beam(q.bl, q.br, ea, y, 0.7, y * 6);
			beam(q.fl, q.br, ea, y * 0.7, 0.7, y * 6);
			beam(q.fr, q.bl, ea, y * 0.7, 0.7, y * 6);
			if (q.ml >= 0) {
				beam(q.ml, q.mr, ea, y, 0.7, y * 6);
			}
			if (q.il >= 0) {
				beam(q.il, q.ir, ea, y, 0.7, y * 6);
				beam(q.il, q.fr, ea, y, 0.7, y * 6);
				beam(q.ir, q.fl, ea, y, 0.7, y * 6);
			}
		}
	}

	/** A roof skin on its own is a flat sheet that snaps through; tie each bow to the floor pan and shoulders. */
	private void roofBraces(List<int[]> roof) {
		double k = s.structure;
		for (int i = 0; i < roof.size(); i++) {
			int[] r = roof.get(i);
			double z = nodes.get(r[1]).z;
			Station q = null;
			for (Station c : stations) {
				if (c.cabin && (q == null || Math.abs(c.z - z) < Math.abs(q.z - z))) {
					q = c;
				}
			}
			double y = 9000 * k;
			beam(r[1], q.bl, 4.5e5 * k, y, 0.7, y * 6);
			beam(r[1], q.br, 4.5e5 * k, y, 0.7, y * 6);
			beam(r[0], q.br, 4.5e5 * k, y, 0.7, y * 6);
			beam(r[2], q.bl, 4.5e5 * k, y, 0.7, y * 6);
			beam(r[0], r[2], 4.5e5 * k, y, 0.7, y * 6);
			beam(r[1], q.f0, 5e5 * k, y * 0.8, 0.7, y * 6);
			beam(r[0], q.fl, 5e5 * k, y * 0.8, 0.7, y * 6);
			beam(r[2], q.fr, 5e5 * k, y * 0.8, 0.7, y * 6);
			if (i + 1 < roof.size()) {
				int[] n = roof.get(i + 1);
				beam(r[0], n[2], 4.5e5 * k, y, 0.7, y * 6);
				beam(r[2], n[0], 4.5e5 * k, y, 0.7, y * 6);
			}
			if (i + 2 < roof.size()) {
				int[] n = roof.get(i + 2);
				for (int c = 0; c < 3; c++) {
					beam(r[c], n[c], 5e5 * k, y, 0.7, y * 6);
				}
			}
		}
	}

	private void bodyShell(List<int[]> roof) {
		for (int i = 0; i + 1 < stations.size(); i++) {
			Station a = stations.get(i);
			Station b = stations.get(i + 1);
			// Floor, seen from below.
			quad(a.f0, a.fl, b.fl, b.f0);
			quad(a.fr, a.f0, b.f0, b.fr);
			if (a.sl >= 0 && b.sl >= 0) {
				quad(a.fl, a.sl, b.sl, b.fl);
				quad(a.sr, a.fr, b.fr, b.sr);
			}
			side(a, b, true);
			side(a, b, false);
			// Bonnet-height deck under the panels.
			if (a.il >= 0 && b.il >= 0 && a.t >= 0 && b.t >= 0) {
				quad(a.il, a.t, b.t, b.il);
				quad(a.t, a.ir, b.ir, b.t);
				quad(a.bl, a.il, b.il, b.bl);
				quad(a.ir, a.br, b.br, b.ir);
			}
		}
		cap(stations.get(0), true);
		cap(stations.get(stations.size() - 1), false);
		for (int i = 0; i + 1 < roof.size(); i++) {
			int[] a = roof.get(i);
			int[] b = roof.get(i + 1);
			quad(a[0], a[1], b[1], b[0]);
			quad(a[1], a[2], b[2], b[1]);
		}
		// Glasshouse sides and screens.
		List<Station> cab = stations.stream().filter(q -> q.cabin).toList();
		Station c0 = cab.get(0);
		Station c1 = cab.get(cab.size() - 1);
		int[] r0 = roof.get(0);
		int[] r1 = roof.get(roof.size() - 1);
		quad(c0.br, r0[2], r0[0], c0.bl);
		tri(r0[2], r0[1], r0[0]);
		quad(c1.bl, r1[0], r1[2], c1.br);
		tri(r1[0], r1[1], r1[2]);
		int i = 0;
		int j = 0;
		while (i + 1 < cab.size() || j + 1 < roof.size()) {
			boolean low = j + 1 >= roof.size() || i + 1 < cab.size() && cab.get(i + 1).z > nodes.get(roof.get(j + 1)[0]).z;
			if (low) {
				tri(cab.get(i).bl, roof.get(j)[0], cab.get(i + 1).bl);
				tri(cab.get(i).br, cab.get(i + 1).br, roof.get(j)[2]);
				i++;
			} else {
				tri(cab.get(i).bl, roof.get(j)[0], roof.get(j + 1)[0]);
				tri(cab.get(i).br, roof.get(j + 1)[2], roof.get(j)[2]);
				j++;
			}
		}
	}

	private void side(Station a, Station b, boolean left) {
		int as = left ? a.sl : a.sr;
		int bs = left ? b.sl : b.sr;
		int am = left ? a.ml : a.mr;
		int bm = left ? b.ml : b.mr;
		int ab = left ? a.bl : a.br;
		int bb = left ? b.bl : b.br;
		int am2 = am >= 0 ? am : ab;
		int bm2 = bm >= 0 ? bm : bb;
		if (as >= 0 && bs >= 0) {
			face(as, am2, bm2, bs, left);
		} else if (as >= 0) {
			face(as, am2, bm2, bm2, left);
		} else if (bs >= 0) {
			face(am2, am2, bm2, bs, left);
		}
		if (am >= 0 || bm >= 0) {
			face(am2, ab, bb, bm2, left);
		}
	}

	private void face(int a, int b, int c, int d, boolean left) {
		int[][] t = {{a, b, c}, {a, c, d}};
		for (int[] q : t) {
			if (q[0] != q[1] && q[1] != q[2] && q[0] != q[2]) {
				tris.add(left ? q : new int[] {q[0], q[2], q[1]});
			}
		}
	}

	private void cap(Station q, boolean front) {
		int[][] t = {
				{q.f0, q.fl, q.t}, {q.fl, q.il, q.t}, {q.fl, q.sl, q.ml}, {q.fl, q.ml, q.il}, {q.ml, q.bl, q.il},
				{q.f0, q.t, q.fr}, {q.fr, q.t, q.ir}, {q.fr, q.mr, q.sr}, {q.fr, q.ir, q.mr}, {q.mr, q.ir, q.br}};
		for (int[] v : t) {
			if (front) {
				tri(v[0], v[1], v[2]);
			} else {
				tri(v[0], v[2], v[1]);
			}
		}
	}

	/** Joins a node to its nearest neighbours in a range. */
	private void attach(int n, int first, int last, int count, double maxDist, double ea, double yield, double breakStrain, double strength, int latch,
			IntPredicate filter) {
		List<Integer> c = new ArrayList<>();
		for (int i = first; i < last; i++) {
			if (dist(n, i) < maxDist && (filter == null || filter.test(i))) {
				c.add(i);
			}
		}
		c.sort(java.util.Comparator.comparingDouble(i -> dist(n, i)));
		for (int i = 0; i < Math.min(count, c.size()); i++) {
			Beam b = beam(n, c.get(i), ea, yield, breakStrain, strength);
			b.latch = latch;
			b.crush = breakStrain;
		}
	}

	private int engineFirst;

	private void engine(int bodyEnd) {
		int first = nodes.size();
		engineFirst = first;
		begin(s.engineMass);
		double y0 = s.floorY + 0.05;
		double y1 = Math.min(s.belt.at(s.engineZ) - 0.12, y0 + 0.46);
		for (double z : new double[] {s.engineZ + 0.27, s.engineZ - 0.27}) {
			for (double y : new double[] {y0, y1}) {
				node(0.24, y, z, 1);
				node(-0.24, y, z, 1);
			}
		}
		int end = nodes.size();
		web(first, end, 2, 2.5e6, 160000, 0.5);
		for (int i = first; i < end; i++) {
			attach(i, 0, bodyEnd, 5, 1.0, 4e5, 11000, 0.5, 42000, -1, null);
		}
		quad(first, first + 2, first + 3, first + 1);
		quad(first + 2, first + 6, first + 7, first + 3);
		end("engine", first);
	}

	private void hood(int bodyEnd) {
		double z0 = s.zFront - s.noseProfile.at(1) - 0.05;
		double z1 = s.cowlZ + 0.03;
		if (z0 - z1 < 0.3) {
			return;
		}
		int latch = latches.size();
		int first = nodes.size();
		begin(17);
		int[][] g = new int[3][3];
		for (int i = 0; i < 3; i++) {
			double z = BodyShape.mix(z0, z1, i / 2.0);
			double x = shape.edgeX(z) * 0.80;
			g[i][0] = node(x, shape.topY(0.80, z), z, 1);
			g[i][1] = node(0, shape.topY(0, z), z, 1);
			g[i][2] = node(-x, shape.topY(0.80, z), z, 1);
		}
		for (int i = 0; i < 3; i++) {
			double z = BodyShape.mix(z0, z1, i / 2.0);
			double x = shape.edgeX(z) * 0.42;
			node(x, shape.topY(0.42, z) - 0.075, z, 1);
			node(-x, shape.topY(0.42, z) - 0.075, z, 1);
		}
		int end = nodes.size();
		web(first, end, 1.15, 1.3e5, 1900, 0.8);
		grid(g);
		for (int c : new int[] {0, 2}) {
			attach(g[2][c], 0, bodyEnd, 4, 0.7, 3e5, 7000, 0.28, 10500, -1, null);
		}
		attach(g[0][1], 0, bodyEnd, 4, 0.8, 2.5e5, 5200, 0.25, 7800, latch, null);
		for (int i = 0; i < 2; i++) {
			for (int c : new int[] {0, 2}) {
				rest(g[i][c], bodyEnd, 2, true);
			}
		}
		rest(g[0][1], bodyEnd, 1, true);
		int[] strap = {g[0][1], nearest(0, s.belt.at(z1) - 0.13, z1, bodyEnd)};
		rope(strap[0], strap[1], 1.0, (z0 - z1) * 1.02, 6500);
		double[] handle = {0, s.top.at(z0), s.zFront};
		latches.add(new Latch("hood", part, handle, new double[] {0, 1, 0}));
		end("hood", first);
	}

	/** Panel stops: beams that only push. */
	private void rest(int n, int bodyEnd, int count, boolean below) {
		Node p = nodes.get(n);
		attach(n, 0, bodyEnd, count, 0.9, 1.4e5, 1e9, 9, 9000, -1, i -> !below || nodes.get(i).y < p.y - 0.09);
		for (int i = beams.size() - 1, c = 0; i >= 0 && c < count; i--, c++) {
			if (beams.get(i).a == n && beams.get(i).yield == 1e9) {
				beams.get(i).type = Lattice.SUPPORT;
			}
		}
	}

	private void rope(int a, int b, double scale, double length, double strength) {
		Beam m = beam(a, b, 5e4, 1e9, 9, strength);
		m.type = Lattice.ROPE;
		m.rest = length * scale;
	}

	private int nearest(double x, double y, double z, int end) {
		int best = 0;
		double bd = 1e9;
		for (int i = 0; i < end; i++) {
			Node p = nodes.get(i);
			double d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) + (p.z - z) * (p.z - z);
			if (d < bd) {
				bd = d;
				best = i;
			}
		}
		return best;
	}

	private void grid(int[][] g) {
		for (int i = 0; i + 1 < g.length; i++) {
			for (int j = 0; j + 1 < g[i].length; j++) {
				quad(g[i][j], g[i][j + 1], g[i + 1][j + 1], g[i + 1][j]);
			}
		}
	}

	private void rearLid(int bodyEnd, List<int[]> roof) {
		int latch = latches.size();
		int first = nodes.size();
		begin(s.layout == VehicleSpec.Layout.VAN ? 34 : 18);
		int[][] g = new int[3][3];
		boolean up = s.layout == VehicleSpec.Layout.HATCH || s.layout == VehicleSpec.Layout.VAN;
		if (up) {
			// Tailgate, hinged on the roof.
			double yt = shape.roofY(s.rearHeaderZ) - 0.05;
			double yb = s.bottom.at(s.zRear) + 0.42 * (s.belt.at(s.zRear) - s.bottom.at(s.zRear));
			double yBelt = s.belt.at(s.zRear);
			double[] ys = {yt, yBelt, yb};
			double[] zs = {s.rearHeaderZ - 0.03, s.zRear + s.tailProfile.at(1), s.zRear + 0.03};
			double[] xs = {s.roofHalf * 0.86, s.halfWidth * 0.78, s.halfWidth * 0.78};
			for (int i = 0; i < 3; i++) {
				g[i][0] = node(xs[i], ys[i], zs[i], 1);
				g[i][1] = node(0, ys[i], zs[i], 1);
				g[i][2] = node(-xs[i], ys[i], zs[i], 1);
			}
			for (int i = 0; i < 3; i++) {
				node(xs[i] * 0.5, ys[i], zs[i] + 0.10, 1);
				node(-xs[i] * 0.5, ys[i], zs[i] + 0.10, 1);
			}
		} else if (s.layout == VehicleSpec.Layout.PICKUP) {
			double y1 = s.belt.at(s.zRear);
			double y0 = s.bottom.at(s.zRear) + 0.36 * (y1 - s.bottom.at(s.zRear));
			for (int i = 0; i < 3; i++) {
				double y = BodyShape.mix(y0, y1, i / 2.0);
				double z = s.zRear + 0.05;
				g[i][0] = node(s.halfWidth * 0.80, y, z, 1);
				g[i][1] = node(0, y, z, 1);
				g[i][2] = node(-s.halfWidth * 0.80, y, z, 1);
			}
			for (int i = 0; i < 3; i++) {
				double y = BodyShape.mix(y0, y1, i / 2.0);
				node(s.halfWidth * 0.4, y, s.zRear + 0.12, 1);
				node(-s.halfWidth * 0.4, y, s.zRear + 0.12, 1);
			}
		} else {
			double z0 = s.backZ - 0.06;
			double z1 = s.zRear + s.tailProfile.at(1) + 0.04;
			for (int i = 0; i < 3; i++) {
				double z = BodyShape.mix(z0, z1, i / 2.0);
				double x = shape.edgeX(z) * 0.80;
				g[i][0] = node(x, shape.topY(0.80, z), z, 1);
				g[i][1] = node(0, shape.topY(0, z), z, 1);
				g[i][2] = node(-x, shape.topY(0.80, z), z, 1);
			}
			for (int i = 0; i < 3; i++) {
				double z = BodyShape.mix(z0, z1, i / 2.0);
				double x = shape.edgeX(z) * 0.42;
				node(x, shape.topY(0.42, z) - 0.075, z, 1);
				node(-x, shape.topY(0.42, z) - 0.075, z, 1);
			}
		}
		int end = nodes.size();
		web(first, end, 1.25, up ? 2.2e5 : 1.3e5, up ? 4200 : 2300, 0.8);
		if (s.layout == VehicleSpec.Layout.PICKUP) {
			for (int i = 0; i < 2; i++) {
				for (int j = 0; j < 2; j++) {
					quad(g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]);
				}
			}
		} else {
			grid(g);
		}
		for (int c : new int[] {0, 2}) {
			attach(g[0][c], 0, bodyEnd, 4, 0.8, 3e5, 7000, 0.28, 10500, -1, null);
		}
		int catchNode = g[2][1];
		attach(catchNode, 0, bodyEnd, 4, 1.0, 2.5e5, 5200, 0.25, 8500, latch, null);
		if (s.layout == VehicleSpec.Layout.PICKUP) {
			attach(g[2][0], 0, bodyEnd, 2, 0.6, 2.5e5, 5200, 0.25, 8500, latch, null);
			attach(g[2][2], 0, bodyEnd, 2, 0.6, 2.5e5, 5200, 0.25, 8500, latch, null);
		}
		Node cn = nodes.get(catchNode);
		for (int c = 0; c < 3; c++) {
			int n = g[2][c];
			attach(n, 0, bodyEnd, 2, 1.1, 1.4e5, 1e9, 9, 9000, -1, up || s.bed() ? i -> nodes.get(i).z > cn.z + 0.05 : i -> nodes.get(i).y < nodes.get(n).y - 0.09);
			for (int i = beams.size() - 1; i >= 0 && beams.get(i).a == n && beams.get(i).yield == 1e9; i--) {
				beams.get(i).type = Lattice.SUPPORT;
			}
		}
		Node top = nodes.get(g[0][1]);
		int anchor = nearest(cn.x, cn.y, cn.z, bodyEnd);
		double len = Math.sqrt((top.y - cn.y) * (top.y - cn.y) + (top.z - cn.z) * (top.z - cn.z));
		rope(catchNode, anchor, 1, dist(catchNode, anchor) + len * (up ? 1.15 : 1.0), 6500);
		double[] dir = s.bed() ? new double[] {0, 0, -1} : up ? new double[] {0, 0.6, -1} : new double[] {0, 1, 0};
		latches.add(new Latch("trunk", part, new double[] {cn.x, cn.y, s.zRear}, dir));
		end("trunk", first);
	}

	private void door(String name, int sign, double z0, double z1, int bodyEnd) {
		int latch = latches.size();
		int first = nodes.size();
		begin(24);
		int[][] g = new int[3][3];
		for (int i = 0; i < 3; i++) {
			double z = BodyShape.mix(z0 - 0.03, z1 + 0.03, i / 2.0);
			double yb = s.bottom.at(z) + 0.11;
			double yt = s.belt.at(z) - 0.01;
			for (int j = 0; j < 3; j++) {
				double y = BodyShape.mix(yb, yt, j / 2.0);
				g[i][j] = node(sign * shape.sideX(z, y), y, z, 1);
			}
		}
		int[] inner = new int[3];
		for (int i = 0; i < 3; i++) {
			double z = BodyShape.mix(z0 - 0.03, z1 + 0.03, i / 2.0);
			double y = BodyShape.mix(s.bottom.at(z) + 0.11, s.belt.at(z), 0.5);
			inner[i] = node(sign * (shape.sideX(z, y) - 0.13), y, z, 1);
		}
		double zm = Math.max(s.rearHeaderZ, Math.min(s.headerZ, (z0 + z1) / 2));
		int frame = node(sign * (s.roofHalf + 0.01), shape.roofY(zm) - shape.roofEdgeDrop() - 0.05, zm, 0.6);
		int end = nodes.size();
		web(first, frame, 1.2, 1.6e5, 2600, 0.8);
		for (int i = 0; i < 3; i++) {
			beam(frame, g[i][2], 1e5, 1500, 0.8, 7000);
			beam(frame, inner[i], 1e5, 1500, 0.8, 7000);
		}
		for (int i = 0; i < 2; i++) {
			for (int j = 0; j < 2; j++) {
				face(g[i][j], g[i][j + 1], g[i + 1][j + 1], g[i + 1][j], sign > 0);
			}
		}
		for (int j : new int[] {0, 2}) {
			attach(g[0][j], 0, bodyEnd, 4, 0.75, 3e5, 8000, 0.28, 12500, -1, null);
		}
		attach(g[2][1], 0, bodyEnd, 4, 0.75, 2.5e5, 6500, 0.25, 10500, latch, null);
		attach(g[2][2], 0, bodyEnd, 2, 0.6, 2.5e5, 5500, 0.25, 9000, latch, null);
		// Stops so the panel cannot fold into the cabin.
		for (int j = 0; j < 3; j++) {
			int n = g[2][j];
			double nx = Math.abs(nodes.get(n).x);
			attach(n, 0, bodyEnd, 2, 1.3, 1.2e5, 1e9, 9, 12000, -1, i -> nodes.get(i).x * sign < nx - 0.25);
			for (int i = beams.size() - 1; i >= 0 && beams.get(i).a == n && beams.get(i).yield == 1e9; i--) {
				beams.get(i).type = Lattice.SUPPORT;
			}
		}
		int post = nearest(sign * shape.sideX(z1, nodes.get(g[2][1]).y), nodes.get(g[2][1]).y, z1, bodyEnd);
		rope(g[2][1], post, 1, dist(g[2][1], post) + (z0 - z1) * 0.98, 7500);
		double hy = s.belt.at(z1) - 0.13;
		latches.add(new Latch(name, part, new double[] {sign * shape.sideX(z1, hy), hy, z1 + 0.12}, new double[] {sign, 0, 0}));
		end(name, first);
	}

	private void bumper(boolean front, int bodyEnd) {
		int first = nodes.size();
		begin(s.layout == VehicleSpec.Layout.PICKUP ? 24 : 15);
		double ra = s.archRadius();
		double arch = front ? s.frontAxle + ra + 0.04 : s.rearAxle - ra - 0.04;
		double[] ss = {
				shape.sAtX(0, front),
				shape.sAtX(s.halfWidth * 0.45, front),
				shape.sAtX(s.halfWidth * 0.86, front),
				shape.sAtZ(front ? Math.min(arch, s.zFront - 0.2) : Math.max(arch, s.zRear + 0.2))};
		double[] vs = {0.08, 0.40};
		int[][] g = new int[7][2];
		double[] p = new double[3];
		for (int i = 0; i < 4; i++) {
			for (int j = 0; j < 2; j++) {
				shape.band(ss[i], vs[j], p);
				if (i == 0) {
					g[3][j] = node(0, p[1], p[2], 1);
				} else {
					g[3 + i][j] = node(p[0], p[1], p[2], 1);
					g[3 - i][j] = node(-p[0], p[1], p[2], 1);
				}
			}
		}
		int[] inner = new int[3];
		for (int i = -1; i <= 1; i++) {
			shape.band(ss[i == 0 ? 0 : 1], 0.22, p);
			inner[i + 1] = node(i * s.halfWidth * 0.45, p[1], p[2] + (front ? -0.10 : 0.10), 1);
		}
		int end = nodes.size();
		web(first, end, 0.95, 1.1e5, 1500, 1.2);
		for (int i = 0; i < 6; i++) {
			if (front) {
				quad(g[i][0], g[i + 1][0], g[i + 1][1], g[i][1]);
			} else {
				quad(g[i][0], g[i][1], g[i + 1][1], g[i + 1][0]);
			}
		}
		for (int i = first; i < end; i++) {
			attach(i, 0, bodyEnd, 3, 0.75, 1.1e5, 1500, 0.32, 3000, -1, null);
		}
		end(front ? "bumper_f" : "bumper_r", first);
	}

	private Lattice finish(int[] hubs, int bodyEnd) {
		Lattice l = new Lattice();
		int n = nodes.size();
		l.nodes = n;
		l.x = new double[n];
		l.y = new double[n];
		l.z = new double[n];
		l.mass = new double[n];
		l.nodePart = new int[n];
		l.parts = parts;
		l.latches = latches;

		double used = 0;
		for (int i = 1; i < parts.size(); i++) {
			used += partMass[i];
		}
		partMass[0] = s.mass - used;
		for (int i = 0; i < stations.size(); i++) {
			Station q = stations.get(i);
			if (q.z == s.frontAxle || q.z == s.rearAxle) {
				pickups.addAll(List.of(q.il, q.ir, stations.get(i - 1).fl, stations.get(i - 1).fr, stations.get(i + 1).fl, stations.get(i + 1).fr));
			}
		}
		for (int i : pickups) {
			Node p = nodes.get(i);
			nodes.set(i, new Node(p.x, p.y, p.z, p.weight * 1.9, p.part));
		}
		double[] sum = new double[parts.size()];
		for (Node p : nodes) {
			sum[p.part] += p.weight;
		}
		for (int i = 0; i < n; i++) {
			Node p = nodes.get(i);
			l.x[i] = p.x;
			l.y[i] = p.y;
			l.z[i] = p.z;
			l.nodePart[i] = p.part;
			l.mass[i] = partMass[p.part] * p.weight / sum[p.part];
		}

		double arm = 21 * s.mass;
		int[] armBeams = new int[8];
		Station[] fronts = new Station[2];
		Station[] rears = new Station[2];
		Station[] axles = new Station[2];
		for (int i = 0; i < stations.size(); i++) {
			Station q = stations.get(i);
			if (q.z == s.frontAxle || q.z == s.rearAxle) {
				int a = q.z == s.frontAxle ? 0 : 1;
				axles[a] = q;
				fronts[a] = stations.get(i - 1);
				rears[a] = stations.get(i + 1);
			}
		}
		for (int i = 0; i < 4; i++) {
			int a = i / 2;
			boolean left = i % 2 == 0;
			armBeams[i * 2] = beams.size();
			beam(hubs[i], left ? fronts[a].fl : fronts[a].fr, 9e5, arm, 0.26, arm * 2.3).crush = 0.30;
			armBeams[i * 2 + 1] = beams.size();
			beam(hubs[i], left ? rears[a].fl : rears[a].fr, 9e5, arm, 0.26, arm * 2.3).crush = 0.30;
		}

		int m = beams.size();
		l.beams = m;
		l.beamA = new int[m];
		l.beamB = new int[m];
		l.rest = new double[m];
		l.stiffness = new double[m];
		l.damp = new double[m];
		l.yield = new double[m];
		l.breakStrain = new double[m];
		l.strength = new double[m];
		l.crushBreak = new double[m];
		l.beamType = new byte[m];
		l.beamLatch = new int[m];
		double[] k = new double[m];
		double[] load = new double[n];
		for (int i = 0; i < m; i++) {
			Beam b = beams.get(i);
			double len = dist(b.a, b.b);
			k[i] = b.ea / Math.max(0.12, len);
			load[b.a] += k[i];
			load[b.b] += k[i];
		}
		double dt2 = SoftBody.DT * SoftBody.DT;
		double[] scale = new double[n];
		for (int i = 0; i < n; i++) {
			// Keeps the explicit integrator comfortably inside its stability limit.
			scale[i] = Math.min(1, 0.55 * l.mass[i] / (load[i] * dt2));
		}
		for (int i = 0; i < m; i++) {
			Beam b = beams.get(i);
			double len = dist(b.a, b.b);
			l.beamA[i] = b.a;
			l.beamB[i] = b.b;
			l.rest[i] = b.rest > 0 ? b.rest : len;
			l.stiffness[i] = k[i] * Math.min(scale[b.a], scale[b.b]);
			double me = 1 / (1 / l.mass[b.a] + 1 / l.mass[b.b]);
			l.damp[i] = 2 * 0.045 * Math.sqrt(l.stiffness[i] * me);
			boolean mount = pickups.contains(b.a) || pickups.contains(b.b);
			double y = mount && b.a < bodyEnd && b.b < bodyEnd ? Math.max(b.yield, 16000 * s.structure) : b.yield;
			l.yield[i] = y > 1e8 ? y : Math.min(y, (mount ? 0.08 : 0.045) * l.stiffness[i] * len);
			l.breakStrain[i] = b.breakStrain;
			l.strength[i] = b.strength;
			l.crushBreak[i] = b.crush;
			l.beamType[i] = b.type;
			l.beamLatch[i] = b.latch;
		}

		l.tris = tris.size();
		l.tri = new int[l.tris * 3];
		for (int i = 0; i < l.tris; i++) {
			System.arraycopy(tris.get(i), 0, l.tri, i * 3, 3);
		}

		Station first = rears[0];
		Station last = fronts[1];
		l.refFront = new int[] {first.f0, first.fl, first.fr};
		l.refRear = new int[] {last.f0, last.fl, last.fr};
		List<Integer> left = new ArrayList<>();
		List<Integer> right = new ArrayList<>();
		for (Station q : stations) {
			if (q.z <= first.z && q.z >= last.z) {
				left.add(q.fl);
				right.add(q.fr);
				if (q.sl >= 0) {
					left.add(q.sl);
					right.add(q.sr);
				}
			}
		}
		l.refLeft = left.stream().mapToInt(i -> i).toArray();
		l.refRight = right.stream().mapToInt(i -> i).toArray();
		Station seat = first;
		for (Station q : stations) {
			if (Math.abs(q.z - s.frontSeatZ) < Math.abs(seat.z - s.frontSeatZ)) {
				seat = q;
			}
		}
		l.cabinNodes = new int[] {seat.f0, seat.fl, seat.fr};
		l.engineNodes = new int[8];
		for (int i = 0; i < 8; i++) {
			l.engineNodes[i] = engineFirst + i;
		}
		List<Integer> rad = new ArrayList<>();
		List<Integer> tank = new ArrayList<>();
		for (int i = 0; i < m; i++) {
			Beam b = beams.get(i);
			if (b.a >= bodyEnd || b.b >= bodyEnd) {
				continue;
			}
			double z = (l.z[b.a] + l.z[b.b]) / 2;
			double y = Math.max(l.y[b.a], l.y[b.b]);
			if (z > s.frontAxle + s.archRadius() * 0.8) {
				rad.add(i);
			}
			if (z < s.rearAxle && y < s.belt.at(z) - 0.2) {
				tank.add(i);
			}
		}
		l.radiatorBeams = rad.stream().mapToInt(i -> i).toArray();
		l.tankBeams = tank.stream().mapToInt(i -> i).toArray();

		l.partMounts = new int[parts.size()][];
		l.partTear = new double[parts.size()];
		for (int p = 0; p < parts.size(); p++) {
			String name = parts.get(p).name();
			boolean loose = p > 0 && !name.equals("wheels") && !name.equals("engine");
			List<Integer> held = new ArrayList<>();
			for (int i = 0; loose && i < m; i++) {
				Beam b = beams.get(i);
				if ((l.nodePart[b.a] == p) != (l.nodePart[b.b] == p) && b.type == Lattice.NORMAL && b.latch < 0) {
					held.add(i);
				}
			}
			l.partMounts[p] = held.stream().mapToInt(i -> i).toArray();
			l.partTear[p] = name.startsWith("bumper") ? 0.42 : 0.49;
		}

		mounts(l, hubs, armBeams, fronts, rears, axles);
		return l;
	}

	private void mounts(Lattice l, int[] hubs, int[] armBeams, Station[] fronts, Station[] rears, Station[] axles) {
		double total = 0;
		double mz = 0;
		for (int i = 0; i < l.nodes; i++) {
			total += l.mass[i];
			mz += l.mass[i] * l.z[i];
		}
		double cg = mz / total;
		double frontShare = (cg - s.rearAxle) / s.wheelbase();
		l.wheels = new WheelMount[4];
		for (int i = 0; i < 4; i++) {
			int a = i / 2;
			boolean left = i % 2 == 0;
			boolean front = a == 0;
			WheelMount w = new WheelMount();
			w.hub = hubs[i];
			w.left = left;
			w.front = front;
			w.armFront = left ? fronts[a].fl : fronts[a].fr;
			w.armRear = left ? rears[a].fl : rears[a].fr;
			w.tower = left ? axles[a].il : axles[a].ir;
			w.armFrontBeam = armBeams[i * 2];
			w.armRearBeam = armBeams[i * 2 + 1];
			w.radius = s.wheelRadius;
			w.width = front ? s.wheelWidth : s.rearWheelWidth;
			w.grip = front || s.rearGrip == 0 ? s.grip : s.rearGrip;
			w.looseGrip = s.offroadGrip;
			w.inertia = 1.25 * Math.pow(s.wheelRadius / 0.37, 4) * (w.width / 0.25);
			w.brake = s.brakeTorque / 2 * (front ? s.brakeBias : 1 - s.brakeBias);
			w.handbrake = front ? 0 : s.handbrakeTorque / 2;

			double corner = total * (front ? frontShare : 1 - frontShare) / 2;
			double sprung = corner - l.mass[w.hub];
			double[] p = {l.x[w.armFront] - l.x[w.hub], l.y[w.armFront] - l.y[w.hub], l.z[w.armFront] - l.z[w.hub]};
			double[] q = {l.x[w.armRear] - l.x[w.hub], l.y[w.armRear] - l.y[w.hub], l.z[w.armRear] - l.z[w.hub]};
			// Direction in which the hub is free to travel.
			double dx = p[1] * q[2] - p[2] * q[1];
			double dy = p[2] * q[0] - p[0] * q[2];
			double dz = p[0] * q[1] - p[1] * q[0];
			double dl = Math.sqrt(dx * dx + dy * dy + dz * dz) * Math.signum(dy);
			dx /= dl;
			dy /= dl;
			dz /= dl;
			double ux = l.x[w.tower] - l.x[w.hub];
			double uy = l.y[w.tower] - l.y[w.hub];
			double uz = l.z[w.tower] - l.z[w.hub];
			double len = Math.sqrt(ux * ux + uy * uy + uz * uz);
			double ratio = dy / ((ux * dx + uy * dy + uz * dz) / len);
			double omega = 2 * Math.PI * (front ? s.frontFreq : s.rearFreq);
			double rate = sprung * omega * omega;
			w.restLength = len;
			w.preload = sprung * SoftBody.gravity * ratio;
			w.spring = rate * ratio * ratio;
			double c = 2 * s.damping * sprung * omega * ratio * ratio;
			w.bumpDamp = c * 0.75;
			w.reboundDamp = c * 1.3;
			w.minLength = len - s.travelUp / ratio;
			w.maxLength = len + s.travelDown / ratio;
			w.rollBar = (front ? s.frontRollBar : s.rearRollBar) * ratio * ratio;
			l.wheels[i] = w;
		}
	}
}
