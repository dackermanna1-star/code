package dev.crumplezone.physics;

import dev.crumplezone.car.WheelMount;

/** A tyre on a soft-body hub, with a brush-style contact patch that grips at rest and slides when overloaded. */
public final class Wheel {
	private static final int SAMPLES = 15;
	private static final double SPREAD = Math.toRadians(100);
	private static final double[] SIN = new double[SAMPLES];
	private static final double[] COS = new double[SAMPLES];
	private static final double RELAXATION = 0.28;
	private static final double PATCH_STIFFNESS = 52;

	static {
		for (int i = 0; i < SAMPLES; i++) {
			double a = -SPREAD + 2 * SPREAD * i / (SAMPLES - 1);
			SIN[i] = Math.sin(a);
			COS[i] = Math.cos(a);
		}
	}

	public final WheelMount mount;
	private final double grip;
	private final double inertia;
	public double omega, angle;
	public boolean flat;
	/** Set once the suspension has let go of the hub. */
	public boolean detached;
	/** Links in order: four arms, tie rod, strut. */
	public final boolean[] linkBroken = new boolean[6];
	public final double[] linkRest = new double[6];
	private double stretchLong, stretchLat;
	public double brake;

	// Contact information for effects and sound.
	public boolean grounded;
	public double load, slip;
	public double groundX, groundY, groundZ;
	public Surface surface = Surface.ASPHALT;
	public double compression;

	private final Contact contact = new Contact();
	/** Wheel centre, its velocity and the axle direction, refreshed every step. */
	public double cx, cy, cz, ax, ay, az;

	public Wheel(WheelMount mount, double grip) {
		this.mount = mount;
		this.grip = grip;
		this.inertia = 0.5 * 24 * mount.radius * mount.radius * 1.25;
		this.repair();
	}

	public void repair() {
		this.flat = false;
		this.detached = false;
		java.util.Arrays.fill(this.linkBroken, false);

		for (int i = 0; i < 4; i++) {
			this.linkRest[i] = this.mount.arms[i].rest;
		}

		this.linkRest[4] = this.mount.tie.rest;
		this.linkRest[5] = this.mount.strutRest;
	}

	public double radius() {
		return this.flat ? this.mount.radius * 0.80 : this.mount.radius;
	}

	/** Suspension arms, tie rod, spring and damper. steerRest is the length the steering rack asks of the tie rod. */
	public void suspension(SoftBody b, double steerOffset, double antiRoll) {
		int working = 0;

		for (int i = 0; i < 4; i++) {
			working += this.link(b, this.mount.arms[i], i, 0, 3.2e6, 38000, 64000) ? 1 : 0;
		}

		this.link(b, this.mount.tie, 4, steerOffset, 2.4e6, 22000, 44000);
		boolean strut = this.strut(b, antiRoll);

		if (!this.detached && (working <= 1 || working <= 2 && !strut)) {
			this.detached = true;
		}
	}

	private boolean link(SoftBody b, WheelMount.Link l, int i, double offset, double k, double yield, double strength) {
		if (this.linkBroken[i]) {
			return false;
		}

		int h = l.hub;
		double wb = l.weightB;
		double wa = 1 - wb;
		double dx = b.px[l.a] * wa + b.px[l.b] * wb - b.px[h];
		double dy = b.py[l.a] * wa + b.py[l.b] * wb - b.py[h];
		double dz = b.pz[l.a] * wa + b.pz[l.b] * wb - b.pz[h];
		double d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9;
		double f = k * (d - this.linkRest[i] - offset);

		if (Math.abs(f) > yield) {
			// Bend the arm; give up when it has been hit too hard or bent too far.
			this.linkRest[i] += (f - Math.copySign(yield, f)) / k;
			double strain = Math.abs(this.linkRest[i] - l.rest) / l.rest;

			if (Math.abs(f) > strength || strain > 0.30) {
				this.linkBroken[i] = true;
				b.brokenThisTick++;
				return false;
			}

			f = Math.copySign(yield, f);
		}

		dx /= d;
		dy /= d;
		dz /= d;
		double rate = (b.vx[l.a] * wa + b.vx[l.b] * wb - b.vx[h]) * dx + (b.vy[l.a] * wa + b.vy[l.b] * wb - b.vy[h]) * dy
				+ (b.vz[l.a] * wa + b.vz[l.b] * wb - b.vz[h]) * dz;
		f += rate * 900;
		this.pull(b, l, dx * f, dy * f, dz * f);
		return true;
	}

