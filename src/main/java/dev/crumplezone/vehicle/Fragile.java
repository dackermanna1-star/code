package dev.crumplezone.vehicle;

import dev.crumplezone.physics.Lattice;
import dev.crumplezone.physics.SoftBody;

import java.util.ArrayList;
import java.util.List;

/** A window or lamp that cracks and then shatters when the metal around it moves. */
public final class Fragile {
	public static final int WINDSCREEN = 0;
	public static final int REAR_WINDOW = 1;
	public static final int FRONT_LEFT = 2;
	public static final int FRONT_RIGHT = 3;
	public static final int REAR_LEFT = 4;
	public static final int REAR_RIGHT = 5;
	public static final int HEAD_LEFT = 6;
	public static final int HEAD_RIGHT = 7;
	public static final int TAIL_LEFT = 8;
	public static final int TAIL_RIGHT = 9;
	public static final int COUNT = 10;

	public static final byte INTACT = 0;
	public static final byte CRACKED = 1;
	public static final byte SHATTERED = 2;

	public final double x;
	public final double y;
	public final double z;
	private final int[] nodes;
	private final double[] rest;
	public final boolean lamp;

	private Fragile(Lattice l, double x, double y, double z, int part, boolean lamp) {
		this.x = x;
		this.y = y;
		this.z = z;
		this.lamp = lamp;
		List<Integer> c = new ArrayList<>();
		for (int i = 0; i < l.nodes; i++) {
			if (l.nodePart[i] == part) {
				c.add(i);
			}
		}
		c.sort(java.util.Comparator.comparingDouble(i -> sq(l.x[i] - x) + sq(l.y[i] - y) + sq(l.z[i] - z)));
		int n = Math.min(lamp ? 5 : 7, c.size());
		nodes = new int[n];
		for (int i = 0; i < n; i++) {
			nodes[i] = c.get(i);
		}
		rest = new double[n * n];
		for (int i = 0; i < n; i++) {
			for (int j = 0; j < n; j++) {
				rest[i * n + j] = Math.sqrt(sq(l.x[nodes[i]] - l.x[nodes[j]]) + sq(l.y[nodes[i]] - l.y[nodes[j]]) + sq(l.z[nodes[i]] - l.z[nodes[j]]));
			}
		}
	}

	private static double sq(double v) {
		return v * v;
	}

	/** Largest relative change in the distances between the surrounding nodes. */
	public double distortion(SoftBody b) {
		double worst = 0;
		int n = nodes.length;
		for (int i = 0; i < n; i++) {
			for (int j = 0; j < i; j++) {
				int p = nodes[i];
				int q = nodes[j];
				double d = Math.sqrt(sq(b.px[p] - b.px[q]) + sq(b.py[p] - b.py[q]) + sq(b.pz[p] - b.pz[q]));
				worst = Math.max(worst, Math.abs(d / rest[i * n + j] - 1));
			}
		}
		return worst;
	}

	public boolean on(SoftBody b) {
		return b.nodeOn[nodes[0]];
	}

	public double[] position(SoftBody b) {
		double[] p = new double[3];
		for (int i : nodes) {
			p[0] += b.px[i] / nodes.length;
			p[1] += b.py[i] / nodes.length;
			p[2] += b.pz[i] / nodes.length;
		}
		return p;
	}

	public static Fragile[] of(VehicleSpec s, BodyShape shape, Lattice l) {
		Fragile[] f = new Fragile[COUNT];
		double gy = (s.belt.at(s.cowlZ) + s.roofFront) / 2;
		f[WINDSCREEN] = new Fragile(l, 0, gy, (s.cowlZ + s.headerZ) / 2, 0, false);
		boolean gate = s.layout == VehicleSpec.Layout.HATCH || s.layout == VehicleSpec.Layout.VAN;
		f[REAR_WINDOW] = new Fragile(l, 0, (s.belt.at(s.backZ) + s.roofRear) / 2, (s.backZ + s.rearHeaderZ) / 2, gate ? l.partIndex("trunk") : 0, false);
		double wx = (shape.edgeX(0) + s.roofHalf) / 2;
		double dz = (s.frontDoorFront + s.frontDoorRear) / 2;
		double wy = (s.belt.at(dz) + s.roofMid) / 2;
		f[FRONT_LEFT] = new Fragile(l, wx, wy, dz, l.partIndex("door_fl"), false);
		f[FRONT_RIGHT] = new Fragile(l, -wx, wy, dz, l.partIndex("door_fr"), false);
		double rz = s.fourDoor ? (s.frontDoorRear + s.rearDoorRear) / 2 : (s.frontDoorRear + s.rearHeaderZ) / 2;
		f[REAR_LEFT] = new Fragile(l, wx, wy, rz, s.fourDoor ? l.partIndex("door_rl") : 0, false);
		f[REAR_RIGHT] = new Fragile(l, -wx, wy, rz, s.fourDoor ? l.partIndex("door_rr") : 0, false);
		double hy = s.bottom.at(s.zFront) + 0.7 * (s.belt.at(s.zFront) - s.bottom.at(s.zFront));
		double ty = s.bottom.at(s.zRear) + 0.7 * (s.belt.at(s.zRear) - s.bottom.at(s.zRear));
		f[HEAD_LEFT] = new Fragile(l, s.halfWidth * 0.75, hy, s.zFront - 0.2, 0, true);
		f[HEAD_RIGHT] = new Fragile(l, -s.halfWidth * 0.75, hy, s.zFront - 0.2, 0, true);
		f[TAIL_LEFT] = new Fragile(l, s.halfWidth * 0.8, ty, s.zRear + 0.12, 0, true);
		f[TAIL_RIGHT] = new Fragile(l, -s.halfWidth * 0.8, ty, s.zRear + 0.12, 0, true);
		return f;
	}
}
