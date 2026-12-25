package dev.crumplezone.car;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import dev.crumplezone.physics.SoftBody;
import dev.crumplezone.physics.Structure;
import dev.crumplezone.physics.Structure.Material;

/** Structural model of a car: its nodes, beams, collision skin and running gear. */
public final class CarModel {
	private static final Map<String, CarModel> CACHE = new ConcurrentHashMap<>();
	private static final double INF = Double.POSITIVE_INFINITY;

	// Stiffness, yield in tension, yield in compression, break strain, breaking force.
	private static final Material CRUMPLE = new Material(1.5e6, 24000, 15000, 0.40, INF);
	private static final Material RAIL = new Material(1.9e6, 44000, 25000, 0.45, INF);
	private static final Material CABIN = new Material(2.6e6, 120000, 100000, 0.35, INF);
	private static final Material PILLAR = new Material(1.8e6, 70000, 48000, 0.40, INF);
	private static final Material ROOF = new Material(1.2e6, 34000, 22000, 0.45, INF);
	private static final Material REAR = new Material(1.5e6, 26000, 17000, 0.40, INF);
	private static final Material PANEL = new Material(3.2e5, 6500, 3600, 0.60, INF);
	private static final Material DOOR = new Material(6.0e5, 15000, 9000, 0.55, INF);
	private static final Material BUMPER = new Material(5.0e5, 9000, 5200, 0.60, INF);
	private static final Material BRACKET = new Material(6.0e5, 9000, 6500, 0.55, 26000);
	private static final Material HINGE = new Material(7.0e5, 14000, 14000, 0.45, 32000);
	private static final Material LATCH = new Material(5.0e5, INF, INF, 0.30, 8500);
	private static final Material REST = new Material(2.0e5, INF, INF, 0.30, 3400);
	private static final Material BLOCK = new Material(3.0e6, INF, INF, 0.30, INF);
	private static final Material MOUNT = new Material(1.5e6, 38000, 34000, 0.45, 90000);

	public final CarSpec spec;
	public final CarShape shape;
	public final Structure structure;
	public final WheelMount[] wheels = new WheelMount[4];
	/** Strong floor nodes that define the cabin's frame: front left, front right, rear left, rear right. */
	public final int[] frame = new int[4];
	public final double frameX, frameY, frameZ;
	/** Seat cushion positions in the rest pose, driver first. */
	public final double[][] seats;
	/** Nodes whose crushing means a leaking radiator, a ruptured tank or a dead engine. */
	public final int[] radiatorNodes, tankNodes, engineNodes;
	public final double comY, comZ;
	/** Shell nodes that lie on the outer skin, and shell nodes that only carry suspension. */
	public final java.util.BitSet outerNodes = new java.util.BitSet(), mountNodes = new java.util.BitSet();

	// Working state of the builder.
	private final Structure.Builder b = new Structure.Builder();
	private int[][] rail, low, high;
	private int[] tunnel;
	private double[] station;
	private int firewall, bulkhead, frontAxle, rearAxle;

	public static CarModel of(CarSpec spec) {
		return CACHE.computeIfAbsent(spec.id, id -> new CarModel(spec));
	}

	private CarModel(CarSpec spec) {
		this.spec = spec;
		this.shape = new CarShape(spec);
		this.buildStations();
		int[][] roof = this.buildGreenhouse();
		int[] engine = this.buildEngine();
		int[][] radiator = this.buildEndPanels();
		this.buildHood(radiator[0]);
		this.buildTrunk(radiator[1], roof);
		this.buildDoors(roof);
		this.buildBumper(true, radiator[0]);
		this.buildBumper(false, radiator[1]);
		int[][] towers = this.buildTowers();
		this.trimMass();
		double[] com = this.centreOfMass();
		this.comY = com[0];
		this.comZ = com[1];

		for (int i = 0; i < 4; i++) {
			this.wheels[i] = this.buildWheel(i, towers[i], com[1]);
		}

		this.frame[0] = this.rail[this.firewall + 1][0];
		this.frame[1] = this.rail[this.firewall + 1][1];
		this.frame[2] = this.rail[this.bulkhead - 1][0];
		this.frame[3] = this.rail[this.bulkhead - 1][1];
		this.structure = this.b.build();

		for (int i = 0; i < this.station.length; i++) {
			for (int k = 0; k < 2; k++) {
				this.outerNodes.set(this.low[i][k]);

				if (this.high[i][k] >= 0) {
					this.outerNodes.set(this.high[i][k]);
				}

				if (i < 3) {
					this.outerNodes.set(roof[i][0]);
					this.outerNodes.set(roof[i][1]);
					this.outerNodes.set(roof[i][2]);
				}

				if (i < 2) {
					this.outerNodes.set(radiator[i][k]);
				}
			}
		}

		for (int[] tower : towers) {
			for (int n : tower) {
				this.mountNodes.set(n);
			}
		}

		double fx = 0;
		double fy = 0;
		double fz = 0;

		for (int i : this.frame) {
			fx += this.structure.x[i] / 4;
			fy += this.structure.y[i] / 4;
			fz += this.structure.z[i] / 4;
		}

		this.frameX = fx;
		this.frameY = fy;
		this.frameZ = fz;
		this.engineNodes = engine;
		this.radiatorNodes = new int[] {radiator[0][0], radiator[0][1], this.rail[0][0], this.rail[0][1]};
		this.tankNodes = new int[] {this.rail[this.rearAxle][0], this.rail[this.rearAxle][1], this.rail[this.rearAxle + 1][0], this.rail[this.rearAxle + 1][1]};
		this.seats = this.buildSeats();
	}

