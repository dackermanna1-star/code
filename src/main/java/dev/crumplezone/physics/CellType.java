package dev.crumplezone.physics;

/**
 * Collision description of one block as the solver sees it: a list of boxes, or a sloped surface given by the heights
 * of its four top corners.
 */
public final class CellType {
	public static final CellType AIR = new CellType(null, null, Surface.STONE, false, Double.POSITIVE_INFINITY, false);
	public static final CellType WATER = new CellType(null, null, Surface.MUD, false, Double.POSITIVE_INFINITY, true);
	private static final double[] FULL = {0, 0, 0, 1, 1, 1};

	/** Flattened boxes, six numbers each (min xyz, max xyz) in cell space; null when not made of boxes. */
	public final double[] boxes;
	/** Corner heights (x0z0, x1z0, x0z1, x1z1) of a sloped top; null when not a slope. */
	public final double[] slope;
	public final Surface surface;
	/** Natural ground gets its one-block steps smoothed into ramps. */
	public final boolean natural;
	/** Impulse in newton-seconds within one tick that destroys the block. */
	public final double breakImpulse;
	public final boolean fluid;
	public final boolean full;
	/** Height of the top of the cell, used for terrain smoothing. */
	public final double top;

	public CellType(double[] boxes, double[] slope, Surface surface, boolean natural, double breakImpulse, boolean fluid) {
		this.boxes = boxes;
		this.slope = slope;
		this.surface = surface;
		this.natural = natural;
		this.breakImpulse = breakImpulse;
		this.fluid = fluid;
		boolean f = false;
		double t = 0;

		if (boxes != null) {
			for (int i = 0; i < boxes.length; i += 6) {
				f |= boxes[i] <= 0 && boxes[i + 1] <= 0 && boxes[i + 2] <= 0
						&& boxes[i + 3] >= 1 && boxes[i + 4] >= 1 && boxes[i + 5] >= 1;
				t = Math.max(t, boxes[i + 4]);
			}
		}

		this.full = f;
		this.top = t;
	}

	public static CellType full(Surface surface, boolean natural, double breakImpulse) {
		return new CellType(FULL, null, surface, natural, breakImpulse, false);
	}

	public static CellType slope(double h00, double h10, double h01, double h11, Surface surface) {
		return new CellType(null, new double[] {h00, h10, h01, h11}, surface, false, Double.POSITIVE_INFINITY, false);
	}

	public boolean solid() {
		return this.boxes != null || this.slope != null;
	}
}
