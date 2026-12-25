package dev.crumplezone.mesh;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import dev.crumplezone.car.CarModel;
import dev.crumplezone.car.CarShape;
import dev.crumplezone.car.CarSpec;
import dev.crumplezone.car.CarSpecs;
import dev.crumplezone.car.Part;

/** Builds the visual meshes of a car: its deforming body, its wheels and its steering wheel. */
public final class CarMeshes {
	private static final Map<String, CarMeshes> CACHE = new ConcurrentHashMap<>();
	private static final double GAP = 0.0045;
	/** Lamp tags carried by quads. */
	public static final int LAMP_LEFT = 1, LAMP_RIGHT = 2, WINDSCREEN = 3, REAR_GLASS = 4, SIDE_GLASS = 5, DASH = 6;

	public final CarModel model;
	public final CarSkin body;
	/** Wheels in their own space: axle along +x, origin at the hub. */
	public final Mesh wheelFront, wheelRear, hubFront, hubRear, steeringWheel;
	/** Centre of the steering wheel, and how far it leans back from vertical. */
	public final double[] steeringCentre;
	public final double steeringTilt;
	/** Lamp positions in the rest pose, left side only, for glows and beams. */
	public final double[] headlamp, taillamp, indicatorFront, indicatorRear, exhaust;

	private final CarSpec spec;
	private final CarShape shape;
	private final MeshBuilder b = new MeshBuilder();
	private final int style;
	/** Height at which the bumper covers end and the bodywork above them begins. */
	private final double frontCut, rearCut;

	public static CarMeshes of(CarSpec spec) {
		return CACHE.computeIfAbsent(spec.id, id -> new CarMeshes(CarModel.of(spec)));
	}

	private CarMeshes(CarModel model) {
		this.model = model;
		this.spec = model.spec;
		this.shape = model.shape;
		this.style = CarSpecs.all().indexOf(this.spec);
		this.frontCut = this.spec.rear == CarSpec.Rear.BED ? 0.33 : 0.58;
		this.rearCut = this.spec.rear == CarSpec.Rear.BED ? 0.32 : 0.52;
		this.headlamp = this.lampCentre(true);
		this.taillamp = this.lampCentre(false);
		this.indicatorFront = this.shape.end(true, 0.11, this.headH0() + 0.03);
		this.indicatorRear = this.shape.end(false, 0.09, this.tailH0() + 0.05);
		this.exhaust = new double[] {this.spec.width * 0.27, this.spec.chinRear + 0.03, this.spec.back() + 0.07};
		this.flanks();
		this.nose();
		this.tail();
		this.decks();
		this.greenhouse();
		this.doorBackings();
		this.wheelWells();
		this.underside();
		double belt = this.spec.belt.at(this.spec.aTop + 0.25);
		double seatZ = this.model.seats[0][2];
		this.steeringCentre = new double[] {this.model.seats[0][0], belt - 0.10, seatZ + 0.50};
		this.steeringTilt = 0.42;
		this.interior();
		this.engineBay();
		this.extras();
		this.body = new CarSkin(model, this.b.build());
		this.wheelFront = this.wheel(true);
		this.wheelRear = this.wheel(false);
		this.hubFront = this.hub(true);
		this.hubRear = this.hub(false);
		this.steeringWheel = this.steering();
	}

	private boolean bed() {
		return this.spec.rear == CarSpec.Rear.BED;
	}

	private double headH0() {
		return new double[] {0.70, 0.64, 0.60, 0.68, 0.66}[this.style];
	}

	private double headH1() {
		return new double[] {0.93, 0.86, 0.92, 0.95, 0.90}[this.style];
	}

	private double headInner() {
		return new double[] {0.31, 0.30, 0.27, 0.27, 0.30}[this.style];
	}

	private double headOuter() {
		return new double[] {0.075, 0.13, 0.13, 0.06, 0.10}[this.style];
	}

	private double tailH0() {
		return new double[] {0.60, 0.68, 0.45, 0.58, 0.70}[this.style];
	}

	private double tailH1() {
		return new double[] {0.90, 0.88, 0.95, 0.97, 0.86}[this.style];
	}

	private double tailInner() {
		return new double[] {0.295, 0.42, 0.185, 0.27, 0.40}[this.style];
	}

	private double[] lampCentre(boolean front) {
		double w = front ? (this.headInner() * 0.55 + this.headOuter() * 0.45) : this.tailInner() * 0.62;
		double h = front ? (this.headH0() + this.headH1()) / 2 : (this.tailH0() + this.tailH1()) / 2;
		return this.shape.end(front, w, h);
	}

	/** Columns along a stretch of the flank, clustered so that wheel arches come out round. */
	private double[] columns(double z0, double z1, double step) {
		java.util.TreeSet<Double> set = new java.util.TreeSet<>();
		int n = Math.max(1, (int) Math.ceil(Math.abs(z1 - z0) / step));

		for (int i = 0; i <= n; i++) {
			set.add(z0 + (z1 - z0) * i / n);
		}

		double lo = Math.min(z0, z1);
		double hi = Math.max(z0, z1);

		for (int a = 0; a < 2; a++) {
			double axle = a == 0 ? this.spec.frontAxle() : this.spec.rearAxle();
			double r = a == 0 ? this.spec.archF() : this.spec.archR();

			if (axle + r < lo || axle - r > hi) {
				continue;
			}

			set.removeIf(z -> z > axle - r - 0.02 && z < axle + r + 0.02 && z != z0 && z != z1);

			for (int i = 0; i <= 20; i++) {
				double z = axle - r * Math.cos(Math.PI * i / 20);

				if (i == 0) {
					z -= 1e-4;
				} else if (i == 20) {
					z += 1e-4;
				}

				if (z > lo && z < hi) {
					set.add(z);
				}
			}

			// A hair inside the arch, so its vertical ends are square.
			set.add(Math.max(lo, Math.min(hi, axle - r + 1e-4)));
			set.add(Math.max(lo, Math.min(hi, axle + r - 1e-4)));
		}

		return set.stream().mapToDouble(Double::doubleValue).toArray();
	}

	private static final double[] ROWS = {0, 0.07, 0.17, 0.30, 0.43, 0.55, 0.65, 0.74, 0.81, 0.86, 0.90, 0.935, 0.965, 0.988, 1};

	/** Painted flank between two stations; h0 is the height fraction where it starts unless an arch cuts it higher. */
	private void flankPanel(double z0, double z1, double h0, Part left, Part right) {
		this.b.inside(0, 0.6, (z0 + z1) / 2);
		this.b.mirrored(Mat.PAINT, this.columns(z0, z1, 0.085), ROWS, (z, t) -> {
			double low = Math.max(h0, this.shape.heightFraction(z, this.shape.archEdge(z)));
			return this.shape.side(z, low + (1 - low) * t);
		}, left, right);
	}

	private double doorFront() {
		return this.model.doorSpan(true)[0];
	}

	private double sillCut() {
		return this.bed() ? 0.10 : 0.15;
	}

	private void flanks() {
		double[] front = this.model.doorSpan(true);
		double cut = this.sillCut();
		this.flankPanel(this.shape.noseStart, front[0] + GAP, 0, Part.SHELL, Part.SHELL);
		this.flankPanel(front[0] - GAP, front[1] + GAP, cut + 0.008, Part.DOOR_FL, Part.DOOR_FR);
		double rear = front[1];

		if (this.spec.fourDoors) {
			double[] back = this.model.doorSpan(false);
			this.flankPanel(back[0] + 0.02 - GAP + (front[1] - back[0]) - 0.02, back[1] + GAP, cut + 0.008, Part.DOOR_RL, Part.DOOR_RR);
			rear = back[1];
		}

		double quarterEnd = this.bed() ? this.bedFront() : this.shape.tailStart;
		this.flankPanel(rear - GAP, quarterEnd, 0, Part.SHELL, Part.SHELL);

		if (this.bed()) {
			this.flankPanel(quarterEnd - 0.012, this.shape.tailStart, 0, Part.SHELL, Part.SHELL);
		}

		// Sills under the doors.
		double sillRear = rear;
		this.b.inside(0, 0.6, 0);
		this.b.mirrored(this.bed() ? Mat.TRIM : Mat.PAINT, this.columns(front[0], sillRear, 0.12), new double[] {0, 0.33, 0.7, 1},
				(z, t) -> this.shape.side(z, cut * t), Part.SHELL, Part.SHELL);
		this.b.mirrored(Mat.TRIM, this.columns(front[0], sillRear, 0.2), new double[] {0, 1}, (z, t) -> {
			double[] p = this.shape.side(z, 0);
			return new double[] {p[0] - 0.12 * t, p[1] - 0.004, z};
		}, Part.SHELL, Part.SHELL);
		this.trimStrips(front, rear);
	}

