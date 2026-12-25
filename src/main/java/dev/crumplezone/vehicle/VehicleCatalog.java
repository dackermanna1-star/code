package dev.crumplezone.vehicle;

import dev.crumplezone.physics.Lattice;

import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.Map;

/** The vehicles that ship with the mod. */
public final class VehicleCatalog {
	/** A spec together with everything derived from it. */
	public record Model(VehicleSpec spec, BodyShape shape, Lattice lattice) {
	}

	private static final Map<String, Model> MODELS = new LinkedHashMap<>();

	static {
		add(sedan());
		add(coupe());
		add(hatch());
		add(pickup());
		add(van());
		add(monster());
	}

	private VehicleCatalog() {
	}

	private static void add(VehicleSpec s) {
		BodyShape shape = new BodyShape(s);
		MODELS.put(s.id, new Model(s, shape, LatticeBuilder.build(s, shape)));
	}

	public static Collection<Model> all() {
		return MODELS.values();
	}

	public static Model get(String id) {
		Model m = MODELS.get(id);
		return m != null ? m : MODELS.values().iterator().next();
	}

	public static boolean has(String id) {
		return MODELS.containsKey(id);
	}

	private static VehicleSpec sedan() {
		VehicleSpec s = new VehicleSpec();
		s.id = "meridian";
		s.name = "Meridian";
		s.layout = VehicleSpec.Layout.SEDAN;
		s.defaultColor = 0x8E1B22;
		s.zFront = 2.56;
		s.zRear = -2.50;
		s.halfWidth = 1.01;
		s.frontCap = 0.72;
		s.rearCap = 0.5;
		s.bottom = Curve.of(2.56, 0.27, 2.1, 0.235, 0, 0.235, -2.0, 0.27, -2.5, 0.35);
		s.belt = Curve.of(2.56, 0.775, 2.2, 0.83, 1.5, 0.93, 1.0, 0.985, 0, 1.01, -1.2, 1.045, -2.0, 1.055, -2.5, 1.02);
		s.top = Curve.of(2.56, 0.80, 2.2, 0.895, 1.6, 0.995, 1.0, 1.055, -1.7, 1.13, -2.1, 1.12, -2.5, 1.07);
		s.cowlZ = 1.02;
		s.headerZ = 0.24;
		s.rearHeaderZ = -0.98;
		s.backZ = -1.78;
		s.roofFront = 1.545;
		s.roofMid = 1.60;
		s.roofRear = 1.535;
		s.roofHalf = 0.655;
		s.frontDoorFront = 0.90;
		s.frontDoorRear = -0.16;
		s.rearDoorRear = -0.99;
		s.fourDoor = true;
		s.frontAxle = 1.62;
		s.rearAxle = -1.46;
		s.frontTrack = 1.72;
		s.rearTrack = 1.72;
		s.wheelRadius = 0.372;
		s.wheelWidth = 0.235;
		s.rearWheelWidth = 0.235;
		s.rimRadius = 0.255;
		s.rimStyle = 0;
		s.mass = 1520;
		s.engineMass = 190;
		s.engineZ = 1.56;
		s.drive = VehicleSpec.Drive.RWD;
		s.torque = Curve.of(500, 150, 1500, 250, 2500, 320, 4200, 350, 5500, 330, 6500, 280, 7200, 180);
		s.redline = 6600;
		s.gears = new double[] {3.55, 2.10, 1.45, 1.08, 0.84, 0.68};
		s.finalDrive = 3.45;
		s.frontSeatZ = -0.02;
		s.seats = new double[][] {{0.40, 0.45, -0.02}, {-0.40, 0.45, -0.02}, {0.40, 0.47, -0.88}, {-0.40, 0.47, -0.88}};
		s.engineVoice = 1;
		return s;
	}

