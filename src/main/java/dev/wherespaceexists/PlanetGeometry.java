package dev.wherespaceexists;

/**
 * The shape of the world, shared by rendering and physics.
 *
 * <p>Minecraft's continents are only a few kilometres wide, so a planet they can fill has to be small. A planet that
 * small would curve visibly at your feet. The answer is a radius that depends on altitude: nearly flat while you stand
 * on it, easing down to its true size as you climb. Horizon distance still grows with every block gained, so from the
 * inside it is indistinguishable from climbing away from a world that never changed.
 */
public final class PlanetGeometry {
	/** World height that counts as the planet's surface. */
	public static final double SEA_LEVEL = 63.0;
	/** Radius seen from deep space, in blocks. */
	public static final double SPACE_RADIUS = 12_000.0;
	/** How much larger the radius is at sea level, beyond its size in space. */
	private static final double GROUND_FLATTENING = 40.0;
	/** Altitude at which half of that flattening is gone. */
	private static final double FLATTENING_FALLOFF = 150.0;

	/** The real Earth, which the atmosphere is modelled on. */
	public static final double EARTH_RADIUS_KM = 6360.0;

	/** Altitude above sea level where real chunks begin to give way to the planet. */
	public static final double CHUNK_FADE_START = 420.0;
	/** Altitude above sea level where only the planet is drawn. */
	public static final double CHUNK_FADE_END = 760.0;
	/** Altitude above sea level where the server stops loading chunks. Must stay above {@link #CHUNK_FADE_END}. */
	public static final double CHUNK_LOAD_CEILING = 950.0;
	/** On the way down chunks resume a little lower, so hovering at the ceiling does not load and unload endlessly. */
	public static final double CHUNK_LOAD_RESUME = 880.0;

	private PlanetGeometry() {
	}

	public static double altitude(double worldY) {
		return worldY - SEA_LEVEL;
	}

	/** Planet radius, in blocks, for a viewer at the given altitude. */
	public static double radius(double altitude) {
		double height = Math.max(altitude, 0.0);
		return SPACE_RADIUS * (1.0 + GROUND_FLATTENING / (1.0 + height / FLATTENING_FALLOFF));
	}

	/** Kilometres of real Earth represented by one block, for a viewer at the given altitude. */
	public static double kilometresPerBlock(double altitude) {
		return EARTH_RADIUS_KM / radius(altitude);
	}

	/** Altitude above the real Earth that has exactly the same horizon as this one. */
	public static double earthAltitudeKm(double altitude) {
		return Math.max(altitude, 0.0) * kilometresPerBlock(altitude);
	}

	/** How much the air still pushes on things: 1 anywhere people build, 0 in space. */
	public static double airGrip(double worldY) {
		double t = Math.clamp((earthAltitudeKm(altitude(worldY)) - 19.0) / 66.0, 0.0, 1.0);
		return 1.0 - t * t * (3.0 - 2.0 * t);
	}

	/**
	 * How much faster powered flight is than near the ground. Growing with altitude keeps the climb feeling steady: the
	 * horizon falls away at the same rate all the way from the clouds to deep space.
	 */
	public static double travelScale(double worldY) {
		return 1.0 + Math.max(0.0, altitude(worldY) - 260.0) / 300.0;
	}

	/**
	 * Gravity relative to the ground. Untouched anywhere people build, then fading as you leave the atmosphere, standing
	 * in for the free fall of orbit. A trace always remains, so an abandoned traveller drifts home eventually.
	 */
	public static double gravityFactor(double worldY) {
		double km = earthAltitudeKm(altitude(worldY));
		double t = Math.clamp((km - 30.0) / 170.0, 0.0, 1.0);
		return 1.0 - 0.98 * (t * t * (3.0 - 2.0 * t));
	}
}
