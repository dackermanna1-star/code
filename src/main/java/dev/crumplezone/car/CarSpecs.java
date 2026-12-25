package dev.crumplezone.car;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** The garage. */
public final class CarSpecs {
	private static final Map<String, CarSpec> ALL = new LinkedHashMap<>();

	public static final CarSpec MERIDIAN = register(meridian());
	public static final CarSpec VANDAL = register(vandal());
	public static final CarSpec PACKHORSE = register(packhorse());
	public static final CarSpec PIP = register(pip());
	public static final CarSpec STILETTO = register(stiletto());

	private CarSpecs() {
	}

	private static CarSpec register(CarSpec spec) {
		ALL.put(spec.id, spec);
		return spec;
	}

	public static List<CarSpec> all() {
		return List.copyOf(ALL.values());
	}

	public static CarSpec byId(String id) {
		return ALL.getOrDefault(id, MERIDIAN);
	}

	/** Mid-size family sedan, front-wheel drive. */
	private static CarSpec meridian() {
		CarSpec s = new CarSpec("meridian");
		s.belt = Curve.of(-2.40, 0.98, -1.70, 1.00, -0.60, 0.965, 0.50, 0.925, 1.00, 0.895, 1.60, 0.80, 2.05, 0.70, 2.26, 0.655);
		s.roof = Curve.of(-1.05, 1.375, -0.50, 1.43, -0.10, 1.44, 0.20, 1.405);
		s.aBase = 1.02;
		s.aTop = 0.18;
		s.cTop = -1.02;
		s.cBase = -1.72;
		s.noseInset = Curve.of(0, 0.10, 0.10, 0.035, 0.28, 0.0, 0.45, 0.008, 0.60, 0.035, 0.80, 0.085, 0.93, 0.15, 1.0, 0.24);
		s.tailInset = Curve.of(0, 0.12, 0.14, 0.03, 0.34, 0.0, 0.48, 0.012, 0.56, 0.045, 0.80, 0.05, 0.94, 0.03, 1.0, 0.055);
		s.torque = Curve.of(500, 90, 1500, 210, 2500, 255, 4500, 250, 6000, 215, 6800, 150);
		s.paint = 0x2c4a72;
		s.rimStyle = 0;
		return s;
	}

	/** Long-hood V8 coupe, rear-wheel drive and a short temper. */
	private static CarSpec vandal() {
		CarSpec s = new CarSpec("vandal");
		s.width = 1.92;
		s.wheelbase = 2.74;
		s.frontOverhang = 0.93;
		s.rearOverhang = 1.08;
		s.sill = 0.19;
		s.chinFront = 0.16;
		s.chinRear = 0.27;
		s.belt = Curve.of(-2.46, 0.97, -1.90, 0.985, -1.35, 0.98, -0.40, 0.925, 0.60, 0.91, 1.30, 0.865, 1.90, 0.785, 2.31, 0.70);
		s.roof = Curve.of(-0.95, 1.27, -0.45, 1.335, -0.10, 1.335, 0.05, 1.305);
		s.roofHalf = 0.56;
		s.aBase = 0.80;
		s.aTop = 0.02;
		s.cTop = -0.92;
		s.cBase = -1.80;
		s.hoodCrown = 0.075;
		s.noseRoundness = 3.6;
		s.tailRoundness = 4.2;
		s.noseInset = Curve.of(0, 0.05, 0.08, 0.0, 0.25, 0.02, 0.42, 0.03, 0.60, 0.03, 0.82, 0.035, 0.94, 0.055, 1.0, 0.12);
		s.tailInset = Curve.of(0, 0.12, 0.15, 0.03, 0.38, 0.0, 0.50, 0.03, 0.62, 0.06, 0.85, 0.05, 0.96, 0.0, 1.0, 0.02);
		s.shoulderRadius = 0.10;
		s.crease = 0.022;
		s.creaseHeight = 0.62;
		s.flare = 0.04;
		s.fourDoors = false;
		s.wheelRadiusF = 0.345;
		s.wheelRadiusR = 0.355;
		s.wheelWidthF = 0.245;
		s.wheelWidthR = 0.285;
		s.rimStyle = 1;
		s.mass = 1690;
		s.engineMass = 215;
		s.springF = 36000;
		s.springR = 34000;
		s.dampF = 3600;
		s.dampR = 3400;
		s.arbF = 22000;
		s.arbR = 9000;
		s.travel = 0.085;
		s.gripRear = 1.03;
		s.torque = Curve.of(500, 260, 1500, 430, 3000, 530, 4600, 560, 6000, 500, 7000, 390, 7400, 260);
		s.redline = 7100;
		s.idle = 760;
		s.engineInertia = 0.24;
		s.engineBrake = 70;
		s.gears = new double[] {3.36, 2.10, 1.49, 1.20, 1.00, 0.72};
		s.finalDrive = 3.55;
		s.frontSplit = 0;
		s.diffLock = 0.55;
		s.brakeTorque = 3500;
		s.brakeBias = 0.60;
		s.handbrakeTorque = 3600;
		s.dragArea = 0.72;
		s.cylinders = 8;
		s.paint = 0xc45a10;
		return s;
	}