	private double[][] buildSeats() {
		CarSpec s = this.spec;
		double x = s.width * 0.205;
		double y = s.sill + (s.rear == CarSpec.Rear.BED ? 0.30 : s.midEngine ? 0.13 : 0.22);
		double front = (s.aTop + s.aBase) / 2 - (s.midEngine ? 0.72 : 0.80);
		List<double[]> seats = new ArrayList<>();
		seats.add(new double[] {x, y, front});
		seats.add(new double[] {-x, y, front});

		if (s.fourDoors) {
			double back = Math.max(front - 0.86, s.cTop + 0.16);
			seats.add(new double[] {x, y + 0.03, back});
			seats.add(new double[] {-x, y + 0.03, back});
		}

		return seats.toArray(new double[0][]);
	}

	/** Positions along z of the structural stations: firewall, B pillar and rear bulkhead. */
	public double firewallZ() {
		return this.station[this.firewall];
	}

	public double bulkheadZ() {
		return this.station[this.bulkhead];
	}

	private int node(double[] p, int side, double mass, Part part) {
		return this.b.node(p[0] * side, p[1], p[2], mass, part.ordinal());
	}

	/** The unibody: rings of floor rails, sills and shoulders at stations along the car. */
	private void buildStations() {
		CarSpec s = this.spec;
		double fa = s.frontAxle();
		double ra = s.rearAxle();
		double fw = fa - s.archF() - 0.05;
		double bh = ra + s.archR() + 0.04;
		double f0 = s.front() - 0.26;
		double r0 = s.back() + 0.24;
		this.station = new double[] {f0, (f0 + fa) / 2, fa, fw, fw + (bh - fw) * 0.25, fw + (bh - fw) * 0.52, fw + (bh - fw) * 0.77, bh, ra,
				(ra + r0) / 2, r0};
		this.frontAxle = 2;
		this.firewall = 3;
		this.bulkhead = 7;
		this.rearAxle = 8;
		int n = this.station.length;
		this.rail = new int[n][2];
		this.low = new int[n][2];
		this.high = new int[n][2];
		this.tunnel = new int[n];
		double railX = s.width * 0.225;
		double floor = s.sill + 0.05;

		for (int i = 0; i < n; i++) {
			double z = this.station[i];
			boolean cabin = i >= this.firewall && i <= this.bulkhead;
			double mass = cabin ? 13 : 7;
			double railY = cabin ? floor - 0.03 : i == 0 || i == n - 1 ? s.wheelRadiusF + 0.09 : floor + 0.03;
			double lowY = Math.max(this.shape.archEdge(z) + 0.01, this.shape.bottom(z) + 0.10);
			double[] lowP;
			double[] highP;

			if (z > this.shape.noseStart || z < this.shape.tailStart) {
				boolean front = z > 0;
				lowP = this.wrapAt(front, z, 0.30);
				highP = this.wrapAt(front, z, 0.985);
			} else {
				lowP = this.shape.side(z, this.shape.heightFraction(z, lowY));
				highP = this.shape.side(z, 0.985);
			}

			lowP[0] -= 0.02;

			for (int k = 0; k < 2; k++) {
				int side = k == 0 ? 1 : -1;
				this.rail[i][k] = this.b.node(railX * side, railY, z, mass, Part.SHELL.ordinal());
				this.low[i][k] = this.node(lowP, side, mass * 0.85, Part.SHELL);
				// Door openings have no shoulder: the doors fill them.
				boolean opening = i == this.firewall + 1 || i == this.bulkhead - 1 && s.fourDoors;
				this.high[i][k] = opening ? -1 : this.node(highP, side, mass * 0.7, Part.SHELL);
			}

			this.tunnel[i] = cabin ? this.b.node(0, floor + 0.12, z, 12, Part.SHELL.ordinal()) : -1;
		}

		for (int i = 0; i < n; i++) {
			this.ring(i);

			if (i + 1 < n) {
				this.span(i, i + 1, 1);
			}

			if (i + 2 < n) {
				Material m = this.zone(i, i + 2);

				for (int k = 0; k < 2; k++) {
					this.b.beam(this.rail[i][k], this.rail[i + 2][k], m, 0.8 * s.toughness);
					this.b.beam(this.low[i][k], this.low[i + 2][k], m, 0.6 * s.toughness);
					this.b.beam(this.high[i][k], this.high[i + 2][k], m, 0.6 * s.toughness);
				}
			}
		}

		// Shoulders either side of each door opening are tied to the sill so the frame keeps its shape.
		for (int k = 0; k < 2; k++) {
			int mid = this.firewall + 2;
			this.b.beam(this.high[this.firewall][k], this.high[mid][k], CABIN, 0.45 * s.toughness);
			this.b.beam(this.high[this.firewall][k], this.low[this.firewall + 1][k], CABIN, 0.7 * s.toughness);
			this.b.beam(this.high[mid][k], this.low[this.firewall + 1][k], CABIN, 0.7 * s.toughness);
			this.b.beam(this.high[mid][k], this.high[this.bulkhead][k], CABIN, 0.45 * s.toughness);
			this.b.beam(this.high[mid][k], this.low[this.bulkhead - 1][k], CABIN, 0.7 * s.toughness);
			this.b.beam(this.high[this.bulkhead][k], this.low[this.bulkhead - 1][k], CABIN, 0.7 * s.toughness);
		}
	}

