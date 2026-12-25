package dev.crumplezone.physics;

import dev.crumplezone.vehicle.VehicleSpec;

/** Engine, clutch, gearbox, differentials, brakes, steering and the systems that fail when you crash. */
public final class Powertrain {
	private static final double RPM = 60 / (2 * Math.PI);

	private final VehicleSpec spec;
	private final SoftBody body;

	public boolean running;
	public boolean dead;
	/** Crankshaft speed, rad/s. */
	public double omega;
	/** -1 reverse, 0 neutral, 1.. forward. */
	public int gear = 1;
	private double shiftTimer;
	private int shiftTo;
	private double sinceShift;
	public double throttle;
	private double cut;
	public double steer;
	public double steerAngle;
	public double speed;
	public double lateral;
	private double yawRate;
	private double crank;

	/** 1 healthy .. 0 scrap. */
	public double engineHealth = 1;
	public double coolant = 1;
	/** Degrees Celsius. */
	public double temperature = 70;
	public double fuelLeak;
	public double fire;
	public double load;
	public boolean backfire;
	public double wheelspin;
	private boolean abs;

	private final double[] drive;
	private final double[] pose = new double[12];

	public Powertrain(VehicleSpec spec, SoftBody body) {
		this.spec = spec;
		this.body = body;
		this.drive = new double[body.wheels.length];
	}

	public void reset() {
		dead = false;
		engineHealth = 1;
		coolant = 1;
		temperature = 70;
		fuelLeak = 0;
		fire = 0;
		omega = running ? spec.idleRpm / RPM : 0;
		gear = 1;
		shiftTimer = 0;
	}

	public double rpm() {
		return omega * RPM;
	}

	public void start() {
		if (!dead && !running && body.flood < 0.5) {
			running = true;
			crank = 0.45;
		}
	}

	public void stop() {
		running = false;
	}

	void beginTick() {
		backfire = false;
		if (body.isDebris()) {
			dead = true;
			running = false;
			return;
		}
		Pose.of(body, pose);
		double[] v = body.velocity();
		speed = v[0] * pose[9] + v[1] * pose[10] + v[2] * pose[11];
		lateral = v[0] * pose[3] + v[1] * pose[4] + v[2] * pose[5];
		int[] f = body.lattice.refFront;
		int[] r = body.lattice.refRear;
		double lf = 0;
		double lr = 0;
		for (int i : f) {
			lf += (body.vx[i] * pose[3] + body.vy[i] * pose[4] + body.vz[i] * pose[5]) / f.length;
		}
		for (int i : r) {
			lr += (body.vx[i] * pose[3] + body.vy[i] * pose[4] + body.vz[i] * pose[5]) / r.length;
		}
		yawRate = (lf - lr) / spec.wheelbase();
		systems();
		gearbox();
	}

	/** Slow-moving damage: leaks, overheating, seizure. Runs once per tick. */
	private void systems() {
		double nose = body.strain(body.lattice.radiatorBeams);
		if (nose > 0.10) {
			coolant = Math.max(0, coolant - Math.min(0.02, (nose - 0.10) * 0.03));
		}
		double tank = body.strain(body.lattice.tankBeams);
		if (tank > 0.16) {
			fuelLeak = Math.min(1, Math.max(fuelLeak, (tank - 0.16) * 3));
		}
		double heat = running ? 0.02 + 0.25 * load : 0;
		double target = 90 + (1 - coolant) * (running ? 90 : 0);
		if (temperature < target) {
			temperature += heat * (temperature < 88 ? 3 : 1) * (0.3 + (1 - coolant)) + (running ? 0.03 : 0);
		} else {
			temperature -= 0.06;
		}
		temperature = Math.max(20, temperature);
		if (temperature > 122) {
			engineHealth = Math.max(0, engineHealth - (temperature - 122) * 0.00012);
		}
		if (body.flood > 0.55) {
			running = false;
		}
		if (engineHealth <= 0.02 && !dead) {
			dead = true;
			running = false;
		}
	}

	/** Shock to the engine block, measured in g. */
	public void shock(double g) {
		if (g > 40) {
			engineHealth = Math.max(0, engineHealth - (g - 40) * 0.0035);
			if (g > 55 && running) {
				running = false;
			}
		}
	}

	public double ratio(int g) {
		if (g == 0) {
			return 0;
		}
		return (g < 0 ? -spec.reverse : spec.gears[g - 1]) * spec.finalDrive;
	}

