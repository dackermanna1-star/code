package dev.crumplezone.physics;

/** Driver inputs, already merged from whatever device is in use. */
public final class Controls {
	/** 0..1 */
	public double throttle;
	/** 0..1; also engages reverse once the vehicle has stopped (automatic gearbox). */
	public double brake;
	/** -1 (right) .. 1 (left) */
	public double steer;
	public boolean handbrake;
	public boolean occupied;
	public boolean manual;
	/** Traction and stability control. */
	public boolean assists = true;
	public int shiftRequest;

	public void release() {
		throttle = 0;
		brake = 0;
		steer = 0;
		handbrake = true;
		occupied = false;
		shiftRequest = 0;
	}
}