	/** Finds the flank point at a given z on the wrapped nose or tail. */
	private double[] wrapAt(boolean front, double z, double h) {
		double lo = 0;
		double hi = 0.5;

		for (int i = 0; i < 40; i++) {
			double mid = (lo + hi) / 2;
			double at = this.shape.end(front, mid, h)[2];

			if (front ? at < z : at > z) {
				lo = mid;
			} else {
				hi = mid;
			}
		}

		return this.shape.end(front, Math.min(lo, 0.40), h);
	}

	private Material zone(int i, int j) {
		if (j <= this.firewall) {
			return CRUMPLE;
		}

		if (i >= this.bulkhead) {
			return REAR;
		}

		return CABIN;
	}

	/** Beams across one station. */
	private void ring(int i) {
		boolean cabin = i >= this.firewall && i <= this.bulkhead;
		Material m = cabin ? CABIN : i < this.firewall ? CRUMPLE : REAR;
		double f = this.spec.toughness * (cabin ? 0.9 : 1.2);
		int[] r = this.rail[i];
		int[] l = this.low[i];
		int[] h = this.high[i];
		int t = this.tunnel[i];
		this.b.beam(r[0], r[1], m, f);
		this.b.beam(l[0], l[1], m, f * 0.8);
		this.b.beam(l[0], r[1], m, f * 0.6);
		this.b.beam(l[1], r[0], m, f * 0.6);

		for (int k = 0; k < 2; k++) {
			this.b.beam(r[k], l[k], m, f);
			this.b.beam(r[k], h[k], m, f);
			this.b.beam(l[k], h[k], m, f);
			this.b.beam(r[1 - k], h[k], m, f * 0.7);
			this.b.beam(t, r[k], m, f);
			this.b.beam(t, l[k], m, f);
			this.b.beam(t, h[k], m, f * 0.7);
		}

		this.b.beam(h[0], h[1], m, f * 0.7);
	}

	/** Longitudinal members and diagonals between two stations. */
	private void span(int i, int j, double scale) {
		Material m = this.zone(i, j);
		Material main = j <= this.firewall || i >= this.bulkhead ? RAIL : CABIN;
		double f = this.spec.toughness * scale;

		// Crumple zones stiffen towards the cabin so that they fold from the outside in.
		if (j <= this.firewall) {
			f *= 0.62 + 0.24 * i;
		} else if (i >= this.bulkhead) {
			f *= 0.62 + 0.22 * (this.station.length - 1 - j);
		}

		for (int k = 0; k < 2; k++) {
			int o = 1 - k;
			this.b.beam(this.rail[i][k], this.rail[j][k], main, f);
			this.b.beam(this.low[i][k], this.low[j][k], m, f);
			this.b.beam(this.high[i][k], this.high[j][k], m, f);
			this.b.beam(this.rail[i][k], this.rail[j][o], m, f * 0.7);
			this.b.beam(this.rail[i][k], this.low[j][k], m, f * 0.7);
			this.b.beam(this.low[i][k], this.rail[j][k], m, f * 0.7);
			this.b.beam(this.low[i][k], this.high[j][k], m, f * 0.7);
			this.b.beam(this.high[i][k], this.low[j][k], m, f * 0.7);
			this.b.beam(this.rail[i][k], this.high[j][k], m, f * 0.6);
			this.b.beam(this.high[i][k], this.rail[j][k], m, f * 0.6);

			if (this.tunnel[i] >= 0 && this.tunnel[j] >= 0) {
				this.b.beam(this.tunnel[i], this.rail[j][k], m, f * 0.8);
				this.b.beam(this.rail[i][k], this.tunnel[j], m, f * 0.8);
			} else if (this.tunnel[j] >= 0) {
				this.b.beam(this.rail[i][k], this.tunnel[j], m, f * 0.7);
			} else if (this.tunnel[i] >= 0) {
				this.b.beam(this.tunnel[i], this.rail[j][k], m, f * 0.7);
			}

			// Outer collision skin.
			if (this.high[i][k] >= 0 && this.high[j][k] >= 0) {
				double cz = (this.station[i] + this.station[j]) / 2;
				this.b.quad(this.low[i][k], this.low[j][k], this.high[j][k], this.high[i][k], 0, 0.6, cz);
			}
		}

		if (this.tunnel[i] >= 0 && this.tunnel[j] >= 0) {
			this.b.beam(this.tunnel[i], this.tunnel[j], main, f);
		}

		double cz = (this.station[i] + this.station[j]) / 2;
		this.b.quad(this.rail[i][0], this.rail[i][1], this.rail[j][1], this.rail[j][0], 0, 5, cz);
	}

