package dev.crumplezone.physics;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** Immutable rest-state description of a node/beam body. Shared by every car of a model, on both sides. */
public final class Structure {
	public final int nodeCount;
	public final double[] x, y, z, mass;
	/** Which detachable part each node belongs to. */
	public final byte[] group;

	public final int beamCount;
	public final int[] beamA, beamB;
	public final double[] stiffness, damping, rest, yieldTension, yieldCompression, breakStrain, strength;

	/** Outward-facing collision triangles, three node indices each. */
	public final int[] triangles;
	public final double totalMass;

	private Structure(Builder b) {
		this.nodeCount = b.nodes.size();
		this.x = new double[this.nodeCount];
		this.y = new double[this.nodeCount];
		this.z = new double[this.nodeCount];
		this.mass = new double[this.nodeCount];
		this.group = new byte[this.nodeCount];
		double total = 0;

		for (int i = 0; i < this.nodeCount; i++) {
			double[] n = b.nodes.get(i);
			this.x[i] = n[0];
			this.y[i] = n[1];
			this.z[i] = n[2];
			this.mass[i] = n[3];
			this.group[i] = (byte) n[4];
			total += n[3];
		}

		this.totalMass = total;
		this.beamCount = b.beams.size();
		this.beamA = new int[this.beamCount];
		this.beamB = new int[this.beamCount];
		this.stiffness = new double[this.beamCount];
		this.damping = new double[this.beamCount];
		this.rest = new double[this.beamCount];
		this.yieldTension = new double[this.beamCount];
		this.yieldCompression = new double[this.beamCount];
		this.breakStrain = new double[this.beamCount];
		this.strength = new double[this.beamCount];

		for (int i = 0; i < this.beamCount; i++) {
			BeamSpec s = b.beams.get(i);
			this.beamA[i] = s.a;
			this.beamB[i] = s.b;
			this.stiffness[i] = s.material.stiffness;
			this.yieldTension[i] = s.material.yieldTension * s.scale;
			this.yieldCompression[i] = s.material.yieldCompression * s.scale;
			this.breakStrain[i] = s.material.breakStrain;
			this.strength[i] = s.material.strength * s.scale;
			// Brittle fittings never yield; make sure the solver still looks at them once they reach breaking point.
			this.yieldTension[i] = Math.min(this.yieldTension[i], this.strength[i]);
			this.yieldCompression[i] = Math.min(this.yieldCompression[i], this.strength[i]);
			this.rest[i] = this.distance(s.a, s.b);
		}

		this.stabilise();
		this.triangles = b.triangles.stream().mapToInt(Integer::intValue).toArray();
	}

	public double distance(int a, int b) {
		double dx = this.x[a] - this.x[b];
		double dy = this.y[a] - this.y[b];
		double dz = this.z[a] - this.z[b];
		return Math.sqrt(dx * dx + dy * dy + dz * dz);
	}

	/** Scales stiffness down around light nodes so that explicit integration stays stable at the solver's time step. */
	private void stabilise() {
		double dt = SoftBody.DT;
		double[] sum = new double[this.nodeCount];

		for (int i = 0; i < this.beamCount; i++) {
			sum[this.beamA[i]] += this.stiffness[i];
			sum[this.beamB[i]] += this.stiffness[i];
		}

		for (int i = 0; i < this.beamCount; i++) {
			double limitA = 0.55 * this.mass[this.beamA[i]] / (dt * dt) / sum[this.beamA[i]];
			double limitB = 0.55 * this.mass[this.beamB[i]] / (dt * dt) / sum[this.beamB[i]];
			this.stiffness[i] *= Math.min(1, Math.min(limitA, limitB));
			double reduced = this.mass[this.beamA[i]] * this.mass[this.beamB[i]] / (this.mass[this.beamA[i]] + this.mass[this.beamB[i]]);
			this.damping[i] = 0.12 * Math.sqrt(this.stiffness[i] * reduced);
		}
	}

	/** Mechanical properties of a class of beams. Forces are in newtons. */
	public record Material(double stiffness, double yieldTension, double yieldCompression, double breakStrain, double strength) {
		public Material scaled(double f) {
			return new Material(this.stiffness * Math.sqrt(f), this.yieldTension * f, this.yieldCompression * f, this.breakStrain, this.strength * f);
		}
	}

	private record BeamSpec(int a, int b, Material material, double scale) {
	}

	public static final class Builder {
		private final List<double[]> nodes = new ArrayList<>();
		private final List<BeamSpec> beams = new ArrayList<>();
		private final List<Integer> triangles = new ArrayList<>();
		private final java.util.Set<Long> seen = new java.util.HashSet<>();

		public int node(double x, double y, double z, double mass, int group) {
			this.nodes.add(new double[] {x, y, z, mass, group});
			return this.nodes.size() - 1;
		}

		public double[] position(int node) {
			return Arrays.copyOf(this.nodes.get(node), 3);
		}

		/** Live {x, y, z, mass, group} of a node. */
		public double[] raw(int node) {
			return this.nodes.get(node);
		}

		public int size() {
			return this.nodes.size();
		}

		public void addMass(int node, double mass) {
			this.nodes.get(node)[3] += mass;
		}

		public void beam(int a, int b, Material material) {
			this.beam(a, b, material, 1);
		}

		/** Adds a beam unless the pair is already joined. */
		public void beam(int a, int b, Material material, double scale) {
			if (a == b || a < 0 || b < 0) {
				return;
			}

			if (this.seen.add((long) Math.min(a, b) << 32 | Math.max(a, b))) {
				this.beams.add(new BeamSpec(a, b, material, scale));
			}
		}

		/** Adds a triangle, flipping it if needed so that its normal points away from the given interior point. */
		public void triangle(int a, int b, int c, double ix, double iy, double iz) {
			double[] p = this.nodes.get(a);
			double[] q = this.nodes.get(b);
			double[] r = this.nodes.get(c);
			double ux = q[0] - p[0];
			double uy = q[1] - p[1];
			double uz = q[2] - p[2];
			double vx = r[0] - p[0];
			double vy = r[1] - p[1];
			double vz = r[2] - p[2];
			double nx = uy * vz - uz * vy;
			double ny = uz * vx - ux * vz;
			double nz = ux * vy - uy * vx;
			double out = nx * (p[0] - ix) + ny * (p[1] - iy) + nz * (p[2] - iz);
			this.triangles.add(a);
			this.triangles.add(out >= 0 ? b : c);
			this.triangles.add(out >= 0 ? c : b);
		}

		public void quad(int a, int b, int c, int d, double ix, double iy, double iz) {
			this.triangle(a, b, c, ix, iy, iz);
			this.triangle(a, c, d, ix, iy, iz);
		}

		public Structure build() {
			return new Structure(this);
		}
	}
}
