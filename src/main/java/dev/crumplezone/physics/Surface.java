package dev.crumplezone.physics;

/** Tyre-relevant properties of a ground material. */
public enum Surface {
	ASPHALT(1.05, 0.012, 0.55, 0),
	CONCRETE(0.98, 0.013, 0.55, 0),
	STONE(0.90, 0.018, 0.50, 0),
	WOOD(0.78, 0.016, 0.42, 0),
	METAL(0.62, 0.012, 0.35, 0),
	DIRT(0.70, 0.045, 0.55, 1),
	GRASS(0.62, 0.050, 0.50, 1),
	GRAVEL(0.58, 0.060, 0.55, 1),
	SAND(0.52, 0.110, 0.55, 1),
	MUD(0.42, 0.120, 0.50, 1),
	SNOW(0.32, 0.055, 0.35, 2),
	ICE(0.11, 0.010, 0.10, 3),
	SOFT(0.60, 0.090, 0.70, 0);

	/** Peak tyre friction coefficient. */
	public final double grip;
	/** Rolling resistance coefficient. */
	public final double roll;
	/** Friction of bare metal bodywork sliding over it. */
	public final double body;
	/** 0 = hard (rubber smoke and skid marks), 1 = loose (dust, ruts), 2 = snow, 3 = ice. */
	public final int kind;

	private static final Surface[] VALUES = values();

	Surface(double grip, double roll, double body, int kind) {
		this.grip = grip;
		this.roll = roll;
		this.body = body;
		this.kind = kind;
	}

	public static Surface byId(int id) {
		return VALUES[Math.floorMod(id, VALUES.length)];
	}
}
