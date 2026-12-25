package dev.crumplezone.physics;

/** Mutable result of a collision query. */
public final class Contact {
	public double nx, ny, nz;
	public double depth;
	public Surface surface = Surface.STONE;
	/** Index of the touched cell in its grid, or -1. */
	public int cell = -1;
}
