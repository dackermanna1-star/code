package dev.hearthwild.landscape;

import java.util.ArrayList;
import java.util.List;

/**
 * Drainage network. Nodes sit on a jittered hexagonal lattice and drain into their lowest neighbour, so every
 * river runs downhill, gathers tributaries and ends in the sea or a lake. All decisions depend only on a bounded
 * neighbourhood, which keeps the network infinite, seamless and independent of generation order.
 *
 * <p>Water levels follow the convention "first non-water block": water fills {@code y < level}.
 */
public final class Rivers {
	static final int CELL = 184;
	private static final int FLOW_DEPTH = 6;
	private static final double MIN_FLOW = 1.75;
	private static final int STEPS = 14;
	private static final int[][] EVEN = {{1, 0}, {-1, 0}, {0, 1}, {-1, 1}, {0, -1}, {-1, -1}};
	private static final int[][] ODD = {{1, 0}, {-1, 0}, {1, 1}, {0, 1}, {1, -1}, {0, -1}};

	private final long seed;
	private final Relief relief;
	private final Noise bend;
	private final Cache<Node> nodes = new Cache<>(4096);
	private final Cache<Drain> drains = new Cache<>(4096);
	private final Cache<Flow> flows = new Cache<>(4096);
	private final Cache<List<Channel>> tiles = new Cache<>(4096);
	private final Cache<Channel> channels = new Cache<>(4096);

	Rivers(long seed, Relief relief) {
		this.seed = seed;
		this.relief = relief;
		this.bend = new Noise(Hash.mix(seed + 401));
	}

	private record Node(int i, int j, double x, double z, double base, double rain, boolean ocean) {
	}

	/** Where a node drains to; {@code to} is null for a closed basin. */
	private record Drain(Node node, Node to) {
		boolean sink() {
			return this.to == null;
		}
	}

	/** Accumulated discharge and the dominant tributary. */
	private record Flow(double amount, Node upstream) {
	}

	/** A reach of river between two nodes, or a lake basin when {@link #lake} is set. */
	static final class Channel {
		boolean lake;
		double[] px, pz, level, half;
		double minX, minZ, maxX, maxZ;
		int step;
		int startLevel;
		double radius;
		double fallsPerBlock;
	}

	/** Result of querying the network at one column. */
	public static final class Reach {
		/** Signed distance to the water's edge; negative inside the channel. */
		public double edge = 1e9;
		public double half;
		public int level;
		public double smoothLevel;
		public boolean lake;
		public double flowX, flowZ;
		public double steepness;
	}

	private Node node(int i, int j) {
		return this.nodes.get(i, j, () -> {
			long h = Hash.of(this.seed + 31, i, j);
			double off = (j & 1) == 0 ? 0 : 0.5;
			double x = (i + off + (Hash.unit(h) - 0.5) * 0.55) * CELL;
			double z = (j + (Hash.unit(h + 1) - 0.5) * 0.5) * CELL * 0.9;
			Relief.Fields f = new Relief.Fields();
			double base = this.relief.base(x, z, f);
			boolean ocean = base < 61.5 || f.continent < -0.01;
			double rain = Relief.clamp(0.75 + f.moisture * 0.9, 0.0, 1.6) * (1 - 0.95 * f.dune);
			return new Node(i, j, x, z, base, rain, ocean);
		});
	}

	private Drain drain(int i, int j) {
		return this.drains.get(i, j, () -> {
			Node n = this.node(i, j);
			Node best = null;
			for (int[] o : (j & 1) == 0 ? EVEN : ODD) {
				Node m = this.node(i + o[0], j + o[1]);
				if (m.base < n.base && (best == null || m.base < best.base)) {
					best = m;
				}
			}
			return new Drain(n, best);
		});
	}

	private double accumulate(int i, int j, int depth) {
		double total = this.node(i, j).rain;
		if (depth > 0) {
			for (int[] o : (j & 1) == 0 ? EVEN : ODD) {
				Drain m = this.drain(i + o[0], j + o[1]);
				if (!m.node.ocean && m.to != null && m.to.i == i && m.to.j == j) {
					total += 0.97 * this.accumulate(m.node.i, m.node.j, depth - 1);
				}
			}
		}
		return total;
	}

	private Flow flow(int i, int j) {
		return this.flows.get(i, j, () -> {
			double total = this.node(i, j).rain;
			double strongest = 0;
			Node upstream = null;
			for (int[] o : (j & 1) == 0 ? EVEN : ODD) {
				Drain m = this.drain(i + o[0], j + o[1]);
				if (!m.node.ocean && m.to != null && m.to.i == i && m.to.j == j) {
					double up = this.accumulate(m.node.i, m.node.j, FLOW_DEPTH);
					total += 0.97 * up;
					if (up > strongest) {
						strongest = up;
						upstream = m.node;
					}
				}
			}
			return new Flow(total, upstream);
		});
	}