	private static VehicleSpec coupe() {
		VehicleSpec s = new VehicleSpec();
		s.id = "stiletto";
		s.name = "Stiletto GT";
		s.layout = VehicleSpec.Layout.COUPE;
		s.defaultColor = 0xE8A200;
		s.zFront = 2.36;
		s.zRear = -2.18;
		s.halfWidth = 1.04;
		s.frontCap = 0.85;
		s.rearCap = 0.42;
		s.frontRound = 2.5;
		s.rearRound = 4.5;
		s.frontTaper = 0.06;
		s.rearTaper = 0.02;
		s.bottom = Curve.of(2.36, 0.20, 1.9, 0.175, 0, 0.18, -1.7, 0.22, -2.18, 0.32);
		s.belt = Curve.of(2.36, 0.56, 2.0, 0.66, 1.45, 0.80, 0.9, 0.83, 0.2, 0.86, -0.6, 0.90, -1.2, 0.965, -1.8, 0.965, -2.18, 0.95);
		s.top = Curve.of(2.36, 0.575, 2.0, 0.685, 1.4, 0.80, 0.8, 0.90, -1.6, 1.02, -1.9, 1.02, -2.18, 1.03);
		s.sideProfile = Curve.of(0, 0.09, 0.10, 0.035, 0.30, 0.012, 0.58, 0.022, 0.72, 0.0, 0.88, 0.02, 1.0, 0.09);
		s.noseProfile = Curve.of(0, 0.10, 0.10, 0.02, 0.30, 0.0, 0.52, 0.03, 0.74, 0.11, 0.90, 0.21, 1.0, 0.33);
		s.tailProfile = Curve.of(0, 0.22, 0.22, 0.08, 0.45, 0.02, 0.70, 0.05, 0.92, 0.0, 1.0, 0.03);
		s.cowlZ = 0.86;
		s.headerZ = -0.02;
		s.rearHeaderZ = -0.62;
		s.backZ = -1.62;
		s.roofFront = 1.315;
		s.roofMid = 1.35;
		s.roofRear = 1.325;
		s.roofHalf = 0.585;
		s.frontDoorFront = 0.72;
		s.frontDoorRear = -0.52;
		s.frontAxle = 1.45;
		s.rearAxle = -1.25;
		s.frontTrack = 1.76;
		s.rearTrack = 1.74;
		s.wheelRadius = 0.37;
		s.wheelWidth = 0.265;
		s.rearWheelWidth = 0.325;
		s.rimRadius = 0.275;
		s.archGap = 0.05;
		s.rimStyle = 1;
		s.floorY = 0.21;
		s.mass = 1430;
		s.engineMass = 200;
		s.engineZ = 1.12;
		s.structure = 1.1;
		s.frontFreq = 2.1;
		s.rearFreq = 2.25;
		s.travelUp = 0.09;
		s.travelDown = 0.09;
		s.damping = 0.5;
		s.frontRollBar = 42000;
		s.rearRollBar = 26000;
		s.grip = 1.28;
		s.rearGrip = 1.34;
		s.offroadGrip = 0.8;
		s.brakeTorque = 7400;
		s.brakeBias = 0.62;
		s.lsd = 0.6;
		s.drive = VehicleSpec.Drive.RWD;
		s.torque = Curve.of(500, 230, 1500, 400, 3000, 520, 4800, 590, 6500, 560, 7600, 470, 8200, 300);
		s.redline = 7700;
		s.idleRpm = 900;
		s.engineInertia = 0.14;
		s.gears = new double[] {2.95, 2.05, 1.58, 1.26, 1.03, 0.85, 0.70};
		s.finalDrive = 3.55;
		s.drag = 0.60;
		s.downforce = 0.9;
		s.maxSteer = Math.toRadians(38);
		s.frontSeatZ = -0.22;
		s.seats = new double[][] {{0.39, 0.25, -0.22}, {-0.39, 0.25, -0.22}};
		s.engineVoice = 2;
		return s;
	}

