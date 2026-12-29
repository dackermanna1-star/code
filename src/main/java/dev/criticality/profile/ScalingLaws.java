package dev.criticality.profile;

/**
 * Yield to size relations. Real blast effects scale with the cube root of the yield; those exponents are kept but
 * softened, because a true-to-scale Tsar Bomba fireball would be 8 km wide while a Minecraft world is 384 blocks tall.
 * The ordering and the proportions between devices survive, which is what makes them read correctly next to each other.
 *
 * <p>A profile only has to state its yield: every dimension it leaves out is derived here.
 */
public final class ScalingLaws {
	private ScalingLaws() {
	}

	/** Peak fireball radius in blocks. 15 kt gives about 26, 50 Mt gives about 180. */
	public static float fireballRadius(float kilotons) {
		return (float) (14.0 * Math.pow(kilotons, 0.235));
	}

	/** Height of the stabilised cloud top in blocks. */
	public static float cloudHeight(float kilotons) {
		return (float) (168.0 * Math.pow(kilotons, 0.185));
	}

	/** Radius of the stabilised cap. Megaton clouds hit the tropopause and spread, so they are relatively wider. */
	public static float capRadius(float kilotons) {
		double decades = Math.log10(Math.max(kilotons, 1.0e-3));
		return (float) (cloudHeight(kilotons) * Math.clamp(0.33 + 0.04 * decades, 0.22, 0.58));
	}

	/** Radius of moderate blast damage: stone walls stand, wooden houses have collapsed. */
	public static float blastRadius(float kilotons) {
		return (float) (62.0 * Math.pow(kilotons, 0.235));
	}

	/** Apparent crater radius of a surface burst. */
	public static float craterRadius(float kilotons) {
		return (float) (9.0 * Math.pow(kilotons, 0.22));
	}

	/** Height that maximises the area of blast damage, used as the default for air bursts. */
	public static float optimalBurstHeight(float kilotons) {
		return fireballRadius(kilotons) * 1.35F;
	}

	/** Seconds the fireball needs to reach full size. */
	public static float fireballSeconds(float kilotons) {
		return (float) (0.9 * Math.pow(kilotons, 0.09));
	}

	/** Time constant of the buoyant rise in seconds. */
	public static float riseSeconds(float kilotons) {
		return (float) (10.5 * Math.pow(kilotons, 0.095));
	}

	/** Seconds until the cloud starts to dissolve. */
	public static float lingerSeconds(float kilotons) {
		return (float) (85.0 * Math.pow(kilotons, 0.075));
	}
}