	/** Four-wheel-drive pickup. Heavy, tall and hard to hurt. */
	private static CarSpec packhorse() {
		CarSpec s = new CarSpec("packhorse");
		s.width = 2.00;
		s.wheelbase = 3.30;
		s.frontOverhang = 0.92;
		s.rearOverhang = 1.15;
		s.sill = 0.42;
		s.chinFront = 0.38;
		s.chinRear = 0.50;
		s.belt = Curve.of(-2.81, 1.22, -0.80, 1.22, 0.60, 1.20, 1.20, 1.19, 1.90, 1.13, 2.40, 1.07, 2.58, 1.04);
		s.roof = Curve.of(-0.72, 1.83, -0.30, 1.865, 0.20, 1.865, 0.48, 1.825);
		s.roofHalf = 0.70;
		s.aBase = 1.12;
		s.aTop = 0.46;
		s.cTop = -0.68;
		s.cBase = -0.80;
		s.cowlBow = 0.12;
		s.rearBow = 0.02;
		s.hoodCrown = 0.07;
		s.noseRoundness = 5.0;
		s.tailRoundness = 9.0;
		s.noseInset = Curve.of(0, 0.05, 0.08, 0.0, 0.30, 0.0, 0.36, 0.045, 0.60, 0.05, 0.86, 0.06, 0.95, 0.09, 1.0, 0.15);
		s.tailInset = Curve.of(0, 0.03, 0.10, 0.0, 0.30, 0.0, 0.34, 0.07, 0.65, 0.07, 1.0, 0.075);
		s.shoulderRadius = 0.07;
		s.sillTuck = 0.03;
		s.crease = 0.016;
		s.creaseHeight = 0.74;
		s.flare = 0.05;
		s.rear = CarSpec.Rear.BED;
		s.fourDoors = true;
		s.wheelRadiusF = 0.40;
		s.wheelRadiusR = 0.40;
		s.wheelWidthF = 0.275;
		s.wheelWidthR = 0.275;
		s.archGap = 0.085;
		s.rimStyle = 2;
		s.mass = 2280;
		s.engineMass = 260;
		s.springF = 46000;
		s.springR = 46000;
		s.dampF = 4700;
		s.dampR = 4600;
		s.arbF = 17000;
		s.arbR = 5000;
		s.travel = 0.16;
		s.maxSteer = 0.58;
		s.grip = 0.94;
		s.gripRear = 0.94;
		s.toughness = 1.35;
		s.torque = Curve.of(500, 330, 1500, 520, 2600, 590, 3800, 540, 4800, 420, 5400, 300);
		s.redline = 5200;
		s.idle = 680;
		s.engineInertia = 0.32;
		s.engineBrake = 85;
		s.gears = new double[] {4.17, 2.34, 1.52, 1.14, 0.87, 0.69};
		s.reverse = 3.6;
		s.finalDrive = 3.73;
		s.frontSplit = 0.45;
		s.diffLock = 0.65;
		s.brakeTorque = 4600;
		s.handbrakeTorque = 3600;
		s.dragArea = 1.15;
		s.cylinders = 8;
		s.paint = 0x3d4a35;
		return s;
	}