	/** Window-sill trim, door handles and arch lips. */
	private void trimStrips(double[] front, double rear) {
		Mat strip = this.style == 0 || this.style == 2 ? Mat.CHROME : Mat.TRIM;
		this.beltTrim(this.shape.pillarA(0) - 0.01, front[1] + GAP, strip, Part.DOOR_FL, Part.DOOR_FR, front[0]);

		if (this.spec.fourDoors) {
			this.beltTrim(front[1] - GAP, this.model.doorSpan(false)[1] + GAP, strip, Part.DOOR_RL, Part.DOOR_RR, 9);
		}

		if (rear > this.shape.pillarC(0)) {
			this.beltTrim(rear - GAP, this.shape.pillarC(0), Mat.PAINT, Part.SHELL, Part.SHELL, 9);
		}

		this.handle(front[1] + 0.13, Part.DOOR_FL, Part.DOOR_FR);

		if (this.spec.fourDoors) {
			this.handle(this.model.doorSpan(false)[1] + 0.13, Part.DOOR_RL, Part.DOOR_RR);
		}

		boolean clad = this.bed();

		for (int a = 0; a < 2; a++) {
			double axle = a == 0 ? this.spec.frontAxle() : this.spec.rearAxle();
			double r = a == 0 ? this.spec.archF() : this.spec.archR();
			double wheel = a == 0 ? this.spec.wheelRadiusF : this.spec.wheelRadiusR;
			this.b.inside(0, wheel + r + 1, axle);
			this.b.mirrored(clad ? Mat.TRIM : Mat.PAINT, 24, 3, (u, v) -> {
				double[] p = this.archPoint(axle, r, wheel, u);
				double w = clad ? 0.05 : 0;
				double k = Math.min(1, v * 3);
				double in = Math.max(0, v - 1 / 3.0) * 1.5;
				double grow = clad ? w * (1 - k) : 0;
				double[] q = this.archPoint(axle, r + grow, wheel, u);
				double x = clad ? this.shape.side(q[2], this.shape.heightFraction(q[2], Math.max(q[1], this.shape.bottom(q[2])))) [0] + 0.012 * k : p[0];
				return new double[] {x - 0.045 * in, q[1], q[2]};
			}, Part.SHELL, Part.SHELL);
		}
	}

	private void beltTrim(double z0, double z1, Mat m, Part left, Part right, double clip) {
		this.b.inside(0, 0.5, (z0 + z1) / 2);
		double start = Math.min(z0, clip);

		if (z0 > clip) {
			// The mirror corner ahead of the door belongs to the body.
			this.beltTrim(z0, clip + GAP, Mat.TRIM, Part.SHELL, Part.SHELL, 9);
		}

		this.b.mirrored(m, this.columns(start, z1, 0.12), new double[] {0, 0.5, 1}, (z, t) -> {
			double[] p = this.shape.side(z, 1);
			return new double[] {p[0] + 0.004 - 0.045 * t, p[1] + 0.006 * Math.sin(Math.PI * t) + 0.004 * t, z};
		}, left, right);
	}

	private void handle(double z, Part left, Part right) {
		double h = this.bed() ? 0.80 : 0.74;
		double[] p = this.shape.side(z, h);
		Mat m = this.bed() ? Mat.CHROME : Mat.PAINT;
		this.b.part(left).box(m, p[0] + 0.012, p[1], z, 0.024, 0.026, 0.17, 0.01, 0);
		this.b.part(right).box(m, -p[0] - 0.012, p[1], z, 0.024, 0.026, 0.17, 0.01, 0);
	}

	/** Point on the painted edge of a wheel arch; u runs from the front foot over the top to the rear foot. */
	private double[] archPoint(double axle, double r, double wheel, double u) {
		double y;
		double z;
		double leg = 0.10;

		if (u < leg) {
			z = axle + r;
			y = this.shape.bottom(z + 0.03) + (wheel - this.shape.bottom(z + 0.03)) * u / leg;
		} else if (u > 1 - leg) {
			z = axle - r;
			y = this.shape.bottom(z - 0.03) + (wheel - this.shape.bottom(z - 0.03)) * (1 - u) / leg;
		} else {
			double a = Math.PI * (u - leg) / (1 - 2 * leg);
			z = axle + r * Math.cos(a);
			y = wheel + r * Math.sin(a);
		}

		double[] p = this.shape.side(z, this.shape.heightFraction(z, y));
		return new double[] {p[0], y, z};
	}

	private void wheelWells() {
		for (int a = 0; a < 2; a++) {
			boolean front = a == 0;
			double axle = front ? this.spec.frontAxle() : this.spec.rearAxle();
			double r = front ? this.spec.archF() : this.spec.archR();
			double wheel = front ? this.spec.wheelRadiusF : this.spec.wheelRadiusR;
			double deep = this.spec.wheelX(front) - (front ? this.spec.wheelWidthF : this.spec.wheelWidthR) / 2 - 0.13;
			this.b.inside(0, wheel + 2, axle);
			this.b.mirrored(Mat.UNDERBODY, 16, 2, (u, v) -> {
				double[] p = this.archPoint(axle, r, wheel, u);
				return new double[] {p[0] - 0.04 + (deep - p[0] + 0.04) * v, p[1], p[2]};
			}, Part.SHELL, Part.SHELL);
			this.b.inside(0, wheel, axle);
			this.b.mirrored(Mat.UNDERBODY, 16, 1, (u, v) -> {
				double[] p = this.archPoint(axle, r, wheel, u);
				return new double[] {deep, p[1] + (wheel * 0.7 - p[1]) * v, p[2] + (axle - p[2]) * v};
			}, Part.SHELL, Part.SHELL);
		}
	}

	private void endPatch(Mat m, boolean front, double w0, double w1, double h0, double h1, int nu, int nv, double lift, Part part) {
		this.b.part(part).inside(0, 0.5, front ? this.spec.frontAxle() : this.spec.rearAxle());
		this.b.patch(m, nu, nv, (u, v) -> this.lifted(front, w0 + (w1 - w0) * u, h0 + (h1 - h0) * v, lift));
	}

	/** A point on the nose or tail pushed out along its normal. */
	private double[] lifted(boolean front, double w, double h, double lift) {
		double[] p = this.shape.end(front, w, h);

		if (lift == 0) {
			return p;
		}

		double e = 0.004;
		double[] a = this.shape.end(front, Math.max(0, w - e), h);
		double[] c = this.shape.end(front, Math.min(1, w + e), h);
		double[] d = this.shape.end(front, w, Math.max(0, h - e));
		double[] f = this.shape.end(front, w, Math.min(1, h + e));
		double ux = c[0] - a[0];
		double uy = c[1] - a[1];
		double uz = c[2] - a[2];
		double vx = f[0] - d[0];
		double vy = f[1] - d[1];
		double vz = f[2] - d[2];
		double nx = uy * vz - uz * vy;
		double ny = uz * vx - ux * vz;
		double nz = ux * vy - uy * vx;
		double l = Math.sqrt(nx * nx + ny * ny + nz * nz) + 1e-12;
		double s = nx * p[0] + nz * (p[2] - (front ? this.spec.frontAxle() : this.spec.rearAxle())) > 0 ? lift / l : -lift / l;
		return new double[] {p[0] + nx * s, p[1] + ny * s, p[2] + nz * s};
	}

	/** Lamp cluster: a lens following the body, bulging slightly, with corners given as (wrap, height) pairs. */
	private void lamp(Mat m, boolean front, double[] c, double[] rect, double bulge, Part part, boolean flipU) {
		for (int side = 0; side < 2; side++) {
			boolean right = side == 1;
			this.b.part(part).tag(right ? LAMP_RIGHT : LAMP_LEFT).inside(0, 0.5, front ? this.spec.frontAxle() : this.spec.rearAxle());
			double[] uv = flipU ? new double[] {rect[2], rect[3], rect[0], rect[1]} : new double[] {rect[0], rect[3], rect[2], rect[1]};
			this.b.uv(uv);
			this.b.patch(m, 14, 6, (u, v) -> {
				double w = (c[0] * (1 - u) + c[2] * u) * (1 - v) + (c[6] * (1 - u) + c[4] * u) * v;
				double h = (c[1] * (1 - u) + c[3] * u) * (1 - v) + (c[7] * (1 - u) + c[5] * u) * v;
				double edge = Math.min(1, 6 * Math.min(Math.min(u, 1 - u), Math.min(v, 1 - v)));
				double[] p = this.lifted(front, w, h, 0.003 + bulge * edge);
				return right ? MeshBuilder.mirror(p) : p;
			});
		}

		this.b.tag(0);
	}