	private static VehicleSpec hatch() {
		VehicleSpec s = new VehicleSpec();
		s.id = "pip";
		s.name = "Pip";
		s.layout = VehicleSpec.Layout.HATCH;
		s.defaultColor = 0x2F8FC4;
		s.zFront = 2.02;
		s.zRear = -1.86;
		s.halfWidth = 0.93;
		s.frontCap = 0.66;
		s.rearCap = 0.42;
		s.frontRound = 2.7;
		s.rearRound = 3.4;
		s.bottom = Curve.of(2.02, 0.29, 1.7, 0.24, 0, 0.24, -1.5, 0.27, -1.86, 0.35);
		s.belt = Curve.of(2.02, 0.80, 1.7, 0.87, 1.25, 0.96, 0.8, 1.01, 0, 1.04, -1.0, 1.07, -1.86, 1.08);
		s.top = Curve.of(2.02, 0.83, 1.7, 0.95, 1.3, 1.04, 0.8, 1.10, -1.86, 1.12);
		s.cowlZ = 0.95;
		s.headerZ = 0.28;
		s.rearHeaderZ = -1.36;
		s.backZ = -1.70;
		s.roofFront = 1.60;
		s.roofMid = 1.66;
		s.roofRear = 1.60;
		s.roofHalf = 0.64;
		s.frontDoorFront = 0.74;
		s.frontDoorRear = -0.46;
		s.frontAxle = 1.26;
		s.rearAxle = -1.24;
		s.frontTrack = 1.58;
		s.rearTrack = 1.58;
		s.wheelRadius = 0.335;
		s.wheelWidth = 0.20;
		s.rearWheelWidth = 0.20;
		s.rimRadius = 0.215;
		s.rimStyle = 2;
		s.floorY = 0.26;
		s.mass = 1050;
		s.engineMass = 135;
		s.structure = 0.72;
		s.engineZ = 1.22;
		s.drive = VehicleSpec.Drive.FWD;
		s.lsd = 0.1;
		s.torque = Curve.of(500, 80, 1500, 125, 3000, 160, 4500, 168, 6000, 150, 7000, 110);
		s.redline = 6700;
		s.engineInertia = 0.11;
		s.gears = new double[] {3.6, 2.05, 1.38, 1.03, 0.82};
		s.finalDrive = 3.9;
		s.brakeTorque = 3600;
		s.brakeBias = 0.7;
		s.handbrakeTorque = 2000;
		s.frontRollBar = 14000;
		s.rearRollBar = 13000;
		s.grip = 1.0;
		s.frontSeatZ = 0.02;
		s.seats = new double[][] {{0.36, 0.46, 0.02}, {-0.36, 0.46, 0.02}, {0.36, 0.50, -0.84}, {-0.36, 0.50, -0.84}};
		s.engineVoice = 0;
		return s;
	}

