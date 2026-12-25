package dev.crumplezone.physics;

/** Driver inputs, in the terms of the pedals and wheel rather than keys. */
public final class Controls {
	/** Forward and backward demand; what they do depends on speed and gear, as in most driving games. */
	public double forward, backward;
	/** -1 is full right, +1 is full left. */
	public double steer;
	public boolean handbrake;
	public boolean manual;
	public boolean assists = true;

	public void clear() {
		this.forward = 0;
		this.backward = 0;
		this.steer = 0;
		this.handbrake = false;
	}
}