	private void pull(SoftBody b, WheelMount.Link l, double x, double y, double z) {
		double wb = l.weightB;
		double wa = 1 - wb;
		b.addForce(l.hub, x, y, z);
		b.addForce(l.a, -x * wa, -y * wa, -z * wa);
		b.addForce(l.b, -x * wb, -y * wb, -z * wb);
	}

	private boolean strut(SoftBody b, double antiRoll) {
		if (this.linkBroken[5]) {
			this.compression = 0;
			return false;
		}

		WheelMount m = this.mount;
		WheelMount.Link l = m.strut;
		int h = l.hub;
		double dx = b.px[l.a] - b.px[h];
		double dy = b.py[l.a] - b.py[h];
		double dz = b.pz[l.a] - b.pz[h];
		double d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9;
		dx /= d;
		dy /= d;
		dz /= d;
		double rate = (b.vx[l.a] - b.vx[h]) * dx + (b.vy[l.a] - b.vy[h]) * dy + (b.vz[l.a] - b.vz[h]) * dz;
		this.compression = l.rest - d;
		double push = m.spring * (this.linkRest[5] - d);

		if (push < 0) {
			push = 0;
		}

		push += antiRoll;
		// Dampers are softer in compression than in rebound, and blow off at high speed.
		double c = rate < 0 ? m.damper * 0.75 : m.damper * 1.25;
		push -= Math.copySign(Math.min(Math.abs(rate) * c, 5500 + 700 * Math.abs(rate)), rate);

		if (d < m.bump) {
			double x = m.bump - d;
			push += x * 1.6e5 + x * x * 7e6 - rate * 1500;
		} else if (d > m.droop) {
			push -= (d - m.droop) * 2.2e5 + rate * 1500;
		}

		if (Math.abs(push) > 64000) {
			this.linkBroken[5] = true;
			b.brokenThisTick++;
			return false;
		}

		this.pull(b, l, -dx * push, -dy * push, -dz * push);
		return true;
	}

	/** Refreshes the wheel centre and axle from the hub nodes. */
	public void locate(SoftBody b) {
		int[] h = this.mount.hub;
		double[] c = this.mount.centre;
		double[] a = this.mount.axle;
		this.cx = this.cy = this.cz = 0;
		this.ax = this.ay = this.az = 0;

		for (int i = 0; i < 4; i++) {
			int n = h[i];
			this.cx += c[i] * b.px[n];
			this.cy += c[i] * b.py[n];
			this.cz += c[i] * b.pz[n];
			this.ax += a[i] * b.px[n];
			this.ay += a[i] * b.py[n];
			this.az += a[i] * b.pz[n];
		}

		double inv = 1 / (Math.sqrt(this.ax * this.ax + this.ay * this.ay + this.az * this.az) + 1e-9);
		this.ax *= inv;
		this.ay *= inv;
		this.az *= inv;
	}