	private static VehicleSpec pickup() {
		VehicleSpec s = new VehicleSpec();
		s.id = "packmule";
		s.name = "Packmule 4x4";
		s.layout = VehicleSpec.Layout.PICKUP;
		s.defaultColor = 0x35573A;
		s.zFront = 2.80;
		s.zRear = -2.86;
		s.halfWidth = 1.09;
		s.frontCap = 0.42;
		s.rearCap = 0.22;
		s.frontRound = 4.2;
		s.rearRound = 6;
		s.frontTaper = 0.02;
		s.rearTaper = 0.02;
		s.bottom = Curve.of(2.8, 0.52, 2.3, 0.45, 0, 0.46, -2.3, 0.50, -2.86, 0.56);
		s.belt = Curve.of(2.8, 1.18, 2.4, 1.22, 1.2, 1.29, 0, 1.31, -0.6, 1.31, -0.8, 1.30, -2.86, 1.31);
		s.top = Curve.of(2.8, 1.21, 2.4, 1.29, 1.2, 1.38, -0.5, 1.33, -2.86, 1.33);
		s.sideProfile = Curve.of(0, 0.08, 0.10, 0.025, 0.30, 0.0, 0.66, 0.008, 0.76, 0.0, 0.93, 0.025, 1.0, 0.07);
		s.noseProfile = Curve.of(0, 0.11, 0.12, 0.01, 0.30, 0.0, 0.40, 0.05, 0.80, 0.075, 0.93, 0.105, 1.0, 0.17);
		s.tailProfile = Curve.of(0, 0.13, 0.16, 0.0, 0.34, 0.0, 0.40, 0.06, 0.95, 0.06, 1.0, 0.08);
		s.cowlZ = 1.20;
		s.headerZ = 0.62;
		s.rearHeaderZ = -0.44;
		s.backZ = -0.62;
		s.roofFront = 1.95;
		s.roofMid = 1.99;
		s.roofRear = 1.94;
		s.roofHalf = 0.77;
		s.frontDoorFront = 1.06;
		s.frontDoorRear = -0.34;
		s.frontAxle = 1.88;
		s.rearAxle = -1.72;
		s.frontTrack = 1.82;
		s.rearTrack = 1.82;
		s.wheelRadius = 0.455;
		s.wheelWidth = 0.29;
		s.rearWheelWidth = 0.29;
		s.rimRadius = 0.265;
		s.archGap = 0.11;
		s.rimStyle = 3;
		s.offroadTyres = true;
		s.floorY = 0.50;
		s.mass = 2250;
		s.engineMass = 270;
		s.engineZ = 1.80;
		s.structure = 1.35;
		s.frontFreq = 1.5;
		s.rearFreq = 1.65;
		s.travelUp = 0.17;
		s.travelDown = 0.19;
		s.frontRollBar = 24000;
		s.rearRollBar = 11000;
		s.grip = 0.95;
		s.offroadGrip = 1.6;
		s.brakeTorque = 7800;
		s.handbrakeTorque = 4200;
		s.drive = VehicleSpec.Drive.AWD;
		s.frontSplit = 0.4;
		s.lsd = 0.5;
		s.torque = Curve.of(500, 300, 1500, 480, 2800, 560, 4000, 560, 5200, 470, 6000, 330);
		s.redline = 5600;
		s.idleRpm = 700;
		s.engineInertia = 0.28;
		s.gears = new double[] {3.95, 2.35, 1.52, 1.15, 0.86, 0.69};
		s.finalDrive = 3.9;
		s.drag = 1.05;
		s.maxSteer = Math.toRadians(35);
		s.frontSeatZ = 0.22;
		s.seats = new double[][] {{0.45, 0.80, 0.22}, {-0.45, 0.80, 0.22}, {0.45, 0.86, -1.15}, {-0.45, 0.86, -1.15}};
		s.engineVoice = 3;
		return s;
	}

	private static VehicleSpec van() {
		VehicleSpec s = new VehicleSpec();
		s.id = "breadbox";
		s.name = "Breadbox";
		s.layout = VehicleSpec.Layout.VAN;
		s.defaultColor = 0xE4E2DA;
		s.zFront = 2.72;
		s.zRear = -2.72;
		s.halfWidth = 1.08;
		s.frontCap = 0.55;
		s.rearCap = 0.2;
		s.frontRound = 3.2;
		s.rearRound = 6;
		s.rearTaper = 0.01;
		s.bottom = Curve.of(2.72, 0.33, 2.3, 0.29, 0, 0.30, -2.3, 0.34, -2.72, 0.40);
		s.belt = Curve.of(2.72, 1.02, 2.3, 1.12, 1.9, 1.22, 1.4, 1.28, 0, 1.30, -2.72, 1.30);
		s.top = Curve.of(2.72, 1.05, 2.3, 1.22, 1.9, 1.33, -2.72, 1.32);
		s.tailProfile = Curve.of(0, 0.12, 0.15, 0.0, 0.33, 0.0, 0.40, 0.05, 1.0, 0.06);
		s.cowlZ = 2.05;
		s.headerZ = 1.22;
		s.rearHeaderZ = -2.50;
		s.backZ = -2.60;
		s.roofFront = 2.26;
		s.roofMid = 2.36;
		s.roofRear = 2.28;
		s.roofHalf = 0.88;
		s.frontDoorFront = 1.42;
		s.frontDoorRear = 0.36;
		s.panelSides = true;
		s.frontAxle = 1.86;
		s.rearAxle = -1.62;
		s.frontTrack = 1.80;
		s.rearTrack = 1.80;
		s.wheelRadius = 0.385;
		s.wheelWidth = 0.235;
		s.rearWheelWidth = 0.235;
		s.rimRadius = 0.235;
		s.rimStyle = 4;
		s.floorY = 0.33;
		s.mass = 2150;
		s.engineMass = 220;
		s.engineZ = 2.02;
		s.structure = 1.15;
		s.frontFreq = 1.45;
		s.rearFreq = 1.7;
		s.frontRollBar = 34000;
		s.rearRollBar = 22000;
		s.grip = 0.95;
		s.brakeTorque = 6800;
		s.handbrakeTorque = 3600;
		s.drive = VehicleSpec.Drive.RWD;
		s.lsd = 0.2;
		s.torque = Curve.of(500, 210, 1400, 380, 2400, 400, 3400, 350, 4300, 270, 4800, 150);
		s.redline = 4500;
		s.idleRpm = 720;
		s.engineInertia = 0.26;
		s.gears = new double[] {4.2, 2.4, 1.5, 1.1, 0.82, 0.66};
		s.finalDrive = 3.7;
		s.drag = 1.35;
		s.frontSeatZ = 0.78;
		s.seats = new double[][] {{0.46, 0.80, 0.78}, {-0.46, 0.80, 0.78}, {0.50, 0.66, -0.35}, {-0.50, 0.66, -0.35}, {0.50, 0.66, -1.55}, {-0.50, 0.66, -1.55}};
		s.engineVoice = 4;
		return s;
	}