	private void gearbox() {
		Controls c = body.controls;
		sinceShift += 0.05;
		if (shiftTimer > 0) {
			return;
		}
		double forward = c.throttle;
		double backward = c.brake;
		if (c.manual) {
			if (c.shiftRequest != 0) {
				int to = Math.max(-1, Math.min(spec.gears.length, gear + c.shiftRequest));
				c.shiftRequest = 0;
				if (to != gear && (to >= 0 || speed < 3)) {
					shift(to);
				}
			}
			return;
		}
		c.shiftRequest = 0;
		if (gear >= 0 && backward > 0.1 && forward < 0.1 && speed < 0.8) {
			shift(-1);
			return;
		}
		if (gear < 0) {
			if (forward > 0.1 && speed > -1.0) {
				shift(1);
			}
			return;
		}
		if (gear == 0) {
			shift(1);
			return;
		}
		double r = rpm();
		double up = spec.redline * (0.42 + 0.53 * throttle);
		double down = spec.redline * (0.22 + 0.27 * throttle);
		double wheelRpm = Math.abs(speed) / spec.wheelRadius * RPM * ratio(gear);
		if (gear < spec.gears.length && r > up && wheelRpm > up * 0.72 && sinceShift > 0.35 && Math.abs(lateral) < 6) {
			shift(gear + 1);
		} else if (gear > 1 && sinceShift > 0.5) {
			double next = wheelRpm / ratio(gear) * ratio(gear - 1);
			if (wheelRpm < down && next < spec.redline * 0.9) {
				shift(gear - 1);
			}
		}
	}

	private void shift(int to) {
		shiftTo = to;
		shiftTimer = 0.16;
		sinceShift = 0;
		if (throttle > 0.8 && omega * RPM > spec.redline * 0.8 && to > gear) {
			backfire = true;
		}
	}

	void step(double dt) {
		Wheel[] w = body.wheels;
		Controls c = body.controls;
		boolean reversing = gear < 0 && !c.manual;
		double pedal = reversing ? c.brake : c.throttle;
		double brake = reversing ? c.throttle : c.brake;
		if (!c.occupied) {
			pedal = 0;
			brake = 0;
		}
		throttle += (pedal - throttle) * Math.min(1, dt * 14);

		steering(c, dt);

		// --- how fast are the driven wheels turning ---
		double front = 0;
		double rear = 0;
		int fc = 0;
		int rc = 0;
		for (Wheel q : w) {
			if (q.present && !q.detached) {
				if (q.mount.front) {
					front += q.spin;
					fc++;
				} else {
					rear += q.spin;
					rc++;
				}
			}
		}
		front = fc > 0 ? front / fc : 0;
		rear = rc > 0 ? rear / rc : 0;
		double split = switch (spec.drive) {
			case FWD -> 1.0;
			case RWD -> 0.0;
			case AWD -> spec.frontSplit;
		};
		if (fc == 0) {
			split = 0;
		} else if (rc == 0) {
			split = 1;
		}
		double shaft = front * split + rear * (1 - split);

		// --- gear change in progress ---
		double clutch = 1;
		if (shiftTimer > 0) {
			shiftTimer -= dt;
			clutch = 0;
			if (shiftTimer <= 0.06) {
				gear = shiftTo;
			}
		}
		double ratio = ratio(gear);

		// --- traction control ---
		double gas = throttle;
		double slip = Math.abs(shaft) * spec.wheelRadius - Math.abs(speed);
		wheelspin = Math.max(0, slip);
		if (c.assists && !c.handbrake) {
			double allowed = 1.0 + Math.abs(speed) * 0.09;
			double want = slip > allowed ? Math.max(0.12, 1 - (slip - allowed) * 0.5) : 1;
			if (spec.drive != VehicleSpec.Drive.FWD && Math.abs(speed) > 6) {
				double beta = Math.abs(lateral) / Math.abs(speed);
				if (beta > 0.16) {
					want = Math.min(want, Math.max(0.25, 1 - (beta - 0.16) * 4));
				}
			}
			cut += (want - cut) * Math.min(1, dt * 60);
			gas *= cut;
		} else {
			cut = 1;
		}

		// --- engine ---
		double rpm = omega * RPM;
		double torque = 0;
		load = 0;
		if (running) {
			if (crank > 0) {
				crank -= dt;
				torque = 60 * Math.max(0, 1 - rpm / spec.idleRpm);
			}
			double idle = Math.max(0, Math.min(0.35, (spec.idleRpm - rpm) * 0.0025));
			double open = Math.max(gas, idle);
			if (rpm > spec.redline) {
				open = 0;
			}
			double peak = spec.torque.at(rpm) * (0.25 + 0.75 * engineHealth);
			if (temperature > 125) {
				peak *= 0.7;
			}
			if (engineHealth < 0.45 && ((int) (rpm * 0.013) + (int) (omega * 3)) % 5 == 0) {
				peak *= 0.2;
			}
			torque += peak * open;
			load = open;
		}
		double maxTorque = spec.torque.at(spec.redline * 0.6);
		double friction = maxTorque * (0.045 + 0.10 * rpm / spec.redline);
		if (!running) {
			friction += maxTorque * 0.15;
		}

		// --- clutch ---
		double inShaft = shaft * ratio;
		double clutchTorque = 0;
		if (gear != 0 && clutch > 0) {
			double idleW = spec.idleRpm / RPM;
			double bite = running ? Math.max(0, Math.min(1, (omega - idleW * 1.02) / (idleW * 1.4))) : (Math.abs(inShaft) > 4 ? 0.35 : 0.2);
			// Pulling away: hold some revs and let the clutch slip, like a torque converter.
			if (running && inShaft > idleW * 1.6) {
				bite = 1;
			}
			double cap = maxTorque * 1.7 * bite;
			if (running && gas < 0.02 && Math.abs(speed) < 1.5) {
				cap *= 0.15;
			}
			clutchTorque = Math.max(-cap, Math.min(cap, (omega - inShaft) * maxTorque * 0.09));
		}
		omega += (torque - clutchTorque) / spec.engineInertia * dt;
		double drop = friction / spec.engineInertia * dt;
		omega = omega > drop ? omega - drop : 0;
		if (running && crank <= 0 && omega * RPM < spec.idleRpm * 0.35) {
			running = false;
		}

		// --- out to the wheels ---
		double out = clutchTorque * ratio * 0.92;
		java.util.Arrays.fill(drive, 0);
		axle(w, true, out * split, fc);
		axle(w, false, out * (1 - split), rc);
		if (spec.drive == VehicleSpec.Drive.AWD && fc > 0 && rc > 0) {
			double lock = Math.max(-900, Math.min(900, (front - rear) * 60));
			for (int i = 0; i < w.length; i++) {
				if (w[i].present && !w[i].detached) {
					drive[i] += w[i].mount.front ? -lock / fc : lock / rc;
				}
			}
		}

		// --- brakes ---
		boolean esc = c.assists && !c.handbrake && c.occupied && speed > 7;
		double wantYaw = speed * Math.tan(steerAngle) / (spec.wheelbase() * (1 + speed * speed / 520));
		double yawError = esc ? yawRate - wantYaw : 0;
		for (int i = 0; i < w.length; i++) {
			Wheel q = w[i];
			q.driveTorque = drive[i];
			double b = brake * q.mount.brake;
			if (c.assists && brake > 0 && Math.abs(speed) > 2.5 && q.present) {
				// ABS: bleed pressure while the wheel turns much slower than the road.
				double road = Math.abs(speed) / q.mount.radius;
				if (Math.abs(q.spin) < road * 0.84) {
					q.absRelease = Math.min(1, q.absRelease + dt * 60);
				} else {
					q.absRelease = Math.max(0, q.absRelease - dt * 25);
				}
				b *= 1 - 0.93 * q.absRelease;
			}
			if (esc && q.mount.front && Math.abs(yawError) > 0.18) {
				// Oversteer: drag the outside front wheel to straighten the car.
				if (yawError > 0 != q.mount.left) {
					b += Math.min(1, (Math.abs(yawError) - 0.18) * 1.6) * q.mount.brake * 0.35;
				}
			}
			if (c.handbrake) {
				b += q.mount.handbrake;
			}
			if (!c.occupied && !c.handbrake) {
				b += q.mount.handbrake * 0.6;
			}
			q.brakeTorque = b;
		}
	}

