package dev.umbralight.client.config;

/**
 * Lighting quality presets. The volume is the area around the camera in which light is traced block by block; outside of
 * it, light follows vanilla's light levels with Umbralight's brightness curve.
 */
public enum Quality {
	/** For integrated graphics on battery power. */
	PERFORMANCE(64, 64, false, 512, 28, 4, 1, 6, false),
	/** Default. Chosen for a fanless Apple M1. */
	BALANCED(128, 64, true, 1024, 44, 8, 2, 10, false),
	HIGH(128, 128, true, 2048, 64, 10, 4, 16, true),
	/** Needs a dedicated graphics card and about 250 MB of extra memory. */
	ULTRA(256, 128, true, 2048, 96, 12, 4, 24, true);

	/** Width and length of the traced volume in blocks. A power of two. */
	public final int volumeWidth;
	/** Height of the traced volume in blocks. A power of two. */
	public final int volumeHeight;
	/** Whether light reflected by surfaces is solved. */
	public final boolean bounceLight;
	/** Edge length of the sun and moon shadow map in texels. */
	public final int shadowResolution;
	/** Upper limit of steps per shadow ray. */
	public final int raySteps;
	/** Number of moving lights drawn at once. */
	public final int dynamicLights;
	/** How many of the flashlights in view also reflect light off the spot they hit. */
	public final int flashlightBounces;
	/** Samples along each view ray through a flashlight beam. */
	public final int beamSteps;
	/** Whether obstacles cast shadows into the haze of a beam. */
	public final boolean beamShadows;

	Quality(int volumeWidth, int volumeHeight, boolean bounceLight, int shadowResolution, int raySteps, int dynamicLights,
			int flashlightBounces, int beamSteps, boolean beamShadows) {
		this.volumeWidth = volumeWidth;
		this.volumeHeight = volumeHeight;
		this.bounceLight = bounceLight;
		this.shadowResolution = shadowResolution;
		this.raySteps = raySteps;
		this.dynamicLights = dynamicLights;
		this.flashlightBounces = flashlightBounces;
		this.beamSteps = beamSteps;
		this.beamShadows = beamShadows;
	}
}
