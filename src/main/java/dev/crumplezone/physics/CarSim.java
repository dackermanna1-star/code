package dev.crumplezone.physics;

import dev.crumplezone.car.CarModel;
import dev.crumplezone.car.CarSpec;

/** One simulated car: its soft body, running gear, controls and mechanical damage. */
public final class CarSim {
	public final CarModel model;
	public final SoftBody body;
	public final Wheel[] wheels = new Wheel[4];
	public final Drivetrain drivetrain;
	public final Controls controls = new Controls();
	/** Whatever represents this car in the game. */
	public Object owner;
	private final double[] wheelOmega = new double[4];
	private final double[] steerOffset = new double[4];

	// Cabin frame, refreshed every tick and every few steps: origin and unit axes.
	public double x, y, z;
	public double leftX, leftY, leftZ, upX, upY, upZ, fwdX, fwdY, fwdZ;
	public double velX, velY, velZ;
	/** Signed speed along the car's nose, in m/s. */
	public double speed;
	/** Current road-wheel angle in radians, positive to the left. */
	public double steer;
	public double brakePedal, handbrake;
	private double tractionCut = 1;

	public double fuelLeak;
	public double fire;
	public boolean submerged;
	/** Largest change of cabin velocity over any 50 ms, which is what hurts the people inside. */
	public double jolt;
	/** Total plastic work, a proxy for the repair bill. */
	public double damage;
	public double restTime;
	private double prevVelX, prevVelY, prevVelZ;
	private double joltTime;

	public CarSim(CarModel model) {
		this.model = model;
		this.body = new SoftBody(model.structure);
		this.drivetrain = new Drivetrain(model.spec);

		for (int i = 0; i < 4; i++) {
			this.wheels[i] = new Wheel(model.wheels[i], i < 2 ? model.spec.grip : model.spec.gripRear);
		}

		this.updateFrame();
	}

	/** Puts the car down at a point on the ground, facing a Minecraft yaw given in radians. */
	public void place(double x, double y, double z, double yaw) {
		this.body.place(x, y, z, yaw);

		for (Wheel w : this.wheels) {
			w.omega = 0;
			w.locate(this.body);
		}

		this.updateFrame();
		this.prevVelX = this.prevVelY = this.prevVelZ = 0;
		this.restTime = 0;
	}

	/** Makes the car factory-fresh without moving it. */
	public void repair() {
		this.updateFrame();
		double yaw = Math.atan2(-this.fwdX, this.fwdZ);
		this.body.restoreShape();

		for (Wheel w : this.wheels) {
			w.repair();
			this.drivetrain.connected[w.mount.index] = true;
		}

		this.drivetrain.health = 1;
		this.drivetrain.coolant = 1;
		this.drivetrain.temperature = Math.min(this.drivetrain.temperature, 85);
		this.fuelLeak = 0;
		this.fire = 0;
		this.damage = 0;
		double back = this.model.frameZ;
		this.place(this.x + Math.sin(yaw) * back, this.y - this.model.frameY + 0.12, this.z - Math.cos(yaw) * back, yaw);
	}

	/** Sets the car back on its wheels where it is, bent as it may be. */
	public void upright() {
		this.updateFrame();
		SoftBody b = this.body;
		double lx = this.fwdZ;
		double lz = -this.fwdX;
		double l = Math.sqrt(lx * lx + lz * lz);

		if (l < 0.05) {
			// Standing on its nose: there is no heading to keep, so fall towards the roof.
			lx = this.upZ;
			lz = -this.upX;
			l = Math.sqrt(lx * lx + lz * lz) + 1e-9;
		}

		lx /= l;
		lz /= l;

		for (int i = 0; i < b.n; i++) {
			if (b.frozen[i]) {
				continue;
			}

			double dx = b.px[i] - this.x;
			double dy = b.py[i] - this.y;
			double dz = b.pz[i] - this.z;
			double a = dx * this.leftX + dy * this.leftY + dz * this.leftZ;
			double u = dx * this.upX + dy * this.upY + dz * this.upZ;
			double f = dx * this.fwdX + dy * this.fwdY + dz * this.fwdZ;
			b.px[i] = this.x + lx * a - lz * f;
			b.py[i] = this.y + u;
			b.pz[i] = this.z + lz * a + lx * f;
			b.vx[i] = b.vy[i] = b.vz[i] = 0;
		}

		// Rolling over needs headroom above whatever the car was lying on.
		b.translate(0, 0.6, 0);

		for (Wheel w : this.wheels) {
			w.omega = 0;
			w.locate(b);
		}

		this.updateFrame();
		this.prevVelX = this.prevVelY = this.prevVelZ = 0;
		this.restTime = 0;
	}