	/** Pillars and roof. Returns {left, centre, right} nodes for each roof bow, front to back. */
	private int[][] buildGreenhouse() {
		CarSpec s = this.spec;
		double f = s.toughness;
		double[] rows = {0, 0.5, 1};
		int[][] roof = new int[3][3];

		for (int i = 0; i < 3; i++) {
			double w = rows[i];
			roof[i][0] = this.node(this.shape.roof(0.97, w), 1, 5.5, Part.SHELL);
			roof[i][1] = this.node(this.shape.roof(0, w), 1, 5, Part.SHELL);
			roof[i][2] = this.node(this.shape.roof(0.97, w), -1, 5.5, Part.SHELL);
			this.b.beam(roof[i][0], roof[i][1], ROOF, f);
			this.b.beam(roof[i][1], roof[i][2], ROOF, f);
			this.b.beam(roof[i][0], roof[i][2], ROOF, f);
		}

		for (int i = 0; i < 2; i++) {
			for (int k = 0; k < 3; k++) {
				this.b.beam(roof[i][k], roof[i + 1][k], ROOF, f);

				if (k < 2) {
					this.b.beam(roof[i][k], roof[i + 1][k + 1], ROOF, f * 0.8);
					this.b.beam(roof[i][k + 1], roof[i + 1][k], ROOF, f * 0.8);
					this.b.quad(roof[i][k], roof[i][k + 1], roof[i + 1][k + 1], roof[i + 1][k], 0, 0.5, 0);
				}
			}
		}

		for (int k = 0; k < 3; k++) {
			this.b.beam(roof[0][k], roof[2][k], ROOF, f);
		}

		int a = this.firewall;
		int mid = this.firewall + 2;
		int c = this.bulkhead;
		int rearFoot = this.nearestStation(s.cBase);

		for (int k = 0; k < 2; k++) {
			int e = k * 2;
			// Each pillar is braced from two feet, plus one across the car.
			this.b.beam(this.high[a][k], roof[0][e], PILLAR, f);
			this.b.beam(this.low[a][k], roof[0][e], PILLAR, f * 0.8);
			this.b.beam(this.high[mid][k], roof[0][e], PILLAR, f * 0.5);
			this.b.beam(this.high[a][1 - k], roof[0][e], PILLAR, f * 0.45);
			this.b.beam(this.high[mid][k], roof[1][e], PILLAR, f);
			this.b.beam(this.low[mid][k], roof[1][e], PILLAR, f * 0.8);
			this.b.beam(this.high[mid][1 - k], roof[1][e], PILLAR, f * 0.45);
			this.b.beam(this.high[mid][k], roof[2][e], PILLAR, f * 0.5);
			this.b.beam(this.high[c][k], roof[2][e], PILLAR, f);
			this.b.beam(this.low[c][k], roof[2][e], PILLAR, f * 0.8);
			this.b.beam(this.high[rearFoot][k], roof[2][e], PILLAR, f);
			this.b.beam(this.high[c][1 - k], roof[2][e], PILLAR, f * 0.45);
			this.b.beam(this.high[c][k], roof[1][e], PILLAR, f * 0.4);
			this.b.beam(this.high[a][k], roof[1][e], PILLAR, f * 0.4);
		}

		// Windscreen and rear window as contact surfaces.
		this.b.quad(this.high[a][0], this.high[a][1], roof[0][2], roof[0][0], 0, 0.5, 0);
		this.b.quad(this.high[rearFoot][0], this.high[rearFoot][1], roof[2][2], roof[2][0], 0, 0.5, 0);
		return roof;
	}

	private int nearestStation(double z) {
		int best = this.bulkhead;

		for (int i = this.bulkhead; i < this.station.length; i++) {
			if (Math.abs(this.station[i] - z) < Math.abs(this.station[best] - z)) {
				best = i;
			}
		}

		return best;
	}

	private int[] buildEngine() {
		CarSpec s = this.spec;
		double z = s.midEngine ? s.rearAxle() + 0.42 : s.frontAxle() - 0.02;
		double y = s.sill + 0.10;
		double hx = 0.24;
		double hz = 0.24;
		double h = s.midEngine ? 0.42 : 0.44;
		double m = s.engineMass / 6;
		int g = Part.ENGINE.ordinal();
		int[] e = {this.b.node(hx, y, z + hz, m, g), this.b.node(-hx, y, z + hz, m, g), this.b.node(hx, y, z - hz, m, g),
				this.b.node(-hx, y, z - hz, m, g), this.b.node(0, y + h, z + hz * 0.8, m, g), this.b.node(0, y + h, z - hz * 0.8, m, g)};

		for (int i = 0; i < e.length; i++) {
			for (int j = i + 1; j < e.length; j++) {
				this.b.beam(e[i], e[j], BLOCK);
			}
		}

		int near = 0;

		for (int i = 0; i < this.station.length; i++) {
			if (Math.abs(this.station[i] - z) < Math.abs(this.station[near] - z)) {
				near = i;
			}
		}

		for (int k = 0; k < 2; k++) {
			this.b.beam(e[k], this.rail[near][k], MOUNT);
			this.b.beam(e[k + 2], this.rail[near][k], MOUNT);
			this.b.beam(e[k], this.rail[near - 1][k], MOUNT, 0.5);
			this.b.beam(e[k + 2], this.rail[near + 1][k], MOUNT);
			this.b.beam(e[4], this.high[near][k], MOUNT, 0.45);
			this.b.beam(e[5], this.high[near][k], MOUNT, 0.45);
			this.b.beam(e[5], this.rail[near + 1][k], MOUNT, 0.8);
			this.b.beam(e[4], this.rail[near - 1][k], MOUNT, 0.3);
		}

		return e;
	}

	/** Radiator support and rear panel. */
	private int[][] buildEndPanels() {
		int[][] result = new int[2][2];
		double f = this.spec.toughness;

		for (int e = 0; e < 2; e++) {
			boolean front = e == 0;
			int i = front ? 0 : this.station.length - 1;
			int inner = front ? 1 : i - 1;
			double y = this.b.position(this.high[i][0])[1] - 0.05;

			for (int k = 0; k < 2; k++) {
				double x = this.spec.width * 0.2 * (k == 0 ? 1 : -1);
				result[e][k] = this.b.node(x, y, this.station[i] + (front ? 0.04 : -0.04), 4, Part.SHELL.ordinal());
			}

			Material m = front ? CRUMPLE : REAR;
			this.b.beam(result[e][0], result[e][1], m, f * 0.7);

			for (int k = 0; k < 2; k++) {
				this.b.beam(result[e][k], this.rail[i][k], m, f * 0.8);
				this.b.beam(result[e][k], this.rail[i][1 - k], m, f * 0.5);
				this.b.beam(result[e][k], this.high[i][k], m, f * 0.8);
				this.b.beam(result[e][k], this.low[i][k], m, f * 0.6);
				this.b.beam(result[e][k], this.high[inner][k], m, f * 0.6);
				this.b.beam(result[e][k], this.rail[inner][k], m, f * 0.6);
			}
		}

		return result;
	}

