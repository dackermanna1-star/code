package dev.criticality.client.sim;

/**
 * Parametric state of one detonation at one instant: everything the shaders need to draw it. Mirrors the
 * {@code Detonation} struct in {@code include/detonation.glsl}. Mutable and reused, so evaluating it allocates nothing.
 */
public final class CloudState {
	public float age;

	// Vortex cap, relative to ground zero.
	public float capX, capY, capZ;
	public float ringRadius;
	public float tubeRadius;
	public float squash;
	public float domeRise;
	public float billow;

	// Motion of the gas.
	public float roll;
	public float updraught;
	public float flowPeriod;
	public float noiseWavelength;

	// Column.
	public float stemRadius, stemFlare, stemCollar, stemDensity;

	// Ground hugging dust.
	public float skirtRadius, skirtHeight, skirtDensity;

	// Blast front.
	public float frontRadius, frontThickness, frontDust, frontHeight;
	/** Strength of the visible refraction in the front, 0..1. */
	public float frontRefraction;

	// Condensation.
	public float wilsonRadius, wilsonThickness, wilsonDensity, pileusDensity;
	public float ringsHeight, ringsRadius, ringsDensity, ringsThickness;

	// Material.
	public float smokeR, smokeG, smokeB, extinction;
	public float dustR, dustG, dustB, erosion;
	public float fireR, fireG, fireB, temperature;

	// Emitted light.
	public float glowR, glowG, glowB, glowRadius;
	public float glowX, glowY, glowZ, flash;

	// Scorched ground.
	public float scorchRadius, groundHeat, craterRadius, seed;

	// Bounds.
	public float boundRadius, boundTop, boundBottom, opacity;

	/** Rough upper bound on how far any visible part reaches from ground zero. */
	public float reach() {
		return Math.max(boundRadius, boundTop);
	}

	public boolean hasVolume() {
		return opacity > 0.002F && boundTop > boundBottom;
	}
}