	/** Tiny turbo hatchback. */
	private static CarSpec pip() {
		CarSpec s = new CarSpec("pip");
		s.width = 1.73;
		s.wheelbase = 2.50;
		s.frontOverhang = 0.80;
		s.rearOverhang = 0.66;
		s.belt = Curve.of(-1.91, 0.99, -1.20, 0.985, 0.40, 0.92, 0.95, 0.895, 1.45, 0.82, 1.85, 0.73, 2.06, 0.675);
		s.roof = Curve.of(-1.50, 1.42, -0.70, 1.475, 0.00, 1.48, 0.30, 1.44);
		s.roofHalf = 0.575;
		s.aBase = 1.06;
		s.aTop = 0.28;
		s.cTop = -1.46;
		s.cBase = -1.76;
		s.rearBow = 0.06;
		s.noseRoundness = 2.4;
		s.tailRoundness = 3.2;
		s.noseInset = Curve.of(0, 0.08, 0.10, 0.02, 0.28, 0.0, 0.50, 0.015, 0.70, 0.06, 0.88, 0.13, 1.0, 0.23);
		s.tailInset = Curve.of(0, 0.10, 0.12, 0.02, 0.34, 0.0, 0.50, 0.02, 0.62, 0.05, 1.0, 0.09);
		s.rear = CarSpec.Rear.HATCH;
		s.wheelRadiusF = 0.31;
		s.wheelRadiusR = 0.31;
		s.wheelWidthF = 0.205;
		s.wheelWidthR = 0.205;
		s.rimStyle = 3;
		s.mass = 1130;
		s.engineMass = 125;
		s.springF = 26000;
		s.springR = 22000;
		s.dampF = 2500;
		s.dampR = 2100;
		s.arbF = 9000;
		s.arbR = 13000;
		s.travel = 0.095;
		s.torque = Curve.of(500, 70, 1500, 140, 2500, 175, 4500, 175, 6000, 150, 6900, 100);
		s.turboBoost = 0.45;
		s.redline = 6700;
		s.engineInertia = 0.13;
		s.engineBrake = 32;
		s.gears = new double[] {3.55, 2.05, 1.40, 1.05, 0.84};
		s.finalDrive = 4.05;
		s.diffLock = 0.3;
		s.brakeTorque = 2200;
		s.brakeBias = 0.68;
		s.handbrakeTorque = 2400;
		s.dragArea = 0.64;
		s.paint = 0xd8b21a;
		return s;
	}

	/** Mid-engined, all-wheel-drive and extremely expensive to repair. */
	private static CarSpec stiletto() {
		CarSpec s = new CarSpec("stiletto");
		s.width = 2.00;
		s.wheelbase = 2.66;
		s.frontOverhang = 0.98;
		s.rearOverhang = 0.86;
		s.sill = 0.13;
		s.chinFront = 0.11;
		s.chinRear = 0.22;
		s.belt = Curve.of(-2.19, 0.86, -1.55, 0.88, -0.90, 0.83, 0.20, 0.735, 0.95, 0.72, 1.45, 0.715, 1.95, 0.575, 2.31, 0.44);
		s.roof = Curve.of(-0.75, 1.09, -0.25, 1.15, 0.05, 1.155, 0.25, 1.125);
		s.roofHalf = 0.53;
		s.roofCrown = 0.05;
		s.aBase = 1.22;
		s.aTop = 0.24;
		s.cTop = -0.72;
		s.cBase = -1.80;
		s.hoodCrown = 0.035;
		s.deckCrown = 0.03;
		s.cowlBow = 0.22;
		s.noseRoundness = 2.5;
		s.tailRoundness = 3.8;
		s.noseInset = Curve.of(0, 0.02, 0.10, 0.0, 0.30, 0.02, 0.60, 0.07, 0.85, 0.15, 1.0, 0.26);
		s.tailInset = Curve.of(0, 0.26, 0.20, 0.13, 0.42, 0.03, 0.60, 0.02, 0.85, 0.02, 0.96, 0.0, 1.0, 0.02);
		s.shoulderRadius = 0.12;
		s.sillTuck = 0.07;
		s.crease = 0.028;
		s.creaseHeight = 0.52;
		s.flare = 0.035;
		s.fourDoors = false;
		s.wheelRadiusF = 0.335;
		s.wheelRadiusR = 0.35;
		s.wheelWidthF = 0.25;
		s.wheelWidthR = 0.33;
		s.archGap = 0.045;
		s.rimStyle = 4;
		s.mass = 1480;
		s.engineMass = 230;
		s.midEngine = true;
		s.springF = 48000;
		s.springR = 58000;
		s.dampF = 4300;
		s.dampR = 5000;
		s.arbF = 26000;
		s.arbR = 22000;
		s.travel = 0.065;
		s.maxSteer = 0.56;
		s.grip = 1.22;
		s.gripRear = 1.28;
		s.toughness = 1.15;
		s.torque = Curve.of(500, 260, 1500, 400, 3500, 510, 6500, 590, 8000, 520, 8700, 420);
		s.redline = 8500;
		s.idle = 950;
		s.engineInertia = 0.15;
		s.engineBrake = 75;
		s.gears = new double[] {3.13, 2.18, 1.63, 1.29, 1.03, 0.84, 0.68};
		s.finalDrive = 3.95;
		s.shiftTime = 0.09;
		s.frontSplit = 0.30;
		s.diffLock = 0.5;
		s.brakeTorque = 4300;
		s.brakeBias = 0.57;
		s.handbrakeTorque = 3800;
		s.dragArea = 0.72;
		s.downforceArea = 0.9;
		s.cylinders = 10;
		s.paint = 0x7ec21e;
		return s;
	}
}