	/** Tyre forces, wheel spin and brakes for one step. */
	public void roll(SoftBody b, VoxelGrid grid, double dt, double drive) {
		this.locate(b);
		int[] h = this.mount.hub;
		double[] c = this.mount.centre;
		double vx = 0;
		double vy = 0;
		double vz = 0;

		for (int i = 0; i < 4; i++) {
			vx += c[i] * b.vx[h[i]];
			vy += c[i] * b.vy[h[i]];
			vz += c[i] * b.vz[h[i]];
		}

		// Forward within the wheel plane is axle x up.
		double fx = -this.az;
		double fz = this.ax;
		double flatness = Math.sqrt(fx * fx + fz * fz);
		double forceX = 0;
		double forceY = 0;
		double forceZ = 0;
		double depthSum = 0;
		double px = 0;
		double py = 0;
		double pz = 0;
		double r = this.radius();
		Surface surface = this.surface;

		if (flatness > 0.25) {
			fx /= flatness;
			fz /= flatness;
			// Down within the wheel plane, perpendicular to both.
			double dx = -(-fz * this.ay);
			double dy = -(fz * this.ax - fx * this.az);
			double dz = -(fx * this.ay);
			double stiffness = this.flat ? 4.2e5 : 2.1e5;
			double sidewall = this.flat ? 0.02 : this.mount.radius * 0.20;

			for (int i = 0; i < SAMPLES; i++) {
				double rx = dx * COS[i] + fx * SIN[i];
				double ry = dy * COS[i];
				double rz = dz * COS[i] + fz * SIN[i];

				if (!grid.probe(this.cx, this.cy, this.cz, rx, ry, rz, r, this.contact)) {
					continue;
				}

				Contact ct = this.contact;
				double depth = Math.min(ct.depth, 0.16);
				double closing = -(vx * ct.nx + vy * ct.ny + vz * ct.nz);
				double f = stiffness * depth + 1400 * closing;

				if (depth > sidewall) {
					// The tyre has bottomed out and the rim is taking the hit.
					f += (depth - sidewall) * 9e5;
				}

				if (f <= 0) {
					continue;
				}

				forceX += ct.nx * f;
				forceY += ct.ny * f;
				forceZ += ct.nz * f;
				px += rx * (r - depth) * f;
				py += ry * (r - depth) * f;
				pz += rz * (r - depth) * f;
				depthSum += f;
				surface = ct.surface;

				if (ct.ny < 0.7) {
					grid.hit(ct.cell, f * dt);

					if (closing > 1.5) {
						b.addImpact(f * dt, this.cx + rx * r, this.cy + ry * r, this.cz + rz * r, ct.surface);
					}
				}

				if (!this.flat && f > 26000 && closing > 5) {
					this.flat = true;
				}
			}
		}

		double longForce = 0;
		double load = Math.sqrt(forceX * forceX + forceY * forceY + forceZ * forceZ);
		this.grounded = load > 1;

		if (this.grounded) {
			double nx = forceX / load;
			double ny = forceY / load;
			double nz = forceZ / load;
			px /= depthSum;
			py /= depthSum;
			pz /= depthSum;
			this.surface = surface;
			this.groundX = this.cx + px;
			this.groundY = this.cy + py;
			this.groundZ = this.cz + pz;
			// Rolling direction and lateral direction in the contact plane.
			double gx = this.ay * nz - this.az * ny;
			double gy = this.az * nx - this.ax * nz;
			double gz = this.ax * ny - this.ay * nx;
			double gl = 1 / (Math.sqrt(gx * gx + gy * gy + gz * gz) + 1e-9);
			gx *= gl;
			gy *= gl;
			gz *= gl;
			double sx = ny * gz - nz * gy;
			double sy = nz * gx - nx * gz;
			double sz = nx * gy - ny * gx;
			double along = vx * gx + vy * gy + vz * gz;
			double across = vx * sx + vy * sy + vz * sz;
			double slipLong = this.omega * r - along;
			double slipLat = -across;
			double rolling = Math.max(Math.abs(along), Math.abs(this.omega * r));
			double relax = 1 / (1 + rolling * dt / RELAXATION);
			this.stretchLong = (this.stretchLong + slipLong * dt) * relax;
			this.stretchLat = (this.stretchLat + slipLat * dt) * relax;

			double sliding = Math.sqrt(slipLong * slipLong + slipLat * slipLat);
			double ratio = sliding / Math.max(rolling, 2.5);
			double mu = surface.grip * this.grip * (this.flat ? 0.45 : 1);
			// Grip per newton falls a little as the tyre is loaded up.
			mu *= Math.max(0.7, Math.min(1.12, 1.06 - 0.06 * load / 4500));
			double fade = Math.max(0, Math.min(1, (ratio - 0.14) / 0.75));
			double looseness = surface.kind == 1 ? 0.10 : 0.26;
			mu *= 1 - looseness * fade * (2 - fade);

			double damp = 0.9 / (1 + rolling * 1.5);
			double tx = PATCH_STIFFNESS * this.stretchLong + damp * slipLong;
			double ty = PATCH_STIFFNESS * this.stretchLat + damp * slipLat;
			double demand = Math.sqrt(tx * tx + ty * ty) + 1e-9;
			double u = demand / mu;
			double use = u < 3 ? u - u * u / 3 + u * u * u / 27 : 1;

			if (u > 3) {
				double cap = 3 / u;
				this.stretchLong *= cap;
				this.stretchLat *= cap;
			}

			double friction = load * mu * use / demand;
			longForce = tx * friction;
			double latForce = ty * friction;
			forceX += gx * longForce + sx * latForce;
			forceY += gy * longForce + sy * latForce;
			forceZ += gz * longForce + sz * latForce;

			// Pneumatic trail: the side force acts slightly behind the centre of the patch.
			double trail = 0.028 * Math.max(0, 1 - u / 3) * Math.signum(along);
			px -= gx * trail;
			py -= gy * trail;
			pz -= gz * trail;
			this.load = load;
			this.slip = Math.max(0, ratio - 0.12) * Math.min(1, sliding / 2) * Math.min(1, load / 1500);

			// The hub carries the force directly; its moment is passed on except about the axle, where the wheel spins free.
			for (int i = 0; i < 4; i++) {
				b.addForce(h[i], forceX * c[i], forceY * c[i], forceZ * c[i]);
			}

			double mx = py * forceZ - pz * forceY;
			double my = pz * forceX - px * forceZ;
			double mz = px * forceY - py * forceX;
			double spin = mx * this.ax + my * this.ay + mz * this.az;
			this.twist(b, mx - spin * this.ax, my - spin * this.ay, mz - spin * this.az);
		} else {
			this.stretchLong = 0;
			this.stretchLat = 0;
			this.load = 0;
			this.slip = 0;
		}

		double resist = this.grounded ? surface.roll * (this.flat ? 6 : 1) * this.load * r : 0.3;
		double free = this.omega + (drive - longForce * r) * dt / this.inertia;
		// Brakes and rolling resistance can stop the wheel but never reverse it.
		double grab = (this.brake + resist) * dt / this.inertia;
		double next = Math.abs(free) <= grab ? 0 : free - Math.copySign(grab, free);
		double applied = this.brake > 0 ? (free - next) * this.inertia / dt * this.brake / (this.brake + resist) : 0;
		this.omega = next;
		this.angle += this.omega * dt;

		if (applied != 0) {
			this.twist(b, applied * this.ax, applied * this.ay, applied * this.az);
		}
	}