	private void nose() {
		double cut = this.frontCut;
		Part bumper = Part.BUMPER_F;
		Mat valance = Mat.TRIM;
		this.endPatch(valance, true, 0, 1, 0, 0.10, 40, 2, 0, bumper);
		this.endPatch(this.bed() ? Mat.CHROME : Mat.PAINT, true, 0, 1, 0.10, cut - 0.006, 56, 9, 0, bumper);
		this.endPatch(Mat.PAINT, true, 0, 1, cut + 0.006, 1, 56, 9, 0, Part.SHELL);
		double o = this.headOuter();
		double i = this.headInner();
		double h0 = this.headH0();
		double h1 = this.headH1();
		double[] corners = switch (this.style) {
			case 0 -> new double[] {o, h0 + 0.06, i, h0, i - 0.02, h1 - 0.03, o - 0.03, h1 + 0.03};
			case 1 -> new double[] {o, h0, i, h0, i, h1, o - 0.02, h1};
			case 2 -> new double[] {o, h0, i, h0, i, h1, o, h1};
			case 3 -> new double[] {o, h0 + 0.02, i, h0 - 0.02, i - 0.05, h1 - 0.02, o - 0.03, h1 + 0.02};
			default -> new double[] {o, h0 + 0.10, i, h0, i - 0.03, h1 - 0.10, o - 0.05, h1 + 0.05};
		};
		this.lamp(Mat.HEADLIGHT, true, corners, Atlas.HEADLIGHT[this.style], 0.012, Part.SHELL, true);
		double[] grille = switch (this.style) {
			case 0 -> Atlas.SLATS;
			case 2 -> Atlas.TRUCK_GRILLE;
			default -> Atlas.HONEYCOMB;
		};

		switch (this.style) {
			case 0 -> {
				this.framed(grille, 0.335, 0.665, 0.62, 0.86, Part.SHELL, Mat.CHROME, 0.012);
				this.framed(grille, 0.24, 0.76, 0.14, 0.38, bumper, Mat.TRIM, 0.010);
				this.fogLamps(0.15, 0.20, 0.30);
			}
			case 1 -> {
				this.framed(grille, 0.315, 0.685, 0.62, 0.88, Part.SHELL, Mat.TRIM, 0.010);
				this.framed(grille, 0.25, 0.75, 0.12, 0.44, bumper, Mat.TRIM, 0.010);
				this.fogLamps(0.17, 0.24, 0.40);
			}
			case 2 -> {
				this.framed(grille, 0.285, 0.715, 0.42, 0.93, Part.SHELL, Mat.CHROME, 0.022);
				this.framed(Atlas.HONEYCOMB, 0.33, 0.67, 0.13, 0.27, bumper, Mat.TRIM, 0.008);
				this.fogLamps(0.17, 0.13, 0.25);
			}
			case 3 -> {
				this.framed(grille, 0.33, 0.67, 0.63, 0.74, Part.SHELL, Mat.TRIM, 0.008);
				this.framed(grille, 0.27, 0.73, 0.13, 0.45, bumper, Mat.TRIM, 0.012);
				this.fogLamps(0.17, 0.22, 0.38);
			}
			default -> {
				this.framed(grille, 0.12, 0.33, 0.14, 0.50, bumper, Mat.CARBON, 0.012);
				this.framed(grille, 0.67, 0.88, 0.14, 0.50, bumper, Mat.CARBON, 0.012);
				this.framed(grille, 0.40, 0.60, 0.12, 0.32, bumper, Mat.CARBON, 0.008);
			}
		}

		// Front plate and badge.
		double plateH = this.bed() ? 0.20 : this.style == 4 ? 0.40 : 0.44;
		this.plate(true, plateH, bumper);
		double badge = switch (this.style) {
			case 0 -> 0.90;
			case 1 -> 0.93;
			case 2 -> 0.68;
			case 3 -> 0.82;
			default -> 0.88;
		};
		double[] c = this.lifted(true, 0.5, badge, 0.012);
		this.b.part(Part.SHELL).box(Mat.CHROME, c[0], c[1], c[2], this.bed() ? 0.22 : 0.085, this.bed() ? 0.07 : 0.05, 0.012, 0.005, -0.3);

		// Crash beam and radiator, seen once the bumper cover is gone.
		double y = this.spec.wheelRadiusF + 0.10;
		double zc = this.spec.front() - 0.20;
		this.b.part(Part.SHELL);
		this.b.box(Mat.METAL, 0, y, zc, this.spec.width * 0.62, 0.10, 0.06, 0.01, 0);
		double bottom = y - 0.08;
		double top = Math.min(y + 0.28, this.spec.belt.at(zc - 0.08) - 0.07);
		this.b.box(Mat.UNDERBODY, 0, (bottom + top) / 2, zc - 0.10, this.spec.width * 0.44, top - bottom, 0.04, 0.005, 0);
	}

	/** An opening with a surround standing slightly proud of the panel. */
	private void framed(double[] rect, double w0, double w1, double h0, double h1, Part part, Mat frame, double border) {
		double bw = border * 0.55;
		double bh = border * 1.5;
		this.b.uv(new double[] {rect[0], rect[3], rect[2], rect[1]});
		this.endPatch(Mat.GRILLE, true, w0, w1, h0, h1, 16, 4, 0.004, part);
		this.endPatch(frame, true, w0 - bw, w1 + bw, h1, h1 + bh, 16, 1, 0.008, part);
		this.endPatch(frame, true, w0 - bw, w1 + bw, h0 - bh, h0, 16, 1, 0.008, part);
		this.endPatch(frame, true, w0 - bw, w0, h0, h1, 1, 4, 0.008, part);
		this.endPatch(frame, true, w1, w1 + bw, h0, h1, 1, 4, 0.008, part);
	}

	private void fogLamps(double w, double h0, double h1) {
		for (int s = 0; s < 2; s++) {
			double a = s == 0 ? w - 0.035 : 1 - w - 0.035;
			this.endPatch(Mat.TRIM, true, a, a + 0.07, h0, h1, 4, 3, 0.003, Part.BUMPER_F);
			double[] c = this.lifted(true, a + 0.035, (h0 + h1) / 2, 0.006);
			this.b.part(Part.BUMPER_F).tag(s == 0 ? LAMP_LEFT : LAMP_RIGHT).box(Mat.INDICATOR, c[0], c[1], c[2], 0.075, 0.032, 0.02, 0.008, 0);
			this.b.tag(0);
		}
	}

	private void plate(boolean front, double h, Part part) {
		double[] r = Atlas.PLATE[this.style];
		double[] c = this.lifted(front, 0.5, h, 0.010);
		double hw = 0.24;
		double hh = 0.058;
		double s = front ? 1 : -1;
		this.b.part(part).uv(new double[] {r[2], r[3], r[0], r[1]}).inside(0, c[1], 0);
		this.b.patch(Mat.PLATE, 1, 1, (u, v) -> new double[] {(u * 2 - 1) * hw * -s * -1, c[1] + (v * 2 - 1) * hh, c[2] + s * 0.006});

		if (front) {
			// Mirror the picture so that it reads correctly from ahead.
			int at = this.b.vertexCount - 4;

			for (int i = at; i < at + 4; i++) {
				this.b.u[i] = (float) (r[0] + r[2] - this.b.u[i]);
			}
		}

		this.b.part(part).box(Mat.TRIM, c[0], c[1], c[2] - s * 0.002, hw * 2 + 0.03, hh * 2 + 0.03, 0.012, 0.003, 0);
	}

