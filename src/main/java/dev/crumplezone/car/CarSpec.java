package dev.crumplezone.car;

/** Everything that distinguishes one car model from another: proportions, running gear and character. */
public final class CarSpec {
	public enum Rear { TRUNK, HATCH, BED }

	public final String id;

	// Proportions, in metres. The origin is on the ground, midway between the axles; +z is forward and +x is left.
	public double width = 1.82, wheelbase = 2.75, frontOverhang = 0.88, rearOverhang = 1.02;
	public double sill = 0.21, chinFront = 0.19, chinRear = 0.28;
	/** Height of the shoulder line along the car. */
	public Curve belt;
	/** Roof height along the car. */
	public Curve roof;
	public double roofHalf = 0.58, roofCrown = 0.045;
	/** Pillar feet and tops along z. */
	public double aBase, aTop, cTop, cBase;
	public double hoodCrown = 0.05, deckCrown = 0.03, cowlBow = 0.16, roofBow = 0.09, rearBow = 0.10;
	public double noseRoundness = 2.7, tailRoundness = 3.4;
	/** How far the nose and tail recede at each height, from chin (0) to the leading edge (1). */
	public Curve noseInset, tailInset;
	public double shoulderRadius = 0.085, sillTuck = 0.05, crease = 0.012, creaseHeight = 0.70;
	public double flare = 0.018;
	public Rear rear = Rear.TRUNK;
	public boolean fourDoors = true;

	// Wheels.
	public double wheelRadiusF = 0.325, wheelRadiusR = 0.325, wheelWidthF = 0.215, wheelWidthR = 0.215;
	public double archGap = 0.055, wheelInset = 0.03;
	public int rimStyle;

	// Masses, in kilograms.
	public double mass = 1420, engineMass = 165;
	public boolean midEngine;

	// Suspension.
	public double springF = 30000, springR = 28000, dampF = 3000, dampR = 2900, arbF = 14000, arbR = 9000;
	public double travel = 0.10, maxSteer = 0.61, grip = 1.0, gripRear = 1.0;
	/** Multiplies the strength of the whole structure. */
	public double toughness = 1;

	// Powertrain. Torque in newton-metres against engine speed in rpm.
	public Curve torque;
	public double idle = 820, redline = 6500, engineInertia = 0.17, engineBrake = 45;
	public double turboBoost = 0, turboLag = 0.7;
	public double[] gears = {3.6, 2.1, 1.43, 1.08, 0.86, 0.70};
	public double reverse = 3.4, finalDrive = 3.9, shiftTime = 0.22;
	/** Share of torque sent to the front axle: 0 is rear-wheel drive, 1 is front-wheel drive. */
	public double frontSplit = 1;
	public double diffLock = 0.15;
	public double brakeTorque = 2700, brakeBias = 0.64, handbrakeTorque = 2600;
	public double dragArea = 0.66, downforceArea = 0;
	/** Cylinder count, which selects the engine note. */
	public int cylinders = 4;

	/** Factory paint, as packed RGB. */
	public int paint = 0x8a1a1a;

	public CarSpec(String id) {
		this.id = id;
	}

	public double frontAxle() {
		return this.wheelbase / 2;
	}

	public double rearAxle() {
		return -this.wheelbase / 2;
	}

	public double front() {
		return this.frontAxle() + this.frontOverhang;
	}

	public double back() {
		return this.rearAxle() - this.rearOverhang;
	}

	public double archF() {
		return this.wheelRadiusF + this.archGap;
	}

	public double archR() {
		return this.wheelRadiusR + this.archGap;
	}

	public double wheelX(boolean front) {
		return this.width / 2 - this.wheelInset - (front ? this.wheelWidthF : this.wheelWidthR) / 2;
	}

	public int seats() {
		return this.fourDoors ? 4 : 2;
	}
}