	/** Applies a pure torque to the hub as a rigid cluster of nodes. */
	private void twist(SoftBody b, double tx, double ty, double tz) {
		int[] h = this.mount.hub;
		double mx = 0;
		double my = 0;
		double mz = 0;

		for (int n : h) {
			mx += b.px[n] / 4;
			my += b.py[n] / 4;
			mz += b.pz[n] / 4;
		}

		double xx = 0;
		double yy = 0;
		double zz = 0;
		double xy = 0;
		double xz = 0;
		double yz = 0;

		for (int n : h) {
			double rx = b.px[n] - mx;
			double ry = b.py[n] - my;
			double rz = b.pz[n] - mz;
			xx += ry * ry + rz * rz;
			yy += rx * rx + rz * rz;
			zz += rx * rx + ry * ry;
			xy -= rx * ry;
			xz -= rx * rz;
			yz -= ry * rz;
		}

		double a = yy * zz - yz * yz;
		double d = xz * yz - xy * zz;
		double e = xy * yz - xz * yy;
		double det = xx * a + xy * d + xz * e;

		if (Math.abs(det) < 1e-9) {
			return;
		}

		double inv = 1 / det;
		double wx = (a * tx + d * ty + e * tz) * inv;
		double wy = (d * tx + (xx * zz - xz * xz) * ty + (xy * xz - xx * yz) * tz) * inv;
		double wz = (e * tx + (xy * xz - xx * yz) * ty + (xx * yy - xy * xy) * tz) * inv;

		for (int n : h) {
			double rx = b.px[n] - mx;
			double ry = b.py[n] - my;
			double rz = b.pz[n] - mz;
			b.addForce(n, wy * rz - wz * ry, wz * rx - wx * rz, wx * ry - wy * rx);
		}
	}
}