	private void tail() {
		double cut = this.rearCut;
		Part bumper = Part.BUMPER_R;
		this.endPatch(Mat.TRIM, false, 0, 1, 0, 0.16, 40, 3, 0, bumper);
		this.endPatch(this.bed() ? Mat.CHROME : Mat.PAINT, false, 0, 1, 0.16, cut - 0.006, 56, 7, 0, bumper);
		double lid = this.bed() ? 0.195 : CarShape.CORNER + 0.125 * (1 - 2 * CarShape.CORNER);
		this.endPatch(Mat.PAINT, false, 0, lid - 0.002, cut + 0.006, 1, 16, 9, 0, Part.SHELL);
		this.endPatch(Mat.PAINT, false, 1 - lid + 0.002, 1, cut + 0.006, 1, 16, 9, 0, Part.SHELL);
		this.endPatch(Mat.PAINT, false, lid + 0.002, 1 - lid - 0.002, cut + 0.006, 1, 32, 9, 0, Part.TRUNK);
		double h0 = this.tailH0();
		double h1 = this.tailH1();
		double in = this.tailInner();
		double[] rect = Atlas.TAILLIGHT[this.style];
		boolean split = in > lid;
		double inner = split ? lid - 0.006 : in;
		double[] corners = switch (this.style) {
			case 0 -> new double[] {0.03, h0 + 0.05, inner, h0, inner, h1 - 0.04, 0.02, h1};
			case 2 -> new double[] {0.105, h0, inner, h0, inner, h1, 0.105, h1};
			case 3 -> new double[] {0.04, h0 + 0.06, inner, h0, inner - 0.05, h1, 0.02, h1};
			default -> new double[] {0.07, h0, inner, h0, inner, h1, 0.05, h1};
		};
		this.lamp(Mat.TAILLIGHT, false, corners, rect, 0.010, Part.SHELL, false);

		if (split) {
			this.lamp(Mat.TAILLIGHT, false, new double[] {lid + 0.006, h0, in, h0, in, h1, lid + 0.006, h1}, rect, 0.010, Part.TRUNK, false);
		}

		if (this.style == 1 || this.style == 4) {
			this.endPatch(Mat.TRIM, false, in + 0.004, 1 - in - 0.004, h0, h1, 12, 3, 0.004, Part.TRUNK);
		}

		double plateH = switch (this.style) {
			case 0 -> 0.70;
			case 1 -> 0.36;
			case 2 -> 0.18;
			case 3 -> 0.36;
			default -> 0.44;
		};
		this.plate(false, plateH, this.style == 0 ? Part.TRUNK : bumper);
		double[] c = this.lifted(false, 0.5, this.bed() ? 0.72 : 0.93, 0.008);
		this.b.part(Part.TRUNK).box(Mat.CHROME, c[0], c[1], c[2], this.bed() ? 0.30 : 0.09, 0.045, 0.012, 0.005, 0);

		if (this.style == 4) {
			// Diffuser strakes.
			for (int i = -3; i <= 3; i++) {
				this.b.part(bumper).box(Mat.CARBON, i * 0.13, this.spec.chinRear + 0.03, this.spec.back() + 0.20, 0.014, 0.12, 0.34, 0.004, 0.18);
			}
		}

		double y = this.spec.wheelRadiusR + 0.10;
		this.b.part(Part.SHELL).box(Mat.METAL, 0, y, this.spec.back() + 0.18, this.spec.width * 0.62, 0.10, 0.06, 0.01, 0);

		if (this.style == 1 || this.style == 4) {
			for (int s = -1; s <= 1; s += 2) {
				for (int j = 0; j < 2; j++) {
					this.pipe(s * (this.exhaust[0] + (this.style == 4 ? -0.28 : 0) - j * 0.10), this.exhaust[1] + (this.style == 4 ? 0.13 : 0.03),
							this.exhaust[2], 0.042);
				}
			}
		} else {
			this.pipe(this.exhaust[0], this.exhaust[1], this.exhaust[2], 0.032);
		}
	}

	private void pipe(double x, double y, double z, double r) {
		this.b.part(Part.BUMPER_R).inside(x, y, z);
		this.b.patch(Mat.CHROME, 12, 1, (u, v) -> new double[] {x + r * Math.cos(u * 2 * Math.PI), y + r * Math.sin(u * 2 * Math.PI), z - 0.07 + 0.20 * v});
		this.b.inside(x, y, z + 1);
		this.b.patch(Mat.UNDERBODY, 12, 1, (u, v) -> new double[] {x + r * v * Math.cos(u * 2 * Math.PI), y + r * v * Math.sin(u * 2 * Math.PI), z - 0.05});
	}

	private double bedFront() {
		return this.spec.cBase - 0.06;
	}

	private void decks() {
		double rh = 0.80;
		this.b.inside(0, 0.2, this.spec.frontAxle());
		double hoodEnd = 0.985;
		this.b.part(Part.HOOD).patch(Mat.PAINT, 20, 16, (u, v) -> this.shape.deck(true, rh * (2 * u - 1), 0.03 + (hoodEnd - 0.03) * v));
		this.b.mirrored(Mat.PAINT, 5, 22, (u, v) -> this.shape.deck(true, rh + 0.008 + (1 - rh - 0.008) * u, v), Part.SHELL, Part.SHELL);
		this.b.part(Part.SHELL).patch(Mat.TRIM, 20, 1, (u, v) -> this.shape.deck(true, rh * (2 * u - 1), 0.024 * v));
		this.b.part(Part.SHELL).patch(Mat.PAINT, 20, 1, (u, v) -> this.shape.deck(true, rh * (2 * u - 1), hoodEnd + 0.005 + (0.995 - hoodEnd) * v));
		// A dark channel under each shut line.
		this.b.mirrored(Mat.TRIM, 2, 16, (u, v) -> this.sunk(this.shape.deck(true, rh - 0.04 + 0.07 * u, v), 0.024), Part.SHELL, Part.SHELL);
		this.b.part(Part.SHELL).patch(Mat.TRIM, 16, 1, (u, v) -> this.sunk(this.shape.deck(true, rh * (2 * u - 1), 0.965 + 0.03 * v), 0.024));

		if (this.bed()) {
			this.cargoBed();
			return;
		}

		double rt = 0.75;
		Part lid = Part.TRUNK;
		this.b.inside(0, 0.2, this.spec.rearAxle());
		int rows = this.spec.rear == CarSpec.Rear.HATCH ? 4 : 12;
		this.b.part(lid).patch(Mat.PAINT, 18, rows, (u, v) -> this.shape.deck(false, rt * (2 * u - 1), 0.02 + 0.98 * v));
		this.b.mirrored(Mat.PAINT, 5, rows + 4, (u, v) -> this.shape.deck(false, rt + 0.008 + (1 - rt - 0.008) * u, v), Part.SHELL, Part.SHELL);
		this.b.mirrored(Mat.TRIM, 2, rows, (u, v) -> this.sunk(this.shape.deck(false, rt - 0.04 + 0.07 * u, v), 0.024), Part.SHELL, Part.SHELL);

		if (this.style == 4) {
			// Engine cover louvres.
			for (int i = 0; i < 5; i++) {
				double w = 0.10 + i * 0.13;
				double[] c = this.shape.deck(false, 0, w);
				this.b.part(lid).box(Mat.CARBON, 0, c[1] + 0.010, c[2], 0.86, 0.012, 0.05, 0.004, 0.25);
			}
		}
	}

	private double[] sunk(double[] p, double depth) {
		return new double[] {p[0], p[1] - depth, p[2]};
	}

