package dev.crumplezone.car;

/** Rest geometry of one wheel and the links that carry it. */
public final class WheelMount {
	public final int index;
	public final boolean front;
	/** +1 on the left of the car, -1 on the right. */
	public final int side;
	public final double x, y, z, radius, width;
	/** Upper ball joint, lower ball joint, steering arm and the outer hub face. */
	public final int[] hub;
	/** Barycentric weights that express the wheel centre, and its axle direction, in terms of the hub nodes. */
	public final double[] centre, axle;
	public final Link[] arms;
	public final Link tie;
	public final Link strut;
	public final double spring, damper, bump, droop, strutRest;

	/** A two-point link whose far end may sit between two chassis nodes. */
	public static final class Link {
		public final int hub, a, b;
		public final double weightB, rest;

		Link(int hub, int a, int b, double weightB, double rest) {
			this.hub = hub;
			this.a = a;
			this.b = b;
			this.weightB = weightB;
			this.rest = rest;
		}
	}

	WheelMount(int index, boolean front, int side, double x, double y, double z, double radius, double width, int[] hub, double[] centre,
			double[] axle, Link[] arms, Link tie, Link strut, double spring, double damper, double travel, double preload) {
		this.index = index;
		this.front = front;
		this.side = side;
		this.x = x;
		this.y = y;
		this.z = z;
		this.radius = radius;
		this.width = width;
		this.hub = hub;
		this.centre = centre;
		this.axle = axle;
		this.arms = arms;
		this.tie = tie;
		this.strut = strut;
		this.spring = spring;
		this.damper = damper;
		this.bump = strut.rest - travel;
		this.droop = strut.rest + travel * 0.9;
		this.strutRest = strut.rest + preload / spring;
	}
}