	/** Shock wave: every node is thrown away from a point, less so with distance. */
	public void blast(double x, double y, double z, double strength) {
		SoftBody b = this.body;

		for (int i = 0; i < b.n; i++) {
			if (b.frozen[i]) {
				continue;
			}

			double dx = b.px[i] - x;
			double dy = b.py[i] - y;
			double dz = b.pz[i] - z;
			double d2 = dx * dx + dy * dy + dz * dz;
			double dv = Math.min(45, strength / (0.8 + d2)) / (Math.sqrt(d2) + 0.2);
			b.vx[i] += dx * dv;
			b.vy[i] += dy * dv + Math.abs(dv) * 0.35;
			b.vz[i] += dz * dv;
		}

		this.restTime = 0;
	}

	/** Adds the same velocity to every node. */
	public void addVelocity(double x, double y, double z) {
		SoftBody b = this.body;

		for (int i = 0; i < b.n; i++) {
			b.vx[i] += x;
			b.vy[i] += y;
			b.vz[i] += z;
		}

		this.restTime = 0;
	}

	/** Hits the bodywork at a point with an impulse shared by the nodes near it. */
	public void strike(double x, double y, double z, double jx, double jy, double jz) {
		SoftBody b = this.body;
		double sum = 0;

		for (int pass = 0; pass < 2; pass++) {
			for (int i = 0; i < b.n; i++) {
				double dx = b.px[i] - x;
				double dy = b.py[i] - y;
				double dz = b.pz[i] - z;
				double w = Math.max(0, 1 - (dx * dx + dy * dy + dz * dz) / 0.36);

				if (w > 0) {
					if (pass == 0) {
						sum += w;
					} else {
						b.push(i, w / sum, jx, jy, jz);
					}
				}
			}
		}

		this.restTime = 0;
	}

	public void wake() {
		this.restTime = 0;
	}

	/** Parks pieces that the car has left behind, and picks them up again if it comes back. */
	public void freezeStragglers() {
		SoftBody b = this.body;

		for (int i = 0; i < b.n; i++) {
			double dx = b.px[i] - this.x;
			double dy = b.py[i] - this.y;
			double dz = b.pz[i] - this.z;
			double d2 = dx * dx + dy * dy + dz * dz;
			b.frozen[i] = d2 > (b.frozen[i] ? 100 : 144);
		}
	}

	/** Gives every node the same velocity. */
	public void setVelocity(double vx, double vy, double vz) {
		java.util.Arrays.fill(this.body.vx, vx);
		java.util.Arrays.fill(this.body.vy, vy);
		java.util.Arrays.fill(this.body.vz, vz);
		double along = vx * this.fwdX + vy * this.fwdY + vz * this.fwdZ;

		for (Wheel w : this.wheels) {
			w.omega = along / w.radius();
		}

		this.prevVelX = vx;
		this.prevVelY = vy;
		this.prevVelZ = vz;
		this.restTime = 0;
	}

	public void updateFrame() {
		int[] f = this.model.frame;
		SoftBody b = this.body;
		int fl = f[0];
		int fr = f[1];
		int rl = f[2];
		int rr = f[3];
		this.x = (b.px[fl] + b.px[fr] + b.px[rl] + b.px[rr]) / 4;
		this.y = (b.py[fl] + b.py[fr] + b.py[rl] + b.py[rr]) / 4;
		this.z = (b.pz[fl] + b.pz[fr] + b.pz[rl] + b.pz[rr]) / 4;
		this.velX = (b.vx[fl] + b.vx[fr] + b.vx[rl] + b.vx[rr]) / 4;
		this.velY = (b.vy[fl] + b.vy[fr] + b.vy[rl] + b.vy[rr]) / 4;
		this.velZ = (b.vz[fl] + b.vz[fr] + b.vz[rl] + b.vz[rr]) / 4;
		double zx = b.px[fl] + b.px[fr] - b.px[rl] - b.px[rr];
		double zy = b.py[fl] + b.py[fr] - b.py[rl] - b.py[rr];
		double zz = b.pz[fl] + b.pz[fr] - b.pz[rl] - b.pz[rr];
		double inv = 1 / Math.sqrt(zx * zx + zy * zy + zz * zz + 1e-12);
		this.fwdX = zx * inv;
		this.fwdY = zy * inv;
		this.fwdZ = zz * inv;
		double lx = b.px[fl] - b.px[fr] + b.px[rl] - b.px[rr];
		double ly = b.py[fl] - b.py[fr] + b.py[rl] - b.py[rr];
		double lz = b.pz[fl] - b.pz[fr] + b.pz[rl] - b.pz[rr];
		double dot = lx * this.fwdX + ly * this.fwdY + lz * this.fwdZ;
		lx -= dot * this.fwdX;
		ly -= dot * this.fwdY;
		lz -= dot * this.fwdZ;
		inv = 1 / Math.sqrt(lx * lx + ly * ly + lz * lz + 1e-12);
		this.leftX = lx * inv;
		this.leftY = ly * inv;
		this.leftZ = lz * inv;
		this.upX = this.fwdY * this.leftZ - this.fwdZ * this.leftY;
		this.upY = this.fwdZ * this.leftX - this.fwdX * this.leftZ;
		this.upZ = this.fwdX * this.leftY - this.fwdY * this.leftX;
		this.speed = this.velX * this.fwdX + this.velY * this.fwdY + this.velZ * this.fwdZ;
	}