	private static VehicleSpec monster() {
		VehicleSpec s = pickup();
		s.id = "goliath";
		s.name = "Goliath";
		s.defaultColor = 0x4B2A86;
		double lift = 0.82;
		s.bottom = Curve.of(2.8, 0.52 + lift, 2.3, 0.45 + lift, 0, 0.46 + lift, -2.3, 0.50 + lift, -2.86, 0.56 + lift);
		s.belt = Curve.of(2.8, 1.18 + lift, 2.4, 1.22 + lift, 1.2, 1.29 + lift, 0, 1.31 + lift, -0.6, 1.31 + lift, -0.8, 1.30 + lift, -2.86, 1.31 + lift);
		s.top = Curve.of(2.8, 1.21 + lift, 2.4, 1.29 + lift, 1.2, 1.38 + lift, -0.5, 1.33 + lift, -2.86, 1.33 + lift);
		s.roofFront += lift;
		s.roofMid += lift;
		s.roofRear += lift;
		s.floorY = 0.50 + lift;
		s.wheelRadius = 0.86;
		s.wheelWidth = 0.62;
		s.rearWheelWidth = 0.62;
		s.rimRadius = 0.40;
		s.archCentreY = 1.30;
		s.archSize = 0.60;
		s.frontTrack = 2.72;
		s.rearTrack = 2.72;
		s.mass = 4700;
		s.engineMass = 420;
		s.structure = 2.9;
		s.frontFreq = 1.35;
		s.rearFreq = 1.35;
		s.damping = 0.5;
		s.travelUp = 0.36;
		s.travelDown = 0.36;
		s.frontRollBar = 50000;
		s.rearRollBar = 50000;
		s.grip = 0.86;
		s.offroadGrip = 1.7;
		s.brakeTorque = 20000;
		s.handbrakeTorque = 12000;
		s.frontSplit = 0.5;
		s.lsd = 0.9;
		s.torque = Curve.of(500, 900, 2000, 1500, 3500, 1750, 5000, 1700, 6500, 1300);
		s.redline = 6300;
		s.idleRpm = 900;
		s.engineInertia = 0.4;
		s.gears = new double[] {3.2, 1.9, 1.25};
		s.reverse = 3.4;
		s.finalDrive = 6.2;
		s.drag = 1.6;
		s.maxSteer = Math.toRadians(32);
		for (double[] p : s.seats) {
			p[1] += lift;
		}
		s.engineVoice = 5;
		return s;
	}
}
