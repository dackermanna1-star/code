package dev.stratus.client.surface;

/** How a block's vertices react to wind. The ordinal is baked into chunk meshes (4 bits). */
public enum MotionKind {
	NONE,
	LEAVES,
	/** Rooted at the bottom. */
	PLANT,
	/** Fixed at the top. */
	HANGING,
	AQUATIC,
	WATER_SURFACE
}