	/** World position of a point given in the car's rest-pose coordinates, following the cabin rigidly. */
	public double[] toWorld(double lx, double ly, double lz) {
		double a = lx - this.model.frameX;
		double b = ly - this.model.frameY;
		double c = lz - this.model.frameZ;
		return new double[] {this.x + this.leftX * a + this.upX * b + this.fwdX * c, this.y + this.leftY * a + this.upY * b + this.fwdY * c,
				this.z + this.leftZ * a + this.upZ * b + this.fwdZ * c};
	}

	/** Reads the controls and runs everything that only needs doing once per tick. */
	public void beginTick(double dt) {
		CarSpec s = this.model.spec;
		this.updateFrame();
		this.body.resetTickStats();
		Controls c = this.controls;
		Drivetrain d = this.drivetrain;
		double ground = Math.hypot(this.velX, this.velZ);
		double throttle = c.forward;
		double brake = c.backward;

		if (!c.manual) {
			if (d.gear < 0) {
				throttle = c.backward;
				brake = c.forward;

				if (c.forward > 0.05 && this.speed > -1.0) {
					d.shiftTo(1);
				}
			} else if (c.backward > 0.05 && this.speed < 1.0 && c.forward < 0.05) {
				d.shiftTo(-1);
			}

			boolean slipping = false;

			for (Wheel w : this.wheels) {
				slipping |= d.isDriven(w.mount.index) && w.grounded && w.slip > 0.5;
			}

			d.automatic(this.speed, throttle, dt, s.wheelRadiusR, slipping);
		}

		// Hold the car on its brakes when nobody is asking for anything and it has all but stopped.
		if (c.forward < 0.05 && c.backward < 0.05 && ground < 0.7 && !c.manual) {
			brake = Math.max(brake, 0.35);
		}

		d.throttle += (throttle - d.throttle) * Math.min(1, dt * 14);
		this.brakePedal += (brake - this.brakePedal) * Math.min(1, dt * 16);
		this.handbrake = c.handbrake ? 1 : 0;

		// Steering lock narrows with speed to roughly what the tyres can use, but never below what a slide needs.
		double lateral = this.velX * this.leftX + this.velY * this.leftY + this.velZ * this.leftZ;
		double limit = s.maxSteer;

		if (this.speed > 4) {
			double useful = Math.atan(s.wheelbase * 9.5 * s.grip / (this.speed * this.speed)) + 0.085;
			double sliding = Math.abs(Math.atan2(lateral, this.speed));
			limit = Math.min(limit, useful + sliding * 1.05);
		}

		double target = c.steer * limit;

		if (c.assists && this.speed > 5 && Math.abs(lateral) > 0.8) {
			// Let the wheels fall into the direction of travel, as caster does with loose hands.
			double slide = Math.atan2(lateral, this.speed);
			double self = Math.abs(c.steer) < 0.05 ? 0.75 : 0.30;
			target = Math.max(-s.maxSteer, Math.min(s.maxSteer, target + slide * self));
		}

		double rate = (Math.abs(target) < Math.abs(this.steer) ? 5.0 : 3.2) * dt / (1 + Math.max(0, this.speed) / 45);
		this.steer += Math.max(-rate, Math.min(rate, target - this.steer));
		this.aimWheels();
		d.updateHeat(this.speed, dt);

		// Wheels that have come away take their driveshafts and brake lines with them.
		for (Wheel w : this.wheels) {
			d.connected[w.mount.index] = !w.detached;
		}
	}