	private static double level(Node n) {
		return n.ocean ? Relief.SEA : Math.max(Relief.SEA, n.base - 3.5);
	}

	private static double half(double flow) {
		return Relief.clamp(0.7 + 1.05 * Math.sqrt(Math.max(0, flow - 1.2)), 1.0, 8.5);
	}

	private double[] tangent(Drain d) {
		Node n = d.node;
		Node up = this.flow(n.i, n.j).upstream;
		double tx = 0;
		double tz = 0;
		if (!d.sink() && !n.ocean) {
			tx += d.to.x - n.x;
			tz += d.to.z - n.z;
		}
		if (up != null) {
			tx += n.x - up.x;
			tz += n.z - up.z;
		}
		double len = Math.hypot(tx, tz);
		return len < 1e-6 ? new double[] {0, 0} : new double[] {tx / len * CELL * 0.9, tz / len * CELL * 0.9};
	}

	private Channel channel(int i, int j) {
		return this.channels.get(i, j, () -> {
			Channel c = new Channel();
			Drain from = this.drain(i, j);
			Node a = from.node;
			Flow af = this.flow(i, j);
			double flow = af.amount;
			if (a.ocean) {
				return c;
			}
			if (from.sink()) {
				if (flow < 1.6) {
					return c;
				}
				c.lake = true;
				c.radius = Relief.clamp(17 + 6.5 * Math.sqrt(flow) + 16 * Hash.unit(this.seed + 77, i, j), 20, 62);
				c.px = new double[] {a.x};
				c.pz = new double[] {a.z};
				c.level = new double[] {level(a)};
				c.minX = a.x - c.radius * 1.4;
				c.maxX = a.x + c.radius * 1.4;
				c.minZ = a.z - c.radius * 1.4;
				c.maxZ = a.z + c.radius * 1.4;
				return c;
			}
			if (flow < MIN_FLOW) {
				return c;
			}
			Drain to = this.drain(from.to.i, from.to.j);
			Node b = to.node;
			double[] ta = this.tangent(from);
			double[] tb = this.tangent(to);
			c.px = new double[STEPS + 1];
			c.pz = new double[STEPS + 1];
			c.level = new double[STEPS + 1];
			c.half = new double[STEPS + 1];
			double ha = half(flow) * (af.upstream != null && this.flow(af.upstream.i, af.upstream.j).amount >= MIN_FLOW ? 1 : 0.55);
			double hb = b.ocean ? half(flow) * 1.8 : to.sink() ? half(flow) : half(this.flow(b.i, b.j).amount);
			double la = level(a);
			double lb = level(b);
			double prev = la;
			c.minX = c.minZ = 1e18;
			c.maxX = c.maxZ = -1e18;
			Relief.Fields f = new Relief.Fields();
			for (int k = 0; k <= STEPS; k++) {
				double t = k / (double) STEPS;
				double t2 = t * t;
				double t3 = t2 * t;
				double h00 = 2 * t3 - 3 * t2 + 1;
				double h10 = t3 - 2 * t2 + t;
				double h01 = -2 * t3 + 3 * t2;
				double h11 = t3 - t2;
				c.px[k] = h00 * a.x + h10 * ta[0] + h01 * b.x + h11 * tb[0];
				c.pz[k] = h00 * a.z + h10 * ta[1] + h01 * b.z + h11 * tb[1];
				double ground = this.relief.base(c.px[k], c.pz[k], f) - 3.5;
				double want = Math.min(ground, la + (lb - la) * t * 0.6);
				prev = k == STEPS ? lb : k == 0 ? la : Math.max(lb, Math.min(prev, want));
				c.level[k] = prev;
				c.half[k] = ha + (hb - ha) * t;
				c.minX = Math.min(c.minX, c.px[k]);
				c.maxX = Math.max(c.maxX, c.px[k]);
				c.minZ = Math.min(c.minZ, c.pz[k]);
				c.maxZ = Math.max(c.maxZ, c.pz[k]);
			}
			double drop = la - lb;
			c.fallsPerBlock = drop / Math.max(60, Math.hypot(b.x - a.x, b.z - a.z));
			// Steep reaches break into pools joined by waterfalls; gentle ones step down a block at a time.
			c.step = c.fallsPerBlock > 0.34 ? 11 : c.fallsPerBlock > 0.2 ? 7 : c.fallsPerBlock > 0.1 ? 4 : c.fallsPerBlock > 0.05 ? 2 : 1;
			c.startLevel = (int) Math.ceil(la);
			return c;
		});
	}