	/** Sheet of nodes braced against shear and folding. */
	private void sheet(int[][] g, Material m, double scale) {
		int rows = g.length;
		int cols = g[0].length;

		for (int i = 0; i < rows; i++) {
			for (int j = 0; j < cols; j++) {
				if (j + 1 < cols) {
					this.b.beam(g[i][j], g[i][j + 1], m, scale);
				}

				if (i + 1 < rows) {
					this.b.beam(g[i][j], g[i + 1][j], m, scale);
				}

				if (i + 1 < rows && j + 1 < cols) {
					this.b.beam(g[i][j], g[i + 1][j + 1], m, scale);
					this.b.beam(g[i][j + 1], g[i + 1][j], m, scale);
				}

				if (j + 2 < cols) {
					this.b.beam(g[i][j], g[i][j + 2], m, scale * 0.9);
				}

				if (i + 2 < rows) {
					this.b.beam(g[i][j], g[i + 2][j], m, scale * 0.9);
				}
			}
		}
	}

	private void skin(int[][] g, double ix, double iy, double iz) {
		for (int i = 0; i + 1 < g.length; i++) {
			for (int j = 0; j + 1 < g[0].length; j++) {
				this.b.quad(g[i][j], g[i][j + 1], g[i + 1][j + 1], g[i + 1][j], ix, iy, iz);
			}
		}
	}

	private void buildHood(int[] radiator) {
		double[] rows = {0.05, 0.36, 0.67, 0.97};
		double[] cols = {0.76, 0, -0.76};
		int[][] g = new int[4][3];

		for (int i = 0; i < 4; i++) {
			for (int j = 0; j < 3; j++) {
				g[i][j] = this.node(this.shape.deck(true, cols[j], rows[i]), 1, 1.9, Part.HOOD);
			}
		}

		this.sheet(g, PANEL, 1);
		// Out-of-plane stiffness: the inner frame of the hood, modelled as long diagonals over the crown.
		this.b.beam(g[0][0], g[3][2], PANEL, 0.7);
		this.b.beam(g[0][2], g[3][0], PANEL, 0.7);
		this.b.beam(g[0][1], g[3][1], PANEL, 0.7);
		int fw = this.firewall;

		for (int k = 0; k < 2; k++) {
			int h = g[0][k * 2];
			this.b.beam(h, this.high[fw][k], HINGE, 0.7);
			this.b.beam(h, this.low[fw][k], HINGE, 0.7);
			this.b.beam(h, this.rail[fw][k], HINGE, 0.7);
			this.b.beam(h, this.high[fw][1 - k], HINGE, 0.5);
			this.b.beam(h, this.tunnel[fw], HINGE, 0.6);
			this.b.beam(g[3][1], radiator[k], LATCH, 0.8);
			this.b.beam(g[3][1], this.rail[0][k], LATCH, 0.8);
			this.b.beam(g[3][k * 2], this.high[0][k], REST);
			this.b.beam(g[3][k * 2], radiator[k], REST);
			this.b.beam(g[2][k * 2], this.high[1][k], REST);
			this.b.beam(g[1][k * 2], this.high[this.frontAxle][k], REST);
			this.b.beam(g[2][k * 2], this.low[1][k], REST);
			this.b.beam(g[1][k * 2], this.low[this.frontAxle][k], REST);
		}

		this.skin(g, 0, 0, this.spec.frontAxle());
	}

	private void buildTrunk(int[] panel, int[][] roof) {
		CarSpec s = this.spec;
		int last = this.station.length - 1;
		int[][] g;
		int[] hingeA;
		int[] hingeB;
		int[] hingeC;

		if (s.rear == CarSpec.Rear.TRUNK) {
			double[] rows = {0.05, 0.5, 0.97};
			g = new int[3][3];

			for (int i = 0; i < 3; i++) {
				for (int j = 0; j < 3; j++) {
					g[i][j] = this.node(this.shape.deck(false, 0.76 * (1 - j), rows[i]), 1, 1.9, Part.TRUNK);
				}
			}

			int foot = this.nearestStation(s.cBase);
			hingeA = this.high[foot];
			hingeB = this.low[foot];
			hingeC = this.rail[foot];
		} else if (s.rear == CarSpec.Rear.HATCH) {
			g = new int[4][3];

			for (int j = 0; j < 3; j++) {
				double r = 0.86 * (1 - j);
				g[0][j] = this.node(this.shape.screen(false, r, 0.96), 1, 2.4, Part.TRUNK);
				g[1][j] = this.node(this.shape.screen(false, r, 0.10), 1, 3.0, Part.TRUNK);
				g[2][j] = this.node(this.shape.end(false, 0.5 - 0.30 * (1 - j), 0.84), 1, 2.6, Part.TRUNK);
				g[3][j] = this.node(this.shape.end(false, 0.5 - 0.30 * (1 - j), 0.55), 1, 2.4, Part.TRUNK);
			}

			hingeA = new int[] {roof[2][0], roof[2][2]};
			hingeB = new int[] {roof[1][0], roof[1][2]};
			hingeC = this.high[this.bulkhead];
		} else {
			g = new int[3][3];

			for (int i = 0; i < 3; i++) {
				for (int j = 0; j < 3; j++) {
					g[i][j] = this.node(this.shape.end(false, 0.5 - 0.33 * (1 - j), 0.42 + 0.28 * i), 1, 3.4, Part.TRUNK);
				}
			}

			hingeA = this.rail[last];
			hingeB = this.low[last];
			hingeC = this.rail[last - 1];
		}

		Material m = s.rear == CarSpec.Rear.TRUNK ? PANEL : DOOR;
		this.sheet(g, m, 1);
		int end = g.length - 1;
		this.b.beam(g[0][0], g[end][2], m, 0.8);
		this.b.beam(g[0][2], g[end][0], m, 0.8);

		for (int k = 0; k < 2; k++) {
			int h = g[0][k * 2];
			this.b.beam(h, hingeA[k], HINGE, 0.7);
			this.b.beam(h, hingeB[k], HINGE, 0.7);
			this.b.beam(h, hingeC[k], HINGE, 0.7);
			this.b.beam(h, hingeA[1 - k], HINGE, 0.5);
			this.b.beam(h, hingeC[1 - k], HINGE, 0.5);
			this.b.beam(g[end][1], panel[k], LATCH, 0.8);
			this.b.beam(g[end][1], this.rail[last][k], LATCH, 0.8);
			this.b.beam(g[end][k * 2], this.high[last][k], REST, 1.4);
			this.b.beam(g[end][k * 2], this.low[last][k], REST, 1.4);
			this.b.beam(g[1][k * 2], this.high[last - 1][k], REST, 1.4);
			this.b.beam(g[1][k * 2], this.low[last - 1][k], REST, 1.4);
		}

		this.skin(g, 0, 0.3, s.rearAxle() + 0.3);
	}