	/** Converts the steering angle to tie-rod lengths, with the inside wheel turned further than the outside one. */
	private void aimWheels() {
		CarSpec s = this.model.spec;

		for (int i = 0; i < 2; i++) {
			double angle = this.steer;

			if (Math.abs(this.steer) > 1e-4) {
				double turn = s.wheelbase / Math.tan(this.steer);
				double pure = Math.atan(s.wheelbase / (turn - this.model.wheels[i].x));

				if (Math.signum(pure) == Math.signum(this.steer)) {
					angle = this.steer + (pure - this.steer) * 0.7;
				}
			}

			this.steerOffset[i] = this.model.tieLength(i, angle) - this.model.wheels[i].tie.rest;
		}
	}

	/** Forces and velocity update for one step. */
	public void stepVelocity(VoxelGrid grid, double dt) {
		SoftBody b = this.body;
		CarSpec s = this.model.spec;
		b.computeBeamForces();
		double rollF = s.arbF * (this.wheels[0].compression - this.wheels[1].compression);
		double rollR = s.arbR * (this.wheels[2].compression - this.wheels[3].compression);
		boolean front = !this.wheels[0].linkBroken[5] && !this.wheels[1].linkBroken[5];
		boolean rear = !this.wheels[2].linkBroken[5] && !this.wheels[3].linkBroken[5];

		for (int i = 0; i < 4; i++) {
			double roll = i < 2 ? front ? rollF : 0 : rear ? rollR : 0;
			this.wheels[i].suspension(b, this.steerOffset[i], i % 2 == 0 ? roll : -roll);
			this.wheelOmega[i] = this.wheels[i].omega;
		}

		this.assist(dt);
		this.drivetrain.step(dt, this.wheelOmega, this.tractionCut, this.handbrake > 0 && s.frontSplit < 1);

		for (int i = 0; i < 4; i++) {
			this.wheels[i].roll(b, grid, dt, this.drivetrain.torque[i]);
		}

		this.aerodynamics();
		b.integrateVelocity(dt);
	}

	/** Anti-lock brakes and traction control. */
	private void assist(double dt) {
		CarSpec s = this.model.spec;
		double worst = 0;
		double speed = Math.abs(this.speed);

		for (int i = 0; i < 4; i++) {
			Wheel w = this.wheels[i];
			boolean front = i < 2;
			double torque = this.brakePedal * s.brakeTorque * (front ? s.brakeBias : 1 - s.brakeBias);

			if (this.controls.assists && speed > 3 && w.grounded) {
				double ratio = (speed - Math.abs(w.omega) * w.radius()) / speed;
				torque *= Math.max(0.05, Math.min(1, 1 - (ratio - 0.10) * 9));
			}

			if (!front) {
				torque += this.handbrake * s.handbrakeTorque / 2;
			}

			w.brake = w.detached ? 0 : torque;

			if (this.drivetrain.isDriven(i) && w.grounded) {
				worst = Math.max(worst, (Math.abs(w.omega) * w.radius() - speed) / Math.max(speed, 4));
			}
		}

		double wanted = this.controls.assists && this.handbrake == 0 ? Math.max(0.08, Math.min(1, 1 - (worst - 0.13) * 4.5)) : 1;
		this.tractionCut += (wanted - this.tractionCut) * Math.min(1, dt * 60);
	}

	private void aerodynamics() {
		SoftBody b = this.body;
		CarSpec s = this.model.spec;
		double v = Math.sqrt(this.velX * this.velX + this.velY * this.velY + this.velZ * this.velZ);

		if (v < 1) {
			return;
		}

		double drag = 0.5 * 1.2 * s.dragArea * v;
		double down = 0.5 * 1.2 * s.downforceArea * this.speed * Math.abs(this.speed);
		double k = 1 / this.model.structure.totalMass;
		double[] m = this.model.structure.mass;
		double fx = (-drag * this.velX - down * this.upX) * k;
		double fy = (-drag * this.velY - down * this.upY) * k;
		double fz = (-drag * this.velZ - down * this.upZ) * k;

		for (int i = 0; i < b.n; i++) {
			b.fx[i] += fx * m[i];
			b.fy[i] += fy * m[i];
			b.fz[i] += fz * m[i];
		}
	}

