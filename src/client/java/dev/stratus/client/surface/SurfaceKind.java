package dev.stratus.client.surface;

/** How a material responds to water. The ordinal is baked into chunk meshes and the surface map (3 bits). */
public enum SurfaceKind {
	/** Wood, wool, brickwork made of soft material. */
	POROUS,
	SOIL,
	SAND,
	STONE,
	/** Glass, ice, metal. */
	SMOOTH,
	FOLIAGE,
	WATER,
	/** Lava, light sources and snow: never darkened by rain. */
	INERT;

	private static final SurfaceKind[] VALUES = values();

	public static SurfaceKind byIndex(int index) {
		return VALUES[index & 7];
	}
}
