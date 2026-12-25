package com.casinocraft.game.pusher;

/**
 * One coin or prize. {@code x} runs across the machine (0 = centre), {@code y} is the height of the underside above the
 * lower deck and {@code z} is the distance from the back wall towards the player.
 */
public final class PusherBody {
	public final int id;
	public final BodyKind kind;
	public double x;
	public double y;
	public double z;
	/** Lean of the disc in radians towards +x and +z. */
	public double tiltX;
	public double tiltZ;

	double velocityX;
	/** Downwards, in blocks per tick. */
	double fallSpeed;
	double velocityZ;
	/** Displacement picked up from whatever this body rested on during the current tick. */
	double carryX;
	double carryZ;
	/** Position at the start of the tick, used to work out how far neighbours pushed this body. */
	double startX;
	double startZ;
	double pushX;
	double pushZ;
	boolean onShelf;
	boolean resting;
	int supportCount;
	final PusherBody[] supports = new PusherBody[PusherPhysics.MAX_SUPPORTS];

	public PusherBody(int id, BodyKind kind, double x, double y, double z) {
		this.id = id;
		this.kind = kind;
		this.x = x;
		this.y = y;
		this.z = z;
	}

	/** Whether the body has left the playfield and is on its way into the tray or a gutter. */
	public boolean isLeaving() {
		return this.y < -0.02;
	}

	public boolean isResting() {
		return this.resting;
	}
}
