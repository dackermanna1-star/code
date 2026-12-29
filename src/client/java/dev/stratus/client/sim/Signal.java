package dev.stratus.client.sim;

/** Scalar outputs of the weather simulation. All of them are interpolated between ticks for rendering. */
public enum Signal {
	/** Cloud build-up ahead of and during bad weather, 0 to 1. */
	BUILD,
	/** Progress of the precipitation front, 0 to 1. */
	FRONT,
	/** Thunderstorm severity, 0 to 1. */
	STORM,
	/** Precipitation intensity at the camera after the storm cell and the biome were applied, 0 to 1. */
	PRECIPITATION,
	/** 1 where precipitation falls as rain, 0 where it falls as snow. */
	RAIN_SHARE,
	WETNESS,
	PUDDLES,
	MUD,
	SNOW_COVER,
	/** Extinction coefficient of the general haze, per block. Falling rain is accounted for in {@link #CURTAIN}. */
	HAZE,
	/** Extinction coefficient inside the heaviest part of a storm cell, per block. */
	CURTAIN,
	/** Extinction coefficient of ground fog at the surface, per block. */
	GROUND_FOG,
	/** Scale height of the ground fog in blocks. */
	GROUND_FOG_HEIGHT,
	CLOUD_COVER,
	CLOUD_DARKNESS,
	/** 0 for puffy cumulus, 1 for a flat stratus deck. */
	CLOUD_STRATIFORM,
	CLOUD_BASE,
	CLOUD_THICKNESS,
	/** Metres (blocks) per second. */
	WIND_SPEED,
	GUSTINESS,
	WIND_X,
	WIND_Z,
	/** How dry and dusty the air is, 0 to 1. */
	DUST;

	public static final int COUNT = values().length;
}