	private static final int TILE = 64;
	private static final double REACH = 96;

	private List<Channel> near(double x, double z) {
		int tx = (int) Math.floor(x / TILE);
		int tz = (int) Math.floor(z / TILE);
		return this.tiles.get(tx, tz, () -> {
			List<Channel> list = new ArrayList<>(6);
			double x0 = tx * TILE - REACH;
			double z0 = tz * TILE - REACH;
			double x1 = (tx + 1) * TILE + REACH;
			double z1 = (tz + 1) * TILE + REACH;
			int ci = (int) Math.floor((tx + 0.5) * TILE / CELL);
			int cj = (int) Math.floor((tz + 0.5) * TILE / (CELL * 0.9));
			for (int j = cj - 2; j <= cj + 3; j++) {
				for (int i = ci - 3; i <= ci + 3; i++) {
					Channel c = this.channel(i, j);
					if (c.px != null && c.minX < x1 && c.maxX > x0 && c.minZ < z1 && c.maxZ > z0) {
						list.add(c);
					}
				}
			}
			return List.copyOf(list);
		});
	}

	/** Queries the network at a world position. */
	public void query(double x, double z, Reach out) {
		double qx = x + 24 * this.bend.at(x / 150, z / 150) + 5.5 * this.bend.at(x / 41 + 9, z / 41);
		double qz = z + 24 * this.bend.at(x / 150 + 70, z / 150) + 5.5 * this.bend.at(x / 41, z / 41 + 60);
		out.edge = 1e9;
		out.lake = false;
		out.steepness = 0;
		double weight = 0;
		double level = 0;
		double width = 0;
		for (Channel c : this.near(qx, qz)) {
			double edge;
			double half;
			double raw;
			int quant;
			double fx = 0;
			double fz = 0;
			if (c.lake) {
				double d = Math.hypot(qx - c.px[0], qz - c.pz[0]);
				double wobble = 1 + 0.30 * this.bend.at(qx / 58, qz / 58) + 0.12 * this.bend.at(qx / 21, qz / 21);
				half = c.radius;
				edge = d - c.radius * wobble;
				raw = c.level[0];
				quant = (int) Math.ceil(raw);
			} else {
				double bestD = 1e18;
				int bestK = 0;
				double bestT = 0;
				for (int k = 0; k < STEPS; k++) {
					double ax = c.px[k];
					double az = c.pz[k];
					double bx = c.px[k + 1] - ax;
					double bz = c.pz[k + 1] - az;
					double t = ((qx - ax) * bx + (qz - az) * bz) / (bx * bx + bz * bz + 1e-9);
					t = t < 0 ? 0 : t > 1 ? 1 : t;
					double dx = ax + bx * t - qx;
					double dz = az + bz * t - qz;
					double d = dx * dx + dz * dz;
					if (d < bestD) {
						bestD = d;
						bestK = k;
						bestT = t;
					}
				}
				half = c.half[bestK] + (c.half[bestK + 1] - c.half[bestK]) * bestT;
				half *= 1 + 0.22 * this.bend.at(qx / 33 + 5, qz / 33);
				edge = Math.sqrt(bestD) - half;
				raw = c.level[bestK] + (c.level[bestK + 1] - c.level[bestK]) * bestT;
				quant = c.step <= 1 ? (int) Math.ceil(raw - 0.05) : (int) Math.ceil(raw / c.step - 0.02) * c.step;
				quant = Math.min(quant, c.startLevel);
				quant = Math.max(quant, (int) Math.ceil(c.level[STEPS]));
				fx = c.px[bestK + 1] - c.px[bestK];
				fz = c.pz[bestK + 1] - c.pz[bestK];
			}
			double w = 1 / Math.pow(Math.max(edge, 0.4), 3);
			weight += w;
			level += w * raw;
			width += w * half;
			// Water of a lake wins over the channel that feeds it.
			if (edge < out.edge || c.lake && edge < 0) {
				if (!(out.lake && out.edge < 0) || c.lake) {
					out.edge = edge;
					out.half = half;
					out.level = quant;
					out.lake = c.lake;
					out.flowX = fx;
					out.flowZ = fz;
					out.steepness = c.fallsPerBlock;
				}
			}
		}
		if (weight > 0) {
			out.half = out.edge < 0 ? out.half : width / weight;
			double free = level / weight;
			out.smoothLevel = out.level + (free - out.level) * Relief.smooth(1.5, 9, out.edge);
		}
	}
}
