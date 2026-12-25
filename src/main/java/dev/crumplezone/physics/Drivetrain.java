package dev.crumplezone.physics;

import dev.crumplezone.car.CarSpec;

/** Engine, clutch, gearbox and differentials. Produces a torque for each wheel. */
public final class Drivetrain {
	private static final double RPM = 60 / (2 * Math.PI);

	private final CarSpec spec;
	/** Engine speed in rad/s. */
	public double omega;
	/** -1 reverse, 0 neutral, 1 and up forward. */
	public int gear = 1;
	public boolean running;
	public double throttle;
	public double boost;
	/** Seconds left of the current gear change. */
	public double shift;
	/** 1 is healthy, 0 is a paperweight. */
	public double health = 1;
	public double temperature = 25;
	public double coolant = 1;
	public double load;
	private double sinceShift;
	private double limiter;
	private double starter;
	public final double[] torque = new double[4];
	/** Whether each wheel is still connected to its shaft. */
	public final boolean[] connected = {true, true, true, true};

	public Drivetrain(CarSpec spec) {
		this.spec = spec;
	}

	public double rpm() {
		return this.omega * RPM;
	}

	public void start() {
		if (!this.running && this.health > 0.05) {
			this.running = true;
			this.starter = 0.7;
		}
	}

	public void stop() {
		this.running = false;
	}

	private double ratio(int gear) {
		if (gear == 0) {
			return 0;
		}

		return (gear < 0 ? -this.spec.reverse : this.spec.gears[gear - 1]) * this.spec.finalDrive;
	}

	public void shiftTo(int target) {
		if (target >= -1 && target <= this.spec.gears.length && target != this.gear) {
			this.gear = target;
			this.shift = this.spec.shiftTime;
			this.sinceShift = 0;
		}
	}

	/** Chooses gears; called once per game tick. speed is the forward speed in m/s. */
	public void automatic(double speed, double throttle, double dt, double drivenRadius, boolean slipping) {
		this.sinceShift += dt;

		if (this.gear < 1 || this.shift > 0) {
			return;
		}

		double wheel = Math.abs(speed) / drivenRadius;
		double top = this.spec.redline * 0.965;
		double up = this.spec.idle + (top - this.spec.idle) * (0.36 + 0.64 * throttle);
		double current = wheel * this.ratio(this.gear) * RPM;

		if (this.gear < this.spec.gears.length && this.sinceShift > 0.45 && !slipping
				&& (current > up || this.rpm() > top && current > top * 0.85)) {
			this.shiftTo(this.gear + 1);
			return;
		}

		if (this.gear > 1 && this.sinceShift > 0.35) {
			double lower = wheel * this.ratio(this.gear - 1) * RPM;
			double down = this.spec.idle + (top - this.spec.idle) * (0.16 + 0.56 * throttle);

			if (lower < Math.min(down, up * 0.86)) {
				this.shiftTo(this.gear - 1);
			}
		}
	}