	/** Front and rear edges of a door along the sill, as z coordinates. */
	public double[] doorSpan(boolean front) {
		int a = this.firewall;

		if (front) {
			return new double[] {this.station[a] - 0.01, this.spec.fourDoors ? this.station[a + 2] + 0.02 : this.station[a + 2] - 0.28};
		}

		return new double[] {this.station[a + 2] - 0.02, this.station[this.bulkhead] + 0.02};
	}

	private void buildDoors(int[][] roof) {
		CarSpec s = this.spec;

		for (int d = 0; d < (s.fourDoors ? 2 : 1); d++) {
			boolean front = d == 0;
			double[] span = this.doorSpan(front);
			double z0 = span[0] - 0.05;
			double z2 = span[1] + 0.05;
			double z1 = (z0 + z2) / 2;
			int hinge = front ? this.firewall : this.firewall + 2;
			int latch = front ? this.firewall + 2 : this.bulkhead;
			int middle = front ? this.firewall + 1 : this.bulkhead - 1;

			for (int k = 0; k < 2; k++) {
				int side = k == 0 ? 1 : -1;
				Part part = Part.door(front, k == 0);
				int[][] g = new int[2][3];
				double[] zs = {z0, z1, z2};

				for (int j = 0; j < 3; j++) {
					g[0][j] = this.node(this.shape.side(zs[j], 0.16), side, 3.4, part);
					g[1][j] = this.node(this.shape.side(zs[j], 0.94), side, 3.2, part);
				}

				double top = 0.93;
				double zt = Math.min(z1, this.shape.pillarA(top) - 0.18);
				zt = Math.max(zt, this.shape.pillarC(top) + 0.10);
				double t = (zt - this.shape.pillarA(top)) / (this.shape.pillarC(top) - this.shape.pillarA(top));
				int frame = this.node(this.shape.glassSide(t, top), side, 2.6, part);
				this.sheet(g, DOOR, 1);
				// Depth for the door: its inner panel, as a node set into the cabin.
				double[] in = this.shape.side(z1, 0.55);
				in[0] -= 0.13;
				int inner = this.node(in, side, 3, part);

				for (int[] row : g) {
					for (int n : row) {
						this.b.beam(inner, n, DOOR);
					}
				}

				for (int j = 0; j < 3; j++) {
					this.b.beam(frame, g[1][j], DOOR, 0.8);
				}

				this.b.beam(frame, inner, DOOR, 0.8);
				this.b.beam(frame, g[0][1], DOOR, 0.8);

				for (int i = 0; i < 2; i++) {
					int h = g[i][0];
					this.b.beam(h, this.high[hinge][k], HINGE);
					this.b.beam(h, this.low[hinge][k], HINGE);
					this.b.beam(h, this.rail[hinge][k], HINGE);
					this.b.beam(h, this.tunnel[hinge], HINGE, 0.7);
					this.b.beam(h, this.rail[hinge - 1][k], HINGE, 0.7);
					int l = g[i][2];
					this.b.beam(l, this.high[latch][k], LATCH, 1.3);
					this.b.beam(l, this.low[latch][k], LATCH, 1.3);
					this.b.beam(l, this.rail[latch][k], LATCH, 1.3);
				}

				this.b.beam(frame, roof[front ? 0 : 2][k * 2], REST);
				this.b.beam(frame, roof[1][k * 2], REST);
				this.b.beam(g[0][1], this.low[middle][k], REST, 2);
				this.b.beam(inner, this.tunnel[middle], REST, 2);
				this.skin(g, 0, 0.6, z1);
				this.b.triangle(g[1][0], g[1][1], frame, 0, 0.6, z1);
				this.b.triangle(g[1][1], g[1][2], frame, 0, 0.6, z1);
			}
		}
	}

