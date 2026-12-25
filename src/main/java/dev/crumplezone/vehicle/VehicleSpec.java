package dev.crumplezone.vehicle;

/**
 * Everything that defines a vehicle. The physics lattice and the visible mesh are both generated from
 * this, so adding a car means adding one of these.
 *
 * <p>Local axes: +x left, +y up, +z forward. The origin sits on the ground midway between the axles.
 */
public final class VehicleSpec {
	public enum Layout { SEDAN, COUPE, HATCH, PICKUP, VAN }

	public enum Drive { FWD, RWD, AWD }

	public String id;
	public String name;
	public Layout layout = Layout.SEDAN;
	public int defaultColor = 0xB01217;

	// --- plan and side profile ---
	public double zFront;
	public double zRear;
	public double halfWidth;
	public double frontCap = 0.7;
	public double rearCap = 0.55;
	public double frontTaper = 0.05;
	public double rearTaper = 0.04;
	public double frontRound = 3.0;
	public double rearRound = 4.0;
	public Curve bottom;
	public Curve belt;
	public Curve top;
	/** Inset of the skin along its outward normal, by height fraction (0 = sill, 1 = shoulder). */
	public Curve sideProfile = Curve.of(0, 0.085, 0.10, 0.03, 0.34, 0.0, 0.62, 0.012, 0.74, 0.010, 0.90, 0.032, 1.0, 0.085);
	public Curve noseProfile = Curve.of(0, 0.13, 0.12, 0.035, 0.34, 0.0, 0.52, 0.015, 0.74, 0.07, 0.90, 0.15, 1.0, 0.25);
	public Curve tailProfile = Curve.of(0, 0.17, 0.18, 0.03, 0.38, 0.0, 0.58, 0.02, 0.86, 0.045, 1.0, 0.11);

	// --- greenhouse ---
	public double cowlZ;
	public double headerZ;
	public double rearHeaderZ;
	public double backZ;
	public double roofFront;
	public double roofMid;
	public double roofRear;
	public double roofHalf;
	public double glassBulge = 0.03;
	/** Rear edge of the front door, and of the rear door for four-door cars. */
	public double frontDoorFront;
	public double frontDoorRear;
	public double rearDoorRear;
	public boolean fourDoor;
	public boolean panelSides;

	// --- running gear ---
	public double frontAxle;
	public double rearAxle;
	public double frontTrack;
	public double rearTrack;
	public double wheelRadius;
	public double wheelWidth;
	public double rearWheelWidth;
	public double rimRadius;
	public double archGap = 0.075;
	/** Wheel-arch circle; defaults to one that hugs the tyre. */
	public double archCentreY = -1;
	public double archSize = -1;
	public double floorY = 0.27;
	public int rimStyle;
	public boolean offroadTyres;

	// --- masses and structure ---
	public double mass;
	public double engineMass;
	public double engineZ;
	public double structure = 1.0;

	// --- suspension ---
	public double frontFreq = 1.6;
	public double rearFreq = 1.75;
	public double damping = 0.42;
	public double travelUp = 0.13;
	public double travelDown = 0.13;
	public double frontRollBar = 22000;
	public double rearRollBar = 14000;

	// --- tyres and brakes ---
	public double grip = 1.05;
	public double rearGrip = 0;
	public double offroadGrip = 1.0;
	public double brakeTorque = 5200;
	public double brakeBias = 0.66;
	public double handbrakeTorque = 2600;
	public double maxSteer = Math.toRadians(36);

	// --- engine and gearbox ---
	public Drive drive = Drive.RWD;
	public double frontSplit = 0.4;
	public double lsd = 0.35;
	public double idleRpm = 800;
	public double redline = 6500;
	/** rpm, Nm pairs */
	public Curve torque;
	public double engineInertia = 0.18;
	public double[] gears;
	public double reverse = 3.4;
	public double finalDrive = 3.7;
	public double drag = 0.62;
	public double downforce = 0.0;

	// --- people ---
	/** Hip points as x, y, z; the first one is the driver. */
	public double[][] seats;
	public double frontSeatZ;

	// --- sound ---
	public int engineVoice;

	public double archRadius() {
		return archSize > 0 ? archSize : wheelRadius + archGap;
	}

	public double archY() {
		return archCentreY > 0 ? archCentreY : wheelRadius;
	}

	public boolean bed() {
		return layout == Layout.PICKUP;
	}

	public double wheelbase() {
		return frontAxle - rearAxle;
	}
}