	/** One solver step. wheelOmega holds the four wheel speeds; tractionCut scales the driver's throttle. */
	public void step(double dt, double[] wheelOmega, double tractionCut, boolean clutchIn) {
		CarSpec s = this.spec;
		this.shift = Math.max(0, this.shift - dt);
		double ratio = this.shift > 0 ? 0 : this.ratio(this.gear);
		double rpm = this.rpm();
		double throttle = this.throttle * tractionCut;

		if (this.shift > 0) {
			// Lift for upshifts, blip for downshifts.
			throttle *= 0.15;
		}

		if (rpm > s.redline) {
			this.limiter = 0.045;
		}

		this.limiter = Math.max(0, this.limiter - dt);

		if (this.limiter > 0) {
			throttle = 0;
		}

		double engine = 0;

		if (this.running) {
			double idle = clamp((s.idle * 1.05 - rpm) / (s.idle * 0.35), 0, 1) * 0.55;
			double open = Math.max(throttle, idle);
			double target = open * clamp((rpm - 1300) / 1800, 0, 1);
			this.boost += (target - this.boost) * dt / s.turboLag;
			double power = s.torque.at(rpm) * (1 + s.turboBoost * this.boost) * this.health;

			if (this.temperature > 125) {
				power *= clamp(1 - (this.temperature - 125) / 60, 0.25, 1);
			}

			engine = open * power;
			this.load = open;

			if (this.starter > 0) {
				this.starter -= dt;
				engine += 90;
			} else if (rpm < s.idle * 0.35) {
				this.running = false;
			}
		} else {
			this.load = 0;
			this.boost = 0;
		}

		// Internal friction and pumping losses.
		double drag = s.engineBrake * (0.35 + 0.65 * rpm / s.redline) * (1 - 0.7 * throttle) + (this.health < 0.3 ? 60 : 0);
		engine -= Math.min(drag, this.omega * s.engineInertia / dt);

		double driven = 0;
		double weight = 0;

		for (int i = 0; i < 4; i++) {
			double share = this.share(i);

			if (share > 0 && this.connected[i]) {
				driven += wheelOmega[i] * share;
				weight += share;
			}
		}

		double clutch = 0;

		if (ratio != 0 && weight > 0 && !clutchIn) {
			double gearbox = driven / weight * ratio;
			double inertia = 1.3 * (s.frontSplit > 0 && s.frontSplit < 1 ? 4 : 2) / (ratio * ratio);
			double lock = (this.omega - gearbox) / (dt * (1 / s.engineInertia + 1 / inertia));
			double peak = s.torque.at(s.redline * 0.6) * (1 + s.turboBoost) * 1.7;
			// The clutch bites progressively as the engine rises off idle, like a torque converter would.
			double bite = clamp((rpm - s.idle * 0.92) / (s.idle * 1.5), 0, 1);

			if (gearbox * RPM > s.idle * 1.05) {
				bite = 1;
			}

			double capacity = peak * Math.max(bite, this.running ? 0.03 : 0.12);
			clutch = clamp(lock * 0.35, -capacity, capacity);
		}

		this.omega = Math.max(0, this.omega + (engine - clutch) * dt / s.engineInertia);
		double out = clutch * ratio;

		for (int a = 0; a < 2; a++) {
			int l = a * 2;
			int r = l + 1;
			double share = this.share(l) * 2;
			this.torque[l] = this.torque[r] = 0;

			if (share <= 0) {
				continue;
			}

			double axle = out * share / (this.share(0) * 2 + this.share(2) * 2);

			if (!this.connected[l] && !this.connected[r]) {
				continue;
			}

			// Limited-slip: resists a speed difference across the axle.
			double bias = 60 + s.diffLock * Math.abs(axle);
			double lock = this.connected[l] && this.connected[r] ? clamp((wheelOmega[l] - wheelOmega[r]) * 90, -bias, bias) * 0.5 : 0;
			this.torque[l] = this.connected[l] ? axle / 2 - lock : 0;
			this.torque[r] = this.connected[r] ? axle / 2 + lock : 0;
		}
	}

	/** Share of drive torque sent to one wheel. */
	private double share(int wheel) {
		return (wheel < 2 ? this.spec.frontSplit : 1 - this.spec.frontSplit) / 2;
	}

	public boolean isDriven(int wheel) {
		return this.share(wheel) > 0;
	}

	/** Heat balance, once per game tick. */
	public void updateHeat(double speed, double dt) {
		double heat = this.running ? 1.2 + 6.5 * this.load * this.rpm() / this.spec.redline : 0;
		double airflow = 0.4 + Math.min(1.6, Math.abs(speed) / 14);
		double cooling = (this.temperature > 88 ? 0.55 : 0.08) * airflow * (0.12 + 0.88 * this.coolant) + 0.004;
		this.temperature += (heat - (this.temperature - 25) * cooling * 0.16) * dt;

		if (this.temperature > 145) {
			this.health = Math.max(0, this.health - (this.temperature - 145) * 0.0011 * dt);
		}

		if (this.health < 0.06) {
			this.running = false;
		}
	}

	static double clamp(double v, double lo, double hi) {
		return v < lo ? lo : Math.min(v, hi);
	}
}