	private void buildBumper(boolean front, int[] panel) {
		double[] wraps = {0.10, 0.27, 0.5, 0.73, 0.90};
		double[] heights = front ? new double[] {0.10, 0.55} : new double[] {0.10, 0.46};
		int[][] g = new int[2][5];
		int i0 = front ? 0 : this.station.length - 1;
		int i1 = front ? 1 : i0 - 1;

		for (int i = 0; i < 2; i++) {
			for (int j = 0; j < 5; j++) {
				g[i][j] = this.node(this.shape.end(front, wraps[j], heights[i]), 1, 1.7, front ? Part.BUMPER_F : Part.BUMPER_R);
			}
		}

		this.sheet(g, BUMPER, 1);
		this.b.beam(g[0][0], g[0][4], BUMPER);
		this.b.beam(g[1][0], g[1][4], BUMPER);
		this.b.beam(g[0][1], g[0][3], BUMPER);
		this.b.beam(g[1][1], g[1][3], BUMPER);

		for (int i = 0; i < 2; i++) {
			for (int k = 0; k < 2; k++) {
				int corner = g[i][k * 4];
				int quarter = g[i][1 + k * 2];
				this.b.beam(corner, this.low[i0][k], BRACKET, 0.8);
				this.b.beam(corner, this.high[i0][k], BRACKET, 0.5);
				this.b.beam(corner, this.low[i1][k], BRACKET, 0.6);
				this.b.beam(quarter, this.rail[i0][k], BRACKET, 1.4);
				this.b.beam(quarter, this.low[i0][k], BRACKET, 1.1);
				this.b.beam(quarter, panel[k], BRACKET, 0.7);
				this.b.beam(g[i][2], this.rail[i0][k], BRACKET, 1.4);
				this.b.beam(g[i][2], panel[k], BRACKET, 0.8);
			}
		}

		this.skin(g, 0, 0.5, 0);

		// Close the gap between the bumper and the panel above it.
		for (int k = 0; k < 2; k++) {
			this.b.quad(g[1][1 + k * 2], g[1][2], panel[k], this.high[i0][k], 0, 0.5, 0);
		}
	}

	/** Suspension pick-up points: {upper front, upper rear, lower front, lower rear, strut tower} for each wheel. */
	private int[][] buildTowers() {
		int[][] towers = new int[4][5];
		CarSpec s = this.spec;

		for (int w = 0; w < 4; w++) {
			boolean front = w < 2;
			int k = w % 2;
			int side = k == 0 ? 1 : -1;
			int at = front ? this.frontAxle : this.rearAxle;
			double z = this.station[at];
			double r = front ? s.wheelRadiusF : s.wheelRadiusR;
			double x = s.wheelX(front) - (front ? s.wheelWidthF : s.wheelWidthR) / 2;
			double top = Math.min(this.b.position(this.high[at][k])[1] - 0.04, r + 0.52);
			int g = Part.SHELL.ordinal();

			// Level with the ball joints, so that travel does not steer or tilt the wheel.
			for (int j = 0; j < 4; j++) {
				towers[w][j] = this.b.node((x - 0.27) * side, j < 2 ? r + 0.15 : r - 0.13, z + (j % 2 == 0 ? 0.17 : -0.17), 5, g);
			}

			towers[w][4] = this.b.node((x - 0.11) * side, top, z, 6, g);
			Material m = front ? RAIL : REAR;
			double f = s.toughness * 1.5;

			for (int j = 0; j < 5; j++) {
				int n = towers[w][j];
				int next = at + (j % 2 == 0 && j < 4 ? -1 : 1);
				this.b.beam(n, this.rail[at][k], m, f);
				this.b.beam(n, this.rail[next][k], m, f);
				this.b.beam(n, this.high[at][k], m, f);
				this.b.beam(n, this.low[at][k], m, f);
				this.b.beam(n, this.high[next][k], m, f * 0.8);
				this.b.beam(n, this.rail[at][1 - k], m, f * 0.6);

				for (int i = 0; i < j; i++) {
					this.b.beam(n, towers[w][i], m, f);
				}

				if (k == 1) {
					this.b.beam(n, towers[w - 1][j], m, f);
				}
			}

			this.b.beam(towers[w][4], this.high[at][1 - k], m, f * 0.6);
		}

		return towers;
	}

	/** Spreads whatever mass the parts do not account for over the cabin floor, where people and trim sit. */
	private void trimMass() {
		double[] total = this.sums();
		double wheels = 4 * 36;
		double missing = this.spec.mass - wheels - total[0];
		int count = (this.bulkhead - this.firewall + 1) * 5;

		for (int i = this.firewall; i <= this.bulkhead; i++) {
			this.b.addMass(this.tunnel[i], missing / count);

			for (int k = 0; k < 2; k++) {
				this.b.addMass(this.rail[i][k], missing / count);
				this.b.addMass(this.low[i][k], missing / count);
			}
		}
	}

	private double[] sums() {
		double m = 0;
		double my = 0;
		double mz = 0;

		for (int i = 0; i < this.b.size(); i++) {
			double[] p = this.b.raw(i);
			m += p[3];
			my += p[3] * p[1];
			mz += p[3] * p[2];
		}

		return new double[] {m, my / m, mz / m};
	}

	private double[] centreOfMass() {
		double[] s = this.sums();
		return new double[] {s[1], s[2]};
	}