	private void axle(Wheel[] w, boolean front, double torque, int count) {
		if (count == 0) {
			return;
		}
		Wheel left = null;
		Wheel right = null;
		int li = -1;
		int ri = -1;
		for (int i = 0; i < w.length; i++) {
			if (w[i].mount.front == front && w[i].present && !w[i].detached) {
				if (w[i].mount.left) {
					left = w[i];
					li = i;
				} else {
					right = w[i];
					ri = i;
				}
			}
		}
		if (left == null || right == null) {
			// Half the axle is gone: an open differential mostly spins the bare stub.
			drive[left == null ? ri : li] += torque * 0.45;
			return;
		}
		double diff = left.spin - right.spin;
		double lock = spec.lsd * (90 * diff);
		double cap = spec.lsd * (120 + 0.7 * Math.abs(torque));
		lock = Math.max(-cap, Math.min(cap, lock));
		drive[li] += torque * 0.5 - lock;
		drive[ri] += torque * 0.5 + lock;
	}

	private void steering(Controls c, double dt) {
		double v = Math.abs(speed);
		double want = c.occupied ? c.steer : 0;
		double rate = (want == 0 || want * steer < 0 ? 5.5 : 3.2) / (1 + v * 0.018) * dt;
		steer += Math.max(-rate, Math.min(rate, want - steer));
		// Full lock at walking pace, just past peak grip at speed.
		double grip = Math.atan(spec.wheelbase() * spec.grip * 9.0 / Math.max(1, v * v));
		double max = Math.min(spec.maxSteer, grip + Math.toRadians(5.5));
		double angle = steer * max;
		if (v > 5 && speed > 0) {
			// Let the front wheels self-align into a slide, as a real caster angle does.
			double beta = Math.atan2(lateral, speed);
			double help = Math.max(-0.5, Math.min(0.5, beta)) * (c.assists ? 0.75 : 0.55);
			angle = Math.max(-spec.maxSteer, Math.min(spec.maxSteer, angle + help));
		}
		steerAngle += (angle - steerAngle) * Math.min(1, dt * 22);
	}
}
