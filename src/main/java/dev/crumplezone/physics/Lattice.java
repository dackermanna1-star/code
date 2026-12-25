package dev.crumplezone.physics;

import java.util.List;

/** Immutable blueprint of a vehicle's node/beam structure at rest. Shared by the server simulation and the client. */
public final class Lattice {
	/** Resists stretching and compressing. */
	public static final byte NORMAL = 0;
	/** Only pushes back when shorter than its rest length (panel stops). */
	public static final byte SUPPORT = 1;
	/** Only pulls when longer than its rest length (door check straps). */
	public static final byte ROPE = 2;

	public int nodes;
	public double[] x;
	public double[] y;
	public double[] z;
	public double[] mass;
	/** Index into {@link #parts}. */
	public int[] nodePart;

	public int beams;
	public int[] beamA;
	public int[] beamB;
	public double[] rest;
	public double[] stiffness;
	public double[] damp;
	/** Force at which the beam starts to deform permanently. */
	public double[] yield;
	/** Tensile strain (relative to the undeformed length) at which the beam snaps. */
	public double[] breakStrain;
	/** Permanent shortening at which the beam shears off; 1 or more means never. */
	public double[] crushBreak;
	/** Tensile force at which the beam snaps no matter its strain. */
	public double[] strength;
	public byte[] beamType;
	/** Latch this beam belongs to, or -1. */
	public int[] beamLatch;

	public List<Part> parts;
	public List<Latch> latches;

	/** Outer shell used for contact, wound counter-clockwise seen from outside. */
	public int tris;
	public int[] tri;

	public WheelMount[] wheels;

	/** Node groups that define the vehicle's own frame of reference. */
	public int[] refFront;
	public int[] refRear;
	public int[] refLeft;
	public int[] refRight;
	/** Engine block nodes, coolant/front-end nodes and fuel tank nodes for damage checks. */
	public int[] engineNodes;
	public int[] radiatorBeams;
	public int[] tankBeams;
	public int[] cabinNodes;
	/** Per part: the beams that hold it to the rest of the vehicle, and the share that may break before all of it tears off. */
	public int[][] partMounts;
	public double[] partTear;

	public record Part(String name, int first, int count) {
	}

	/** A panel that can be popped open: disabling these beams frees the panel to swing on its hinges. */
	public record Latch(String name, int part, double[] handle, double[] openDir) {
	}

	public static final class WheelMount {
		public int hub;
		/** Two inner pivots of the control arm and the top strut mount. */
		public int armFront;
		public int armRear;
		public int tower;
		public int armFrontBeam;
		public int armRearBeam;
		public boolean left;
		public boolean front;
		public double radius;
		public double width;
		public double grip;
		/** Grip multiplier on fully loose ground. */
		public double looseGrip = 1;
		public double spring;
		public double bumpDamp;
		public double reboundDamp;
		public double preload;
		public double restLength;
		public double minLength;
		public double maxLength;
		public double rollBar;
		public double inertia;
		public double brake;
		public double handbrake;
		public double driveShare;
	}

	public int partIndex(String name) {
		for (int i = 0; i < parts.size(); i++) {
			if (parts.get(i).name().equals(name)) {
				return i;
			}
		}
		return -1;
	}
}