	/** Water: buoyancy that fades as the cabin floods, and heavy drag. */
	public void buoyancy(VoxelGrid grid, double dt) {
		if (!grid.hasFluid) {
			this.submerged = false;
			return;
		}

		SoftBody b = this.body;
		int wet = 0;

		for (int i = 0; i < b.n; i++) {
			if (grid.isFluid(b.px[i], b.py[i], b.pz[i])) {
				wet++;
				double k = Math.max(0, 1 - 2.2 * dt);
				b.vx[i] *= k;
				b.vz[i] *= k;
				b.vy[i] = b.vy[i] * k + SoftBody.GRAVITY * 0.86 * dt;
			}
		}

		this.submerged = wet > b.n * 0.55;

		if (wet > b.n * 0.62 && this.drivetrain.running) {
			this.drivetrain.stop();
			this.drivetrain.health = Math.min(this.drivetrain.health, 0.35);
		}
	}

	/** Mechanical consequences of the tick just simulated. */
	public void endTick(double dt) {
		this.updateFrame();
		SoftBody b = this.body;
		this.joltTime += dt;
		this.jolt = 0;

		// Always judged over a twentieth of a second of simulated time, however slowly that passes.
		if (this.joltTime > 0.0499) {
			double dx = this.velX - this.prevVelX;
			double dy = this.velY - this.prevVelY;
			double dz = this.velZ - this.prevVelZ;
			this.jolt = Math.sqrt(dx * dx + dy * dy + dz * dz);
			this.prevVelX = this.velX;
			this.prevVelY = this.velY;
			this.prevVelZ = this.velZ;
			this.joltTime = 0;
		}

		this.damage += b.plasticWork;

		if (b.plasticWork > 500) {
			this.assessDamage();
		}

		if (this.drivetrain.coolant < 0.98 && this.drivetrain.coolant > 0) {
			this.drivetrain.coolant = Math.max(0, this.drivetrain.coolant - (1 - this.drivetrain.coolant) * 0.05 * dt - 0.004 * dt);
		}

		double motion = Math.abs(this.velX) + Math.abs(this.velY) + Math.abs(this.velZ);
		double spin = 0;

		for (Wheel w : this.wheels) {
			spin = Math.max(spin, Math.abs(w.omega) * w.radius());
		}

		boolean idle = motion < 0.06 && spin < 0.08 && b.plasticWork < 1 && this.controls.forward < 0.02 && this.controls.backward < 0.02
				&& Math.abs(this.controls.steer) < 0.02 && Math.abs(this.steer) < 0.01;

		if (idle) {
			// Loose pieces must have settled too before the solver may sleep.
			for (int i = 0; i < b.n; i += 3) {
				if (Math.abs(b.vx[i]) + Math.abs(b.vy[i]) + Math.abs(b.vz[i]) > 0.15) {
					idle = false;
					break;
				}
			}
		}

		this.restTime = idle ? this.restTime + dt : 0;
	}

	public boolean asleep() {
		return this.restTime > 1.0;
	}

	private double strain(int a, int b) {
		SoftBody s = this.body;
		double dx = s.px[a] - s.px[b];
		double dy = s.py[a] - s.py[b];
		double dz = s.pz[a] - s.pz[b];
		double rest = this.model.structure.distance(a, b);
		return Math.abs(Math.sqrt(dx * dx + dy * dy + dz * dz) - rest) / rest;
	}

	private void assessDamage() {
		int[] e = this.model.engineNodes;
		int[] r = this.model.radiatorNodes;
		int[] t = this.model.tankNodes;
		Drivetrain d = this.drivetrain;
		double radiator = Math.max(this.strain(r[0], r[2]), Math.max(this.strain(r[1], r[3]), Math.max(this.strain(r[0], r[1]), this.strain(r[2], r[3]))));

		if (!this.model.spec.midEngine) {
			// A radiator pushed back into the engine leaks however square it still looks.
			radiator = Math.max(radiator, (Math.max(this.strain(r[2], e[0]), this.strain(r[3], e[1])) - 0.12) * 0.9);
		}

		if (radiator > 0.10) {
			d.coolant = Math.min(d.coolant, Math.max(0, 0.97 - (radiator - 0.10) * 3));
		}

		if (this.jolt > 9) {
			double moved = 0;

			for (int i = 0; i < 4; i++) {
				moved = Math.max(moved, this.strain(e[i], this.model.frame[i % 2]));
			}

			if (moved > 0.12) {
				d.health = Math.max(0, d.health - (moved - 0.12) * 1.6);
			}
		}

		double tank = Math.max(Math.max(this.strain(t[0], t[2]), this.strain(t[1], t[3])), Math.max(this.strain(t[0], t[3]), this.strain(t[1], t[2])));

		if (tank > 0.14) {
			this.fuelLeak = Math.max(this.fuelLeak, Math.min(1, (tank - 0.14) * 4));
		}
	}
}