	private void cargoBed() {
		double z0 = this.bedFront();
		double z1 = this.spec.back() + 0.09;
		double floor = 0.80;
		double inner = this.spec.width / 2 - 0.17;
		this.b.inside(0, 0.2, (z0 + z1) / 2);
		// Rails along the top of the box.
		this.b.mirrored(Mat.TRIM, new double[] {0, 0.25, 0.5, 0.75, 1}, new double[] {0, 0.3, 1}, (u, v) -> {
			double z = z0 + (this.shape.tailStart - 0.02 - z0) * u;
			double[] p = this.shape.side(z, 1);
			return new double[] {p[0] + 0.004 + (inner - p[0]) * v, p[1] + 0.012 * Math.sin(Math.PI * Math.min(1, v + 0.2)), z};
		}, Part.SHELL, Part.SHELL);
		this.b.mirrored(Mat.TRIM, 3, 2, (u, v) -> {
			double w = 0.19 * u;
			double[] p = this.shape.end(false, w, 1);
			return new double[] {p[0] + (inner - p[0]) * v, p[1] + 0.008, p[2]};
		}, Part.SHELL, Part.SHELL);
		double top = this.spec.belt.at(z0 - 0.5);
		this.b.inside(3, floor, (z0 + z1) / 2);
		this.b.mirrored(Mat.UNDERBODY, 8, 2, (u, v) -> new double[] {inner, floor + (top - floor) * v, z0 + (z1 - z0) * u}, Part.SHELL, Part.SHELL);
		this.b.part(Part.SHELL).inside(0, 0.2, (z0 + z1) / 2);
		// Corrugated floor.
		this.b.patch(Mat.UNDERBODY, 32, 4, (u, v) -> new double[] {inner * (2 * u - 1), floor + ((int) Math.round(u * 32) / 2 % 2 == 0 ? 0.012 : 0), z0 + (z1 - z0) * v});
		this.b.inside(0, 1, z0 + 2);
		this.b.patch(Mat.UNDERBODY, 8, 2, (u, v) -> new double[] {inner * (2 * u - 1), floor + (top - floor) * v, z0});
		// Inner face of the tailgate.
		this.b.part(Part.TRUNK).inside(0, 1, this.spec.back() - 2);
		this.b.patch(Mat.TRIM, 12, 3, (u, v) -> {
			double[] p = this.shape.end(false, 0.20 + 0.60 * u, 0.34 + 0.66 * v);
			return new double[] {p[0] * 0.985, p[1], p[2] + 0.06};
		});
		this.b.inside(0, 0.2, 0);
		this.b.patch(Mat.TRIM, 12, 1, (u, v) -> {
			double[] p = this.shape.end(false, 0.20 + 0.60 * u, 1);
			return new double[] {p[0], p[1] + 0.004, p[2] + 0.062 * v};
		});
		// Wheel tubs intruding on the load floor.
		for (int s = -1; s <= 1; s += 2) {
			this.b.part(Part.SHELL).box(Mat.UNDERBODY, s * (inner - 0.10), floor + 0.09, this.spec.rearAxle(), 0.22, 0.18, 0.80, 0.03, 0);
		}

		// Sports bar behind the cab.
		double barY = this.spec.belt.at(z0) + 0.38;

		for (int s = -1; s <= 1; s += 2) {
			this.tube(Mat.TRIM, new double[] {s * (inner + 0.05), top, z0 - 0.42}, new double[] {s * (inner - 0.10), barY, z0 - 0.16}, 0.032);
		}

		this.tube(Mat.TRIM, new double[] {-(inner - 0.10), barY, z0 - 0.16}, new double[] {inner - 0.10, barY, z0 - 0.16}, 0.032);

		for (int i = 0; i < 4; i++) {
			this.b.part(Part.SHELL).tag(i < 2 ? LAMP_RIGHT : LAMP_LEFT).box(Mat.REVERSE, -0.42 + i * 0.28, barY + 0.075, z0 - 0.15, 0.15, 0.10, 0.06, 0.02, 0);
		}

		this.b.tag(0);
	}