	private WheelMount buildWheel(int w, int[] tower, double comZ) {
		CarSpec s = this.spec;
		boolean front = w < 2;
		int k = w % 2;
		int side = k == 0 ? 1 : -1;
		int at = front ? this.frontAxle : this.rearAxle;
		double r = front ? s.wheelRadiusF : s.wheelRadiusR;
		double width = front ? s.wheelWidthF : s.wheelWidthR;
		double x = s.wheelX(front);
		double z = this.station[at];
		int group = Part.WHEEL_FL.ordinal() + w;
		double in = x - width / 2;
		double[][] p = {{in - 0.01, r + 0.15, z - 0.015}, {in + 0.03, r - 0.13, z + 0.01}, {in - 0.01, r - 0.01, z - 0.15}, {x + width / 2 - 0.02, r, z}};
		int[] hub = new int[4];

		for (int i = 0; i < 4; i++) {
			hub[i] = this.b.node(p[i][0] * side, p[i][1], p[i][2], 9, group);
		}

		for (int i = 0; i < 4; i++) {
			for (int j = i + 1; j < 4; j++) {
				this.b.beam(hub[i], hub[j], BLOCK);
			}
		}

		double[][] q = new double[4][];

		for (int i = 0; i < 4; i++) {
			q[i] = this.b.position(hub[i]);
		}

		double[] centre = barycentric(q, x * side, r, z);
		double[] offset = barycentric(q, x * side + 1, r, z);
		double[] axle = new double[4];

		for (int i = 0; i < 4; i++) {
			axle[i] = offset[i] - centre[i];
		}

		WheelMount.Link[] arms = {this.link(hub[1], tower[2], tower[2], 0), this.link(hub[1], tower[3], tower[3], 0),
				this.link(hub[0], tower[0], tower[0], 0), this.link(hub[0], tower[1], tower[1], 0)};
		WheelMount.Link tie = this.link(hub[2], tower[3], tower[1], 0.43);
		WheelMount.Link strut = this.link(hub[1], tower[4], tower[4], 0);
		double sprung = (s.mass - 144) * SoftBody.GRAVITY / 2;
		double share = front ? (comZ - s.rearAxle()) / s.wheelbase : (s.frontAxle() - comZ) / s.wheelbase;
		double[] top = this.b.position(tower[4]);
		double cos = (top[1] - q[1][1]) / strut.rest;
		return new WheelMount(w, front, side, x * side, r, z, r, width, hub, centre, axle, arms, tie, strut, front ? s.springF : s.springR,
				front ? s.dampF : s.dampR, s.travel, sprung * share / cos);
	}

	private WheelMount.Link link(int hub, int a, int b, double weight) {
		double[] p = this.b.position(hub);
		double[] q = this.b.position(a);
		double[] r = this.b.position(b);
		double sum = 0;

		for (int i = 0; i < 3; i++) {
			double d = p[i] - (q[i] * (1 - weight) + r[i] * weight);
			sum += d * d;
		}

		return new WheelMount.Link(hub, a, b, weight, Math.sqrt(sum));
	}

	/** Weights that express a point as an affine combination of four others. */
	private static double[] barycentric(double[][] q, double x, double y, double z) {
		double[][] m = new double[3][4];

		for (int i = 0; i < 3; i++) {
			for (int j = 0; j < 3; j++) {
				m[i][j] = q[j + 1][i] - q[0][i];
			}
		}

		m[0][3] = x - q[0][0];
		m[1][3] = y - q[0][1];
		m[2][3] = z - q[0][2];

		for (int c = 0; c < 3; c++) {
			int pivot = c;

			for (int i = c + 1; i < 3; i++) {
				if (Math.abs(m[i][c]) > Math.abs(m[pivot][c])) {
					pivot = i;
				}
			}

			double[] swap = m[c];
			m[c] = m[pivot];
			m[pivot] = swap;

			for (int i = 0; i < 3; i++) {
				if (i != c) {
					double f = m[i][c] / m[c][c];

					for (int j = c; j < 4; j++) {
						m[i][j] -= f * m[c][j];
					}
				}
			}
		}

		double a = m[0][3] / m[0][0];
		double b = m[1][3] / m[1][1];
		double c = m[2][3] / m[2][2];
		return new double[] {1 - a - b - c, a, b, c};
	}

	/** Length the tie rod must have for its wheel to be turned by an angle (radians, positive to the left). */
	public double tieLength(int wheel, double angle) {
		WheelMount w = this.wheels[wheel];
		Structure s = this.structure;
		int u = w.hub[0];
		int l = w.hub[1];
		int t = w.hub[2];
		// Rotate the steering arm about the kingpin.
		double ax = s.x[u] - s.x[l];
		double ay = s.y[u] - s.y[l];
		double az = s.z[u] - s.z[l];
		double len = Math.sqrt(ax * ax + ay * ay + az * az);
		ax /= len;
		ay /= len;
		az /= len;
		double px = s.x[t] - s.x[l];
		double py = s.y[t] - s.y[l];
		double pz = s.z[t] - s.z[l];
		double cos = Math.cos(angle);
		double sin = Math.sin(angle);
		double dot = (ax * px + ay * py + az * pz) * (1 - cos);
		double rx = px * cos + (ay * pz - az * py) * sin + ax * dot + s.x[l];
		double ry = py * cos + (az * px - ax * pz) * sin + ay * dot + s.y[l];
		double rz = pz * cos + (ax * py - ay * px) * sin + az * dot + s.z[l];
		WheelMount.Link tie = w.tie;
		double qx = s.x[tie.a] * (1 - tie.weightB) + s.x[tie.b] * tie.weightB;
		double qy = s.y[tie.a] * (1 - tie.weightB) + s.y[tie.b] * tie.weightB;
		double qz = s.z[tie.a] * (1 - tie.weightB) + s.z[tie.b] * tie.weightB;
		return Math.sqrt((rx - qx) * (rx - qx) + (ry - qy) * (ry - qy) + (rz - qz) * (rz - qz));
	}
}