	private void tube(Mat m, double[] a, double[] c, double r) {
		double dx = c[0] - a[0];
		double dy = c[1] - a[1];
		double dz = c[2] - a[2];
		double l = Math.sqrt(dx * dx + dy * dy + dz * dz);
		double[] d = {dx / l, dy / l, dz / l};
		double[] s = Math.abs(d[1]) < 0.8 ? new double[] {d[2], 0, -d[0]} : new double[] {0, d[2], -d[1]};
		double sl = Math.sqrt(s[0] * s[0] + s[1] * s[1] + s[2] * s[2]);
		double[] p = {s[0] / sl, s[1] / sl, s[2] / sl};
		double[] q = {d[1] * p[2] - d[2] * p[1], d[2] * p[0] - d[0] * p[2], d[0] * p[1] - d[1] * p[0]};
		this.b.inside((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2);
		this.b.patch(m, 10, 5, (u, v) -> {
			double ca = Math.cos(u * 2 * Math.PI) * r;
			double sa = Math.sin(u * 2 * Math.PI) * r;
			return new double[] {a[0] + dx * v + p[0] * ca + q[0] * sa, a[1] + dy * v + p[1] * ca + q[1] * sa, a[2] + dz * v + p[2] * ca + q[2] * sa};
		});
	}

	/** Point on the side glass at a world z rather than a fraction. */
	private double[] glassAt(double z, double v) {
		double a = this.shape.pillarA(v);
		double c = this.shape.pillarC(v);
		return this.shape.glassSide((z - a) / (c - a), v);
	}

	private void greenhouse() {
		CarSpec s = this.spec;
		double glassTop = 0.93;
		double glassLow = 0.02;
		boolean hatch = s.rear == CarSpec.Rear.HATCH;
		Part rearPart = hatch ? Part.TRUNK : Part.SHELL;
		this.b.inside(0, 0.7, -0.3);
		double edge = 0.925;

		// Windscreen, rear window and the pillars either side of them.
		for (int e = 0; e < 2; e++) {
			boolean front = e == 0;
			Part part = front ? Part.SHELL : rearPart;
			this.b.part(part).tag(front ? WINDSCREEN : REAR_GLASS).patch(Mat.GLASS, 18, 9,
					(u, v) -> this.shape.screen(front, edge * (2 * u - 1), 0.03 + 0.93 * v));
			this.b.tag(0);
			this.b.patch(Mat.TRIM, 18, 1, (u, v) -> this.shape.screen(front, edge * (2 * u - 1), 0.03 * v));
			this.b.patch(Mat.TRIM, 18, 1, (u, v) -> this.shape.screen(front, edge * (2 * u - 1), 0.96 + 0.04 * v));
			this.b.mirrored(front ? Mat.TRIM : Mat.PAINT, 2, 9, (u, v) -> this.shape.screen(front, edge + (1 - edge) * u, v), part, part);
		}

		// Side: windscreen pillar, door glass, centre pillar, rear pillar, gutter.
		double a = 0.075;
		double doorEnd = this.model.doorSpan(true)[1];
		double c = s.rear == CarSpec.Rear.BED ? 0.10 : hatch ? 0.16 : 0.13;
		this.b.mirrored(Mat.PAINT, 2, 9, (u, v) -> this.glassAt(this.shape.pillarA(v) - a * u, v), Part.SHELL, Part.SHELL);
		double post = 0.05;
		double lastGlass = s.fourDoors ? this.model.doorSpan(false)[1] : doorEnd;
		double[] glassRows = {0, 0.12, 0.3, 0.5, 0.7, 0.88, 1};
		this.b.tag(SIDE_GLASS);
		this.b.mirrored(Mat.GLASS, new double[] {0, 0.2, 0.4, 0.6, 0.8, 1}, glassRows, (u, v) -> {
			double t = glassLow + (glassTop - glassLow) * v;
			double z0 = this.shape.pillarA(t) - a - 0.004;
			double z1 = Math.max(doorEnd + post, this.shape.pillarC(t) + c);
			return this.glassAt(z0 + (Math.min(z1, z0 - 0.01) - z0) * u, t);
		}, Part.DOOR_FL, Part.DOOR_FR);

		if (s.fourDoors) {
			this.b.mirrored(Mat.GLASS, new double[] {0, 0.25, 0.5, 0.75, 1}, glassRows, (u, v) -> {
				double t = glassLow + (glassTop - glassLow) * v;
				double z0 = doorEnd - post;
				double z1 = Math.max(lastGlass + 0.03, this.shape.pillarC(t) + c);
				return this.glassAt(z0 + (Math.min(z1, z0 - 0.01) - z0) * u, t);
			}, Part.DOOR_RL, Part.DOOR_RR);
		}

		this.b.tag(0);
		// Centre pillar.
		this.b.mirrored(Mat.TRIM, 2, 7, (u, v) -> {
			double t = glassLow + (glassTop - glassLow) * v;
			double[] p = this.glassAt(Math.max(doorEnd + post * (1 - 2 * u), this.shape.pillarC(t) + c), t);
			p[0] += 0.001;
			return p;
		}, Part.SHELL, Part.SHELL);
		// Rear pillar: from the last door glass back to the rear window, with a quarter light where there is room.
		double room = lastGlass - (s.cBase + s.cTop) / 2;
		boolean quarter = room > 0.35 && !this.bed();
		MeshBuilder.Patch pillar = (u, v) -> {
			double z0 = Math.max(lastGlass + 0.03, this.shape.pillarC(v) + c);
			return this.glassAt(z0 + (this.shape.pillarC(v) - z0) * u, v);
		};

		if (quarter) {
			double low = 0.10;
			double high = 0.82;
			// Where the light starts and ends, as fractions of the pillar's width at each height.
			java.util.function.DoubleUnaryOperator width = v -> Math.max(lastGlass + 0.03, this.shape.pillarC(v) + c) - this.shape.pillarC(v);
			java.util.function.DoubleUnaryOperator from = v -> Math.min(0.45, 0.06 / width.applyAsDouble(v));
			java.util.function.DoubleUnaryOperator to = v -> Math.max(0.5, 1 - (c + 0.02) / width.applyAsDouble(v));
			this.b.mirrored(Mat.PAINT, 8, 2, (u, v) -> pillar.at(u, low * v), Part.SHELL, Part.SHELL);
			this.b.mirrored(Mat.PAINT, 8, 3, (u, v) -> pillar.at(u, high + (1 - high) * v), Part.SHELL, Part.SHELL);
			this.b.mirrored(Mat.PAINT, 2, 7, (u, v) -> {
				double t = low + (high - low) * v;
				return pillar.at(from.applyAsDouble(t) * u, t);
			}, Part.SHELL, Part.SHELL);
			this.b.mirrored(Mat.PAINT, 3, 7, (u, v) -> {
				double t = low + (high - low) * v;
				double k = to.applyAsDouble(t);
				return pillar.at(k + (1 - k) * u, t);
			}, Part.SHELL, Part.SHELL);
			this.b.tag(SIDE_GLASS);
			this.b.mirrored(Mat.GLASS, 5, 7, (u, v) -> {
				double t = low + (high - low) * v;
				double k = from.applyAsDouble(t);
				double[] p = pillar.at(k + (to.applyAsDouble(t) - k) * u, t);
				p[0] -= 0.004;
				return p;
			}, Part.SHELL, Part.SHELL);
			this.b.tag(0);
		} else {
			this.b.mirrored(Mat.PAINT, 8, 9, pillar, Part.SHELL, Part.SHELL);
		}

		// Gutter above the glass, then the roof skin.
		this.b.mirrored(Mat.PAINT, 14, 2, (u, v) -> {
			double t = glassTop + 0.004 + (1 - glassTop - 0.004) * v;
			return this.shape.glassSide(u, t);
		}, Part.SHELL, Part.SHELL);
		boolean darkRoof = this.style == 3 || this.style == 4;
		this.b.part(Part.SHELL).patch(darkRoof ? Mat.CARBON : Mat.PAINT, 22, 14, (u, v) -> this.shape.roof(2 * u - 1, v));
		// Headlining.
		this.b.inside(0, 3, 0);
		this.b.patch(Mat.CLOTH, 8, 4, (u, v) -> {
			double[] p = this.shape.roof(0.96 * (2 * u - 1), 0.02 + 0.96 * v);
			return new double[] {p[0], p[1] - 0.035, p[2]};
		});
	}

	/** Dark jambs behind the shut lines around each door, fixed to the body. */
	private void doorBackings() {
		double[] front = this.model.doorSpan(true);
		double cut = this.sillCut();
		double[] at = this.spec.fourDoors ? new double[] {front[0], front[1], this.model.doorSpan(false)[1]} : new double[] {front[0], front[1]};
		this.b.inside(0, 0.6, 0);

		for (double z : at) {
			this.b.mirrored(Mat.TRIM, 1, 6, (u, v) -> {
				double zz = z + 0.03 - 0.06 * u;
				double[] p = this.shape.side(zz, cut + (0.995 - cut) * v);
				return new double[] {p[0] - 0.014, p[1], zz};
			}, Part.SHELL, Part.SHELL);
		}

		this.b.mirrored(Mat.TRIM, 10, 1, (u, v) -> {
			double z = front[0] + (at[at.length - 1] - front[0]) * u;
			double[] p = this.shape.side(z, cut - 0.02 + 0.05 * v);
			return new double[] {p[0] - 0.014, p[1], z};
		}, Part.SHELL, Part.SHELL);
	}

	private void underside() {
		double front = this.spec.front() - 0.12;
		double back = this.spec.back() + 0.12;
		this.b.part(Part.SHELL).inside(0, 3, 0);
		double x = this.spec.wheelX(true) - this.spec.wheelWidthF / 2 - 0.13;
		this.b.patch(Mat.UNDERBODY, 6, 24, (u, v) -> {
			double z = front + (back - front) * v;
			return new double[] {x * (2 * u - 1), this.shape.bottom(z) + 0.015, z};
		});
		double z0 = this.model.firewallZ() - 0.02;
		double z1 = this.model.bulkheadZ() + 0.02;
		this.b.mirrored(Mat.UNDERBODY, 1, 8, (u, v) -> {
			double z = z0 + (z1 - z0) * v;
			return new double[] {x + (this.shape.side(z, 0)[0] - 0.10 - x) * u, this.shape.bottom(z) + 0.012, z};
		}, Part.SHELL, Part.SHELL);
	}

	private void interior() {
		CarSpec s = this.spec;
		double z0 = this.model.firewallZ();
		double z1 = this.bed() ? s.cBase + 0.08 : this.model.bulkheadZ();
		double floor = s.sill + 0.05;
		double hw = s.width / 2 - 0.13;
		Mat cloth = this.style == 1 || this.style == 4 ? Mat.LEATHER : Mat.CLOTH;
		this.b.part(Part.SHELL).inside(0, -3, 0);
		this.b.patch(Mat.CLOTH, 4, 8, (u, v) -> new double[] {hw * (2 * u - 1), floor, z0 + (z1 - z0) * v});
		double[] wheel = this.steeringCentre;
		double dashBack = wheel[2] + 0.13;
		double belt = s.belt.at(dashBack);
		double cowl = this.shape.pillarA(0.0) + s.cowlBow * 0.4;
		double[][] profile = {{cowl, belt - 0.005}, {cowl - 0.12, belt + 0.004}, {dashBack + 0.10, belt + 0.012}, {dashBack + 0.02, belt - 0.01}, {dashBack, belt - 0.06},
				{dashBack + 0.02, belt - 0.16}, {dashBack + 0.08, belt - 0.24}, {dashBack + 0.16, belt - 0.32}, {z0, floor + 0.02}};
		double dw = hw - 0.02;
		this.b.inside(0, belt - 0.35, dashBack + 0.8);
		double[] steps = new double[profile.length];

		for (int i = 0; i < steps.length; i++) {
			steps[i] = i;
		}

		this.b.patch(Mat.TRIM, new double[] {0, 0.2, 0.4, 0.5, 0.6, 0.8, 1}, steps, (u, v) -> {
			double[] p = profile[(int) Math.round(v)];
			double k = 2 * u - 1;
			return new double[] {dw * k, p[1], p[0] - 0.05 * k * k};
		});
		// Instrument binnacle, dials and centre screen.
		double gx = wheel[0];
		this.b.box(Mat.TRIM, gx, belt + 0.015, dashBack + 0.09, 0.34, 0.05, 0.18, 0.02, -0.1);
		double[] g = Atlas.GAUGES;
		this.b.tag(DASH).uv(new double[] {g[2], g[3], g[0], g[1]}).inside(gx, belt, dashBack + 1);
		this.b.patch(Mat.GAUGE, 1, 1, (u, v) -> new double[] {gx + (u - 0.5) * 0.29, belt - 0.115 + 0.12 * v, dashBack - 0.012 + 0.035 * v});
		double[] d = Atlas.SCREEN;
		this.b.uv(new double[] {d[2], d[3], d[0], d[1]}).inside(0, belt, dashBack + 1);
		this.b.patch(Mat.GAUGE, 1, 1, (u, v) -> new double[] {(u - 0.5) * 0.25, belt - 0.155 + 0.13 * v, dashBack - 0.012 + 0.02 * v});
		this.b.tag(0);
		// Centre console with the gear lever.
		double seatZ = this.model.seats[0][2];
		this.b.box(Mat.TRIM, 0, floor + 0.13, (dashBack + 0.1 + seatZ - 0.25) / 2, 0.20, 0.26, dashBack + 0.1 - seatZ + 0.25, 0.03, 0);
		this.b.box(Mat.CHROME, 0, floor + 0.32, seatZ + 0.42, 0.018, 0.14, 0.018, 0.004, 0.2);
		this.b.box(Mat.TRIM, 0, floor + 0.40, seatZ + 0.405, 0.045, 0.05, 0.05, 0.02, 0.2);

		for (double[] seat : this.model.seats) {
			this.seat(seat, cloth, seat[2] < seatZ - 0.1);
		}

		if (!this.bed()) {
			// Parcel shelf or engine bulkhead behind the cabin.
			double shelf = s.belt.at(z1) - 0.03;
			this.b.part(Part.SHELL).inside(0, 0, z1);
			this.b.patch(Mat.CLOTH, 4, 3, (u, v) -> {
				double z = z1 + 0.10 + (s.cBase + 0.02 - z1 - 0.10) * v;
				double w = this.shape.half(z) - s.shoulderRadius - 0.05;
				return new double[] {w * (2 * u - 1), shelf, z};
			});
		}

		this.b.inside(0, 1, 5);
		this.b.part(Part.SHELL);
		double back = z1 - 0.01;
		double topY = s.belt.at(back) - 0.04;
		this.b.patch(Mat.CLOTH, 4, 3, (u, v) -> new double[] {(hw - 0.03) * (2 * u - 1), floor + (topY - floor) * v, back});
	}

	private void seat(double[] p, Mat m, boolean rear) {
		double w = rear ? 0.50 : 0.48;
		double y = p[1];
		double z = p[2];
		this.b.part(Part.SHELL);
		this.b.box(m, p[0], y - 0.05, z + 0.06, w, 0.13, 0.50, 0.05, -0.12);

		for (int s = -1; s <= 1; s += 2) {
			this.b.box(m, p[0] + s * (w / 2 - 0.035), y + 0.0, z + 0.08, 0.075, 0.12, 0.44, 0.04, -0.12);
			this.b.box(m, p[0] + s * (w / 2 - 0.035), y + 0.29, z - 0.25, 0.075, 0.46, 0.13, 0.04, -0.28);
		}

		double tall = this.spec.midEngine ? 0.52 : 0.58;
		this.b.box(m, p[0], y + 0.29, z - 0.27, w, tall, 0.12, 0.05, -0.28);

		if (!this.spec.midEngine) {
			this.b.box(m, p[0], y + 0.64, z - 0.385, 0.25, 0.15, 0.09, 0.04, -0.25);
			this.b.box(Mat.CHROME, p[0], y + 0.56, z - 0.36, 0.10, 0.06, 0.012, 0.003, -0.25);
		}
	}

	private void engineBay() {
		CarSpec s = this.spec;
		double z = s.midEngine ? s.rearAxle() + 0.42 : s.frontAxle() - 0.02;
		double y = s.sill + 0.10;
		double limit = s.belt.at(z) - 0.06;
		double h = Math.min(0.46, limit - y);
		this.b.part(Part.ENGINE);
		this.b.box(Mat.METAL, 0, y + h * 0.35, z, 0.46, h * 0.70, 0.50, 0.03, 0);
		boolean vee = s.cylinders >= 8;

		if (vee) {
			for (int k = -1; k <= 1; k += 2) {
				this.b.box(s.cylinders == 10 ? Mat.CALIPER : Mat.TRIM, k * 0.17, y + h * 0.80, z, 0.17, h * 0.22, 0.48, 0.03, 0);
			}

			this.b.box(Mat.ALLOY, 0, y + h * 0.90, z, 0.18, h * 0.22, 0.40, 0.03, 0);
		} else {
			this.b.box(Mat.TRIM, 0, y + h * 0.86, z, 0.40, h * 0.26, 0.42, 0.04, 0);
			this.b.box(Mat.ALLOY, 0.27, y + h * 0.60, z, 0.12, 0.14, 0.40, 0.03, 0);
		}

		this.b.box(Mat.RUBBER, 0, y + h * 0.4, z + 0.27, 0.30, 0.22, 0.05, 0.02, 0);

		if (!s.midEngine) {
			double by = Math.min(limit - 0.14, y + 0.42);
			this.b.part(Part.SHELL).box(Mat.TRIM, s.width * 0.30, by, s.frontAxle() - 0.24, 0.17, 0.18, 0.24, 0.01, 0);
			this.b.box(Mat.CLOTH, -s.width * 0.30, by, s.frontAxle() - 0.10, 0.20, 0.16, 0.30, 0.04, 0);
		}

		// Inner wings and firewall close off the bay.
		double fw = this.model.firewallZ() + 0.01;
		this.b.part(Part.SHELL).inside(0, 0.6, fw - 3);
		this.b.patch(Mat.UNDERBODY, 4, 3, (u, v) -> new double[] {(s.width / 2 - 0.12) * (2 * u - 1), s.sill + (s.belt.at(fw) - 0.05 - s.sill) * v, fw});
	}

	private void extras() {
		CarSpec s = this.spec;
		// Door mirrors.
		double mz = this.shape.pillarA(0.12) - 0.12;
		double[] foot = this.shape.side(mz, 1);
		double scale = this.bed() ? 1.45 : 1;

		for (int k = 0; k < 2; k++) {
			double sg = k == 0 ? 1 : -1;
			this.b.part(k == 0 ? Part.DOOR_FL : Part.DOOR_FR);
			double cx = sg * (foot[0] + 0.105 * scale);
			double cy = foot[1] + 0.075 * scale;
			this.b.box(Mat.TRIM, sg * (foot[0] + 0.02), foot[1] + 0.03, mz, 0.12, 0.028, 0.05, 0.01, 0);
			this.b.inside(cx, cy, mz);
			double rx = 0.098 * scale;
			double ry = 0.064 * scale;
			this.b.patch(this.style == 3 ? Mat.TRIM : Mat.PAINT, 12, 6, (u, v) -> {
				double a = u * 2 * Math.PI;
				double r = Math.sin(v * Math.PI / 2);
				double c = Math.cos(a);
				double q = Math.sin(a);
				double sx = Math.signum(c) * Math.pow(Math.abs(c), 0.7);
				double sy = Math.signum(q) * Math.pow(Math.abs(q), 0.7);
				return new double[] {cx + sx * rx * r, cy + sy * ry * r, mz - 0.03 + 0.10 * scale * Math.cos(v * Math.PI / 2)};
			});
			this.b.inside(cx, cy, mz + 1);
			this.b.patch(Mat.CHROME, 12, 1, (u, v) -> {
				double a = u * 2 * Math.PI;
				double c = Math.cos(a);
				double q = Math.sin(a);
				double sx = Math.signum(c) * Math.pow(Math.abs(c), 0.7);
				double sy = Math.signum(q) * Math.pow(Math.abs(q), 0.7);
				return new double[] {cx + sx * rx * 0.93 * v, cy + sy * ry * 0.93 * v, mz - 0.031};
			});
		}

		// Wipers at rest along the foot of the windscreen.
		for (int k = 0; k < 2; k++) {
			double x = k == 0 ? 0.42 : -0.12;
			double r0 = x / (s.width / 2);
			double[] a = this.shape.screen(true, r0, 0.035);
			double[] c = this.shape.screen(true, r0 - 0.52, 0.10);
			a[2] += 0.012;
			a[1] += 0.008;
			c[2] += 0.012;
			c[1] += 0.008;
			this.b.part(Part.SHELL);
			this.tube(Mat.TRIM, a, c, 0.007);
		}

		if (this.style == 1) {
			this.wing(0.025, 0.86, 0.11, Mat.PAINT, 0.99);
		} else if (this.style == 4) {
			this.wing(0.17, 0.90, 0.24, Mat.CARBON, 0.90);
		} else if (s.rear == CarSpec.Rear.HATCH) {
			// Roof spoiler over the rear window.
			this.b.part(Part.TRUNK).inside(0, 0.6, s.cTop);
			this.b.patch(Mat.TRIM, 14, 3, (u, v) -> {
				double[] p = this.shape.screen(false, 0.90 * (2 * u - 1), 0.965);
				return new double[] {p[0], p[1] + 0.022 - 0.012 * v, p[2] - 0.17 * v};
			});
		}

		if (this.style == 1) {
			// Hood scoop and racing stripes.
			this.b.part(Part.HOOD);
			double[] c = this.shape.deck(true, 0, 0.44);
			this.b.box(Mat.TRIM, 0, c[1] + 0.012, c[2], 0.42, 0.045, 0.40, 0.03, -0.03);
		}

		if (this.style == 4) {
			// Side intakes ahead of the rear wheels.
			this.b.inside(0, 0.5, -0.4);
			this.b.uv(Atlas.HONEYCOMB);
			double zi = this.model.doorSpan(true)[1] - 0.05;
			this.b.mirrored(Mat.GRILLE, 6, 6, (u, v) -> {
				double z = zi - (0.05 + 0.28 * u) * (0.55 + 0.45 * v);
				double[] p = this.shape.side(z, 0.42 + 0.36 * v);
				p[0] += 0.004;
				return p;
			}, Part.SHELL, Part.SHELL);
		}

		if (this.bed()) {
			// Side steps and mud flaps.
			double z0 = this.model.firewallZ() - 0.05;
			double z1 = this.model.bulkheadZ() + 0.10;

			for (int k = -1; k <= 1; k += 2) {
				this.b.part(Part.SHELL).box(Mat.METAL, k * (s.width / 2 - 0.03), s.sill - 0.05, (z0 + z1) / 2, 0.13, 0.05, z0 - z1, 0.02, 0);
				this.b.box(Mat.RUBBER, k * s.wheelX(false), s.sill - 0.02, s.rearAxle() - s.archR() - 0.03, 0.28, 0.32, 0.012, 0, 0);
			}
		}

		// Aerial.
		double[] top = this.shape.roof(0, 0.90);
		this.b.part(Part.SHELL).box(Mat.TRIM, 0, top[1] + 0.022, top[2], 0.035, 0.05, 0.13, 0.015, 0.2);
	}

	private void wing(double lift, double span, double chord, Mat m, double w) {
		double[] c = this.shape.deck(false, 0, w);
		double half = this.shape.half(c[2]) * span;
		this.b.part(Part.TRUNK).inside(0, c[1] + lift, c[2]);
		this.b.patch(m, 18, 8, (u, v) -> {
			// An aerofoil section wrapped around once.
			double a = v * 2 * Math.PI;
			double k = 2 * u - 1;
			double z = Math.cos(a) * chord / 2;
			double y = Math.sin(a) * 0.014 + (z < 0 ? -z * 0.22 : 0);
			return new double[] {half * k, c[1] + lift + y - 0.015 * k * k * (lift > 0.1 ? 0 : 1), c[2] + z + 0.06 * k * k};
		});

		for (int s = -1; s <= 1; s += 2) {
			if (lift > 0.1) {
				this.b.box(m, s * half * 0.62, c[1] + lift / 2, c[2] + 0.02, 0.014, lift, 0.12, 0.004, 0);
				this.b.box(m, s * half, c[1] + lift + 0.01, c[2] + 0.06, 0.012, 0.10, chord + 0.04, 0.004, 0);
			}
		}
	}

	/** Spinning part of a wheel: tyre, rim, spokes and brake disc. +x is the outside. */
	private Mesh wheel(boolean front) {
		MeshBuilder w = new MeshBuilder();
		CarSpec s = this.spec;
		double r = front ? s.wheelRadiusF : s.wheelRadiusR;
		double h = (front ? s.wheelWidthF : s.wheelWidthR) / 2;
		double rim = r * switch (this.style) {
			case 0 -> 0.68;
			case 1 -> 0.72;
			case 2 -> 0.60;
			case 3 -> 0.68;
			default -> 0.77;
		};
		boolean offroad = this.style == 2;
		w.uv(offroad ? Atlas.TYRE_OFFROAD : Atlas.TYRE);
		double sh = offroad ? 0.95 : 0.965;
		w.lathe(Mat.RUBBER, 40, h * 0.80, rim, h * 0.94, rim + (r - rim) * 0.12, h * 1.02, rim + (r - rim) * 0.50, h * 0.97, r * sh * 0.985, h * 0.86, r * 0.992, h * 0.5, r, 0, r,
				-h * 0.5, r, -h * 0.86, r * 0.992, -h * 0.97, r * sh * 0.985, -h * 1.02, rim + (r - rim) * 0.50, -h * 0.94, rim + (r - rim) * 0.12, -h * 0.80, rim);
		Mat metal = this.style == 1 ? Mat.TRIM : Mat.ALLOY;
		// Lip and barrel.
		w.lathe(metal, 40, h * 0.62, rim * 0.93, h * 0.84, rim * 0.955, h * 0.86, rim * 0.985, h * 0.80, rim * 1.005);
		w.lathe(Mat.METAL, 32, -h * 0.80, rim * 1.0, -h * 0.70, rim * 0.93, h * 0.2, rim * 0.90, h * 0.62, rim * 0.93);
		double face = h * 0.60;
		double hub = rim * 0.20;
		int spokes = switch (this.style) {
			case 0 -> 10;
			case 1 -> 5;
			case 2 -> 6;
			case 3 -> 7;
			default -> 5;
		};
		boolean twin = this.style == 1 || this.style == 4;
		double wide = switch (this.style) {
			case 0 -> 0.030;
			case 1 -> 0.032;
			case 2 -> 0.066;
			case 3 -> 0.040;
			default -> 0.022;
		};

		for (int i = 0; i < spokes; i++) {
			double base = 2 * Math.PI * i / spokes;

			if (twin) {
				this.spoke(w, metal, base - 0.05, base - 0.21, hub, rim * 0.95, face, wide);
				this.spoke(w, metal, base + 0.05, base + 0.21, hub, rim * 0.95, face, wide);
			} else {
				this.spoke(w, metal, base, base, hub, rim * 0.95, face, wide);
			}
		}

		// Centre cap and wheel nuts.
		w.lathe(metal, 20, face - 0.045, hub * 1.35, face - 0.010, hub * 1.30, face + 0.004, hub * 1.05, face + 0.008, hub * 0.62);
		w.lathe(this.style == 2 ? Mat.CHROME : Mat.TRIM, 16, face + 0.006, hub * 0.62, face + 0.014, hub * 0.55, face + 0.016, 0.0001);

		for (int i = 0; i < 5; i++) {
			double a = 2 * Math.PI * (i + 0.5) / 5;
			w.box(Mat.CHROME, face + 0.004, Math.cos(a) * hub * 0.95, Math.sin(a) * hub * 0.95, 0.014, 0.016, 0.016, 0.003, 0);
		}

		double disc = rim * 0.80;
		w.lathe(Mat.DISC, 28, h * 0.10, hub, h * 0.10, disc, h * 0.10 - 0.022, disc, h * 0.10 - 0.022, hub);
		return w.build();
	}

	private void spoke(MeshBuilder w, Mat m, double a0, double a1, double r0, double r1, double face, double width) {
		int base = w.vertexCount;
		int n = 5;

		for (int i = 0; i <= n; i++) {
			double t = (double) i / n;
			double a = a0 + (a1 - a0) * t;
			double r = r0 + (r1 - r0) * t;
			// Spokes dish inwards at the hub and flare where they meet the rim.
			double x = face + 0.012 * Math.sin(Math.PI * t) - (1 - t) * 0.012 + t * t * 0.012;
			double hw = width / 2 * (0.95 + 0.45 * (2 * t - 1) * (2 * t - 1));
			double cy = Math.cos(a);
			double cz = Math.sin(a);
			double[][] section = {{-0.05, -hw * 0.8}, {-0.008, -hw}, {0, -hw * 0.62}, {0, hw * 0.62}, {-0.008, hw}, {-0.05, hw * 0.8}};

			for (double[] q : section) {
				w.vertex(x + q[0], r * cy - q[1] * cz, r * cz + q[1] * cy, r, q[1]);
			}
		}

		for (int i = 0; i < n; i++) {
			for (int k = 0; k < 5; k++) {
				int a = base + i * 6 + k;
				w.quad(a, a + 6, a + 7, a + 1, m);
			}
		}
	}

	/** Non-rotating brake caliper and upright. */
	private Mesh hub(boolean front) {
		MeshBuilder w = new MeshBuilder();
		CarSpec s = this.spec;
		double r = front ? s.wheelRadiusF : s.wheelRadiusR;
		double h = (front ? s.wheelWidthF : s.wheelWidthR) / 2;
		double rim = r * 0.68;
		Mat m = this.style == 1 || this.style == 4 ? Mat.CALIPER : Mat.METAL;
		w.box(m, h * 0.10 - 0.011, 0.02, (front ? -1 : 1) * rim * 0.66, 0.085, rim * 0.55, rim * 0.28, 0.02, 0);
		w.box(Mat.METAL, -h * 0.55, 0, 0, h * 0.7, 0.09, 0.09, 0.02, 0);
		return w.build();
	}

	/** Steering wheel facing +z in its own space, centred on the origin. */
	private Mesh steering() {
		MeshBuilder w = new MeshBuilder();
		double r = 0.185;
		double t = 0.016;
		w.inside(0, 0, 0);
		int base = w.vertexCount;
		int seg = 32;

		for (int i = 0; i <= seg; i++) {
			double a = 2 * Math.PI * i / seg;

			for (int j = 0; j <= 8; j++) {
				double q = 2 * Math.PI * j / 8;
				double flat = this.style == 4 && Math.sin(a) < -0.72 ? -0.72 / Math.sin(a) : 1;
				double rr = r * flat + t * Math.cos(q);
				w.vertex(rr * Math.cos(a), rr * Math.sin(a), t * Math.sin(q), a, q * t);
			}
		}

		for (int i = 0; i < seg; i++) {
			for (int j = 0; j < 8; j++) {
				int a = base + i * 9 + j;
				w.quad(a, a + 9, a + 10, a + 1, Mat.LEATHER);
			}
		}

		w.box(Mat.TRIM, 0, -0.01, 0.015, 0.13, 0.11, 0.045, 0.025, 0);
		w.box(Mat.TRIM, 0.11, 0.0, 0.012, 0.13, 0.035, 0.016, 0.006, 0);
		w.box(Mat.TRIM, -0.11, 0.0, 0.012, 0.13, 0.035, 0.016, 0.006, 0);
		w.box(Mat.TRIM, 0, -0.11, 0.012, 0.045, 0.12, 0.016, 0.006, 0);
		w.box(Mat.CHROME, 0, -0.005, -0.012, 0.035, 0.022, 0.006, 0.002, 0);
		return w.build();
	}
}
