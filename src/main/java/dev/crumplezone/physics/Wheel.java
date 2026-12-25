package dev.crumplezone.physics;

import dev.crumplezone.physics.Lattice.WheelMount;

/**
 * A wheel is one heavy hub node on a real control arm and strut, plus a rigid spinning tyre whose contact patch is
 * found by geometry. Once its arms snap it turns into a free gyroscopic body that keeps rolling down the road.
 */
public final class Wheel {
	private static final double TYRE_K = 230000;
	private static final double TYRE_C = 1300;
	private static final double RELAX = 0.28;
	/** Bristle deflection at peak grip, metres. */
	private static final double PEAK = 0.028;

	public final WheelMount mount;
	public final int index;
	private final Lattice lattice;

	public boolean present = true;
	public boolean detached;
	public boolean flat;
	/** Roll speed about the axle, rad/s, positive when rolling forward. */
	public double spin;
	public double angle;
	public double driveTorque;
	public double brakeTorque;
	double absRelease;
	/** Permanent toe caused by bent steering and suspension parts. */
	public double toe;

	/** Axle direction (toward the vehicle's left) and, for detached wheels, angular momentum. */
	public double ax = 1;
	public double ay;
	public double az;
	private double lx;
	private double ly;
	private double lz;

	private double bx;
	private double bz;

	/** Strut length, for the renderer and the anti-roll bar. */
	public double strut;
	/** Read by the owner for smoke, marks and sound. */
	public double load;
	public double slide;
	public double slideMax;
	public double contactX;
	public double contactY;
	public double contactZ;
	public double normalX;
	public double normalY;
	public double normalZ;
	public Terrain.Surface surface;
	public boolean grounded;
	public boolean justBurst;
	public double squash;

	// Rest-pose axle and kingpin expressed in the frame of the three mounting nodes.
	private final double[] axle0 = new double[3];
	private final double[] up0 = new double[3];
	private final double[] frame = new double[9];
	private final Contact best = new Contact();
	private final Contact other = new Contact();

	private static final class Contact {
		double depth;
		double nx;
		double ny;
		double nz;
		double qx;
		double qy;
		double qz;
		Terrain.Surface surface;
		int cell;

		void clear() {
			depth = 0;
			cell = -1;
		}

		void set(double depth, double nx, double ny, double nz, double qx, double qy, double qz, Terrain.Surface s, int cell) {
			this.depth = depth;
			this.nx = nx;
			this.ny = ny;
			this.nz = nz;
			this.qx = qx;
			this.qy = qy;
			this.qz = qz;
			this.surface = s;
			this.cell = cell;
		}

		void copy(Contact c) {
			set(c.depth, c.nx, c.ny, c.nz, c.qx, c.qy, c.qz, c.surface, c.cell);
		}
	}

	public Wheel(Lattice lattice, WheelMount mount, int index) {
		this.lattice = lattice;
		this.mount = mount;
		this.index = index;
		basis(lattice.x, lattice.y, lattice.z);
		for (int i = 0; i < 3; i++) {
			axle0[i] = frame[i * 3];
			up0[i] = frame[i * 3 + 1];
		}
		strut = mount.restLength;
	}

	public void reset() {
		present = true;
		detached = false;
		flat = false;
		spin = 0;
		toe = 0;
		bx = bz = 0;
		lx = ly = lz = 0;
	}

	void calm() {
		spin = 0;
		bx = bz = 0;
		lx = ly = lz = 0;
	}

	void copyFrom(Wheel o) {
		present = o.present;
		detached = o.detached;
		flat = o.flat;
		spin = o.spin;
		angle = o.angle;
		toe = o.toe;
		ax = o.ax;
		ay = o.ay;
		az = o.az;
		lx = o.lx;
		ly = o.ly;
		lz = o.lz;
	}

	void beginTick() {
		slideMax = 0;
		justBurst = false;
	}

	void detach(SoftBody b) {
		detached = true;
		lx = ax * spin * mount.inertia;
		ly = ay * spin * mount.inertia;
		lz = az * spin * mount.inertia;
		driveTorque = 0;
	}

	public void burst() {
		if (!flat) {
			flat = true;
			justBurst = true;
		}
	}

	private void basis(double[] px, double[] py, double[] pz) {
		int f = mount.armFront;
		int r = mount.armRear;
		int t = mount.tower;
		double e1x = px[f] - px[r];
		double e1y = py[f] - py[r];
		double e1z = pz[f] - pz[r];
		double il = 1 / Math.max(1e-9, Math.sqrt(e1x * e1x + e1y * e1y + e1z * e1z));
		e1x *= il;
		e1y *= il;
		e1z *= il;
		double ux = px[t] - (px[f] + px[r]) * 0.5;
		double uy = py[t] - (py[f] + py[r]) * 0.5;
		double uz = pz[t] - (pz[f] + pz[r]) * 0.5;
		double e2x = uy * e1z - uz * e1y;
		double e2y = uz * e1x - ux * e1z;
		double e2z = ux * e1y - uy * e1x;
		il = 1 / Math.max(1e-9, Math.sqrt(e2x * e2x + e2y * e2y + e2z * e2z));
		e2x *= il;
		e2y *= il;
		e2z *= il;
		frame[0] = e1x;
		frame[1] = e1y;
		frame[2] = e1z;
		frame[3] = e2x;
		frame[4] = e2y;
		frame[5] = e2z;
		frame[6] = e1y * e2z - e1z * e2y;
		frame[7] = e1z * e2x - e1x * e2z;
		frame[8] = e1x * e2y - e1y * e2x;
	}

	public double radius() {
		return flat ? mount.radius * 0.80 : mount.radius;
	}

	/** Extent of the tyre's bounding cylinder along a unit direction. */
	private double support(double nx, double ny, double nz) {
		double a = nx * ax + ny * ay + nz * az;
		return radius() * Math.sqrt(Math.max(0, 1 - a * a)) + mount.width * 0.5 * Math.abs(a);
	}

	void step(SoftBody b, Terrain t, double dt) {
		int h = mount.hub;
		double hx = b.px[h];
		double hy = b.py[h];
		double hz = b.pz[h];
		double upx = 0;
		double upy = 1;
		double upz = 0;
		if (!detached) {
			basis(b.px, b.py, b.pz);
			double a0x = frame[0] * axle0[0] + frame[3] * axle0[1] + frame[6] * axle0[2];
			double a0y = frame[1] * axle0[0] + frame[4] * axle0[1] + frame[7] * axle0[2];
			double a0z = frame[2] * axle0[0] + frame[5] * axle0[1] + frame[8] * axle0[2];
			upx = frame[0] * up0[0] + frame[3] * up0[1] + frame[6] * up0[2];
			upy = frame[1] * up0[0] + frame[4] * up0[1] + frame[7] * up0[2];
			upz = frame[2] * up0[0] + frame[5] * up0[1] + frame[8] * up0[2];
			double steer = toe;
			if (mount.front) {
				double s = b.power.steerAngle;
				// Ackermann: the inside wheel turns tighter.
				steer += s * (1 + 0.16 * (s > 0 == mount.left ? 1 : -1) * Math.min(1, Math.abs(s) * 2));
			}
			double c = Math.cos(steer);
			double s = Math.sin(steer);
			ax = a0x * c + (upy * a0z - upz * a0y) * s;
			ay = a0y * c + (upz * a0x - upx * a0z) * s;
			az = a0z * c + (upx * a0y - upy * a0x) * s;
			suspension(b, dt);
		} else {
			double ip = mount.inertia * 0.55;
			double la = lx * ax + ly * ay + lz * az;
			spin = la / mount.inertia;
			double wx = (lx - ax * la) / ip;
			double wy = (ly - ay * la) / ip;
			double wz = (lz - az * la) / ip;
			double nx = ax + (wy * az - wz * ay) * dt;
			double ny = ay + (wz * ax - wx * az) * dt;
			double nz = az + (wx * ay - wy * ax) * dt;
			double il = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
			ax = nx * il;
			ay = ny * il;
			az = nz * il;
			double fade = 1 - 0.08 * dt;
			lx *= fade;
			ly *= fade;
			lz *= fade;
		}

		best.clear();
		other.clear();
		search(t, hx, hy, hz);
		grounded = false;
		load = 0;
		slide = 0;
		squash = 0;
		double spinTorque = detached ? 0 : driveTorque;
		double mx = 0;
		double my = 0;
		double mz = 0;
		if (best.depth > 0) {
			spinTorque += touch(b, t, best, true, dt);
			mx += tx;
			my += ty;
			mz += tz;
			if (other.depth > 0) {
				spinTorque += touch(b, t, other, false, dt);
				mx += tx;
				my += ty;
				mz += tz;
			}
		} else {
			bx = bz = 0;
		}

		if (detached) {
			lx += mx * dt;
			ly += my * dt;
			lz += mz * dt;
			double la = lx * ax + ly * ay + lz * az;
			angle += la / mount.inertia * dt;
			return;
		}

		spin += spinTorque / mount.inertia * dt;
		double brake = brakeTorque + (grounded ? rolling() : 0) + rub(b);
		double most = brake / mount.inertia * dt;
		double used;
		if (Math.abs(spin) <= most) {
			used = -spin * mount.inertia / dt;
			spin = 0;
		} else {
			used = -Math.signum(spin) * brake;
			spin += used / mount.inertia * dt;
		}
		angle += spin * dt;

		// Everything the wheel does not absorb as spin is reacted by the mounting points.
		double axial = mx * ax + my * ay + mz * az;
		double react = -(driveTorque + used);
		couple(b, mx - ax * axial + ax * react, my - ay * axial + ay * react, mz - az * axial + az * react);
	}

	private double rolling() {
		return load * mount.radius * ((surface == null ? 0.012 : surface.rolling) + (flat ? 0.09 : 0));
	}

	/** Friction from a hub that has been shoved into the bodywork. */
	private double rub(SoftBody b) {
		double off = Math.abs(b.length(mount.armFrontBeam) - b.lattice.rest[mount.armFrontBeam])
				+ Math.abs(b.length(mount.armRearBeam) - b.lattice.rest[mount.armRearBeam]);
		return off > 0.16 ? Math.min(1500, (off - 0.16) * 5000) : 0;
	}

	private void suspension(SoftBody b, double dt) {
		int h = mount.hub;
		int t = mount.tower;
		double dx = b.px[t] - b.px[h];
		double dy = b.py[t] - b.py[h];
		double dz = b.pz[t] - b.pz[h];
		double len = Math.sqrt(dx * dx + dy * dy + dz * dz);
		if (len < 1e-4) {
			return;
		}
		double inv = 1 / len;
		dx *= inv;
		dy *= inv;
		dz *= inv;
		double rate = (b.vx[t] - b.vx[h]) * dx + (b.vy[t] - b.vy[h]) * dy + (b.vz[t] - b.vz[h]) * dz;
		double f = mount.preload + mount.spring * (mount.restLength - len);
		if (f < 0) {
			f = 0;
		}
		double d = -rate * (rate < 0 ? mount.bumpDamp : mount.reboundDamp);
		if (Math.abs(rate) > 1) {
			// Blow-off valve: hard hits do not hydraulically lock the damper.
			d *= (1 + (Math.abs(rate) - 1) * 0.35) / Math.abs(rate);
		}
		f += d;
		if (len < mount.minLength) {
			double e = mount.minLength - len;
			f += e * mount.spring * 6 + e * e * mount.spring * 90 - Math.min(0, rate) * mount.bumpDamp;
		} else if (len > mount.maxLength) {
			f -= (len - mount.maxLength) * 160000 + Math.max(0, rate) * mount.reboundDamp;
		}
		if (len > mount.maxLength + 0.4) {
			b.broken[mount.armFrontBeam] = true;
			b.broken[mount.armRearBeam] = true;
			b.topologyChanged = true;
			b.refresh();
			return;
		}
		strut = len;
		Wheel twin = b.wheels[index ^ 1];
		if (twin.present && !twin.detached) {
			f += (twin.strut - len) * mount.rollBar;
		}
		dx *= f;
		dy *= f;
		dz *= f;
		b.fx[t] += dx;
		b.fy[t] += dy;
		b.fz[t] += dz;
		b.fx[h] -= dx;
		b.fy[h] -= dy;
		b.fz[h] -= dz;
	}

	private void couple(SoftBody b, double mx, double my, double mz) {
		int i = mount.armFront;
		int j = mount.armRear;
		int k = mount.tower;
		double cx = (b.px[i] + b.px[j] + b.px[k]) / 3;
		double cy = (b.py[i] + b.py[j] + b.py[k]) / 3;
		double cz = (b.pz[i] + b.pz[j] + b.pz[k]) / 3;
		double xx = 0;
		double yy = 0;
		double zz = 0;
		double xy = 0;
		double xz = 0;
		double yz = 0;
		for (int q = 0; q < 3; q++) {
			int n = q == 0 ? i : q == 1 ? j : k;
			double x = b.px[n] - cx;
			double y = b.py[n] - cy;
			double z = b.pz[n] - cz;
			xx += y * y + z * z;
			yy += x * x + z * z;
			zz += x * x + y * y;
			xy -= x * y;
			xz -= x * z;
			yz -= y * z;
		}
		double c00 = yy * zz - yz * yz;
		double c01 = xz * yz - xy * zz;
		double c02 = xy * yz - xz * yy;
		double det = xx * c00 + xy * c01 + xz * c02;
		if (det < 1e-7) {
			return;
		}
		double c11 = xx * zz - xz * xz;
		double c12 = xy * xz - xx * yz;
		double c22 = xx * yy - xy * xy;
		det = 1 / det;
		double wx = (c00 * mx + c01 * my + c02 * mz) * det;
		double wy = (c01 * mx + c11 * my + c12 * mz) * det;
		double wz = (c02 * mx + c12 * my + c22 * mz) * det;
		for (int q = 0; q < 3; q++) {
			int n = q == 0 ? i : q == 1 ? j : k;
			double x = b.px[n] - cx;
			double y = b.py[n] - cy;
			double z = b.pz[n] - cz;
			b.fx[n] += wy * z - wz * y;
			b.fy[n] += wz * x - wx * z;
			b.fz[n] += wx * y - wy * x;
		}
	}

	private double tx;
	private double ty;
	private double tz;

	/** Applies one contact. Returns the torque about the axle and leaves the full moment in tx, ty, tz. */
	private double touch(SoftBody b, Terrain t, Contact c, boolean primary, double dt) {
		int h = mount.hub;
		double rx = c.qx - b.px[h];
		double ry = c.qy - b.py[h];
		double rz = c.qz - b.pz[h];
		double vn = b.vx[h] * c.nx + b.vy[h] * c.ny + b.vz[h] * c.nz;
		double k = flat ? TYRE_K * 1.6 : TYRE_K;
		double n = k * c.depth;
		double sidewall = mount.radius * 0.28;
		if (c.depth > sidewall) {
			// Tyre squashed flat against the rim.
			n += (c.depth - sidewall) * 900000;
		}
		n -= vn * TYRE_C * Math.min(1, c.depth * 60);
		if (n <= 0) {
			tx = ty = tz = 0;
			return 0;
		}
		n = Math.min(n, 190000);
		if (n > 62000 && !flat && c.ny < 0.8 || n > 95000 && !flat) {
			burst();
		}
		if (c.ny < 0.5 && n > 30000 && !detached) {
			toe += Math.signum(rz * ax - rx * az) * (n - 30000) * 2.2e-8 * (mount.front ? 1 : 0.6);
			toe = Math.max(-0.5, Math.min(0.5, toe));
		}
		double mu = mount.grip * c.surface.grip * (1 + c.surface.loose * (mount.looseGrip - 1)) * (flat ? 0.55 : 1);
		// Bigger loads gain a little less grip.
		mu *= 1.06 - 0.06 * Math.min(3, n / 4000);

		double sx = ax * spin;
		double sy = ay * spin;
		double sz = az * spin;
		double vx = b.vx[h] + sy * rz - sz * ry;
		double vy = b.vy[h] + sz * rx - sx * rz;
		double vz = b.vz[h] + sx * ry - sy * rx;
		double vv = vx * c.nx + vy * c.ny + vz * c.nz;
		vx -= vv * c.nx;
		vy -= vv * c.ny;
		vz -= vv * c.nz;

		// Rolling direction and sideways direction in the contact plane.
		double fx = ay * c.nz - az * c.ny;
		double fy = az * c.nx - ax * c.nz;
		double fz = ax * c.ny - ay * c.nx;
		double fl = Math.sqrt(fx * fx + fy * fy + fz * fz);
		double ox;
		double oy;
		double oz;
		if (primary && fl > 0.35) {
			fx /= fl;
			fy /= fl;
			fz /= fl;
			double gx = c.ny * fz - c.nz * fy;
			double gy = c.nz * fx - c.nx * fz;
			double gz = c.nx * fy - c.ny * fx;
			double slipLong = vx * fx + vy * fy + vz * fz;
			double slipLat = vx * gx + vy * gy + vz * gz;
			double roll = Math.abs(spin) * mount.radius;
			double relax = 1 / (1 + roll / RELAX * dt);
			bz = (bz + slipLong * dt) * relax;
			bx = (bx + slipLat * dt) * relax;
			double defl = Math.sqrt(bz * bz + bx * bx);
			double rho = defl / PEAK;
			double slipping = 0;
			if (rho > 1) {
				double s = 1 / rho;
				slipping = (defl - PEAK) / dt;
				bz *= s;
				bx *= s;
				rho = 1;
			}
			// Steady-state slip leaks out through relaxation, so judge sliding by real slip speed as well.
			double slipSpeed = Math.sqrt(slipLong * slipLong + slipLat * slipLat);
			double fade = rho > 0.97 ? 0.76 + 0.24 * Math.exp(-Math.max(0, slipSpeed - 0.10 * roll) / 4.5) : 1;
			double force = mu * n * fade * (1.5 - 0.5 * rho * rho) / PEAK;
			double visc = 0.42 * n * (1 - rho);
			double fLong = -force * bz - visc * slipLong * 0.35;
			double fLat = -force * bx - visc * slipLat * 0.35;
			ox = fx * fLong + gx * fLat;
			oy = fy * fLong + gy * fLat;
			oz = fz * fLong + gz * fLat;
			slide = rho > 0.97 ? slipSpeed : 0;
			slideMax = Math.max(slideMax, slide);
		} else {
			double v = Math.sqrt(vx * vx + vy * vy + vz * vz);
			double f = -mu * 0.7 * n / (v + 0.25);
			ox = vx * f;
			oy = vy * f;
			oz = vz * f;
		}

		if (primary) {
			grounded = true;
			load = n;
			surface = c.surface;
			squash = c.depth;
			contactX = c.qx;
			contactY = c.qy;
			contactZ = c.qz;
			normalX = c.nx;
			normalY = c.ny;
			normalZ = c.nz;
		}
		if (c.cell >= 0 && c.ny < 0.6) {
			float strength = t.strength[c.cell];
			float sum = t.impulse[c.cell] + (float) (n * dt);
			t.impulse[c.cell] = sum;
			if (sum * 100 > strength) {
				t.breakCell(c.cell);
			}
			if (n > 9000) {
				b.hit(n * Math.max(0, -vn) * dt, c.qx, c.qy, c.qz, false);
			}
		}
		ox += c.nx * n;
		oy += c.ny * n;
		oz += c.nz * n;
		b.fx[h] += ox;
		b.fy[h] += oy;
		b.fz[h] += oz;
		tx = ry * oz - rz * oy;
		ty = rz * ox - rx * oz;
		tz = rx * oy - ry * ox;
		return tx * ax + ty * ay + tz * az;
	}

	private void offer(double depth, double nx, double ny, double nz, double qx, double qy, double qz, Terrain.Surface s, int cell) {
		if (depth <= 0) {
			return;
		}
		if (depth > best.depth) {
			if (best.depth > 0 && best.nx * nx + best.ny * ny + best.nz * nz < 0.9) {
				other.copy(best);
			}
			best.set(depth, nx, ny, nz, qx, qy, qz, s, cell);
		} else if (depth > other.depth && best.nx * nx + best.ny * ny + best.nz * nz < 0.9) {
			other.set(depth, nx, ny, nz, qx, qy, qz, s, cell);
		}
	}

	private void search(Terrain t, double hx, double hy, double hz) {
		double r = radius();
		int x0 = SoftBody.floor(hx - r);
		int x1 = SoftBody.floor(hx + r);
		int y0 = SoftBody.floor(hy - r);
		int y1 = SoftBody.floor(hy + r);
		int z0 = SoftBody.floor(hz - r);
		int z1 = SoftBody.floor(hz + r);
		boolean slopes = false;
		for (int y = y0 - 1; y <= y1; y++) {
			for (int z = z0; z <= z1; z++) {
				for (int x = x0; x <= x1; x++) {
					int idx = t.index(x, y, z);
					if (idx < 0) {
						continue;
					}
					byte type = t.type[idx];
					if (type == Terrain.EMPTY) {
						continue;
					}
					if (type == Terrain.RAMP) {
						slopes = true;
					} else if (y >= y0) {
						if (type == Terrain.FULL) {
							int above = idx + t.nx * t.nz;
							if (above < t.nx * t.ny * t.nz && t.type[above] == Terrain.RAMP) {
								continue;
							}
							closest(t, idx, x, y, z, hx, hy, hz, 0, 0, 0, 1, 1, 1);
						} else {
							double[] b = t.boxes[idx];
							for (int q = 0; q < b.length; q += 6) {
								closest(t, idx, x, y, z, hx, hy, hz, b[q], b[q + 1], b[q + 2], b[q + 3], b[q + 4], b[q + 5]);
							}
						}
					}
				}
			}
		}
		if (slopes) {
			slope(t, hx, hy, hz, r);
		}
	}

	private void closest(Terrain t, int idx, int cx, int cy, int cz, double hx, double hy, double hz,
			double x0, double y0, double z0, double x1, double y1, double z1) {
		double lx = hx - cx;
		double ly = hy - cy;
		double lz = hz - cz;
		double qx = Math.max(x0, Math.min(x1, lx));
		double qy = Math.max(y0, Math.min(y1, ly));
		double qz = Math.max(z0, Math.min(z1, lz));
		double dx = lx - qx;
		double dy = ly - qy;
		double dz = lz - qz;
		double d2 = dx * dx + dy * dy + dz * dz;
		if (d2 < 1e-12) {
			// Hub is inside the block: leave through the closest open side.
			double up = y1 - ly;
			offer(Math.min(0.3, up + 0.1), 0, 1, 0, hx, hy - radius(), hz, t.surface[idx], idx);
			return;
		}
		// Faces hidden behind a neighbour cannot be touched; that neighbour reports the contact instead.
		if (dx < 0 && x0 <= 0 && t.covers(cx - 1, cy, cz) || dx > 0 && x1 >= 1 && t.covers(cx + 1, cy, cz)
				|| dy < 0 && y0 <= 0 && t.covers(cx, cy - 1, cz) || dy > 0 && y1 >= 1 && t.covers(cx, cy + 1, cz)
				|| dz < 0 && z0 <= 0 && t.covers(cx, cy, cz - 1) || dz > 0 && z1 >= 1 && t.covers(cx, cy, cz + 1)) {
			return;
		}
		double d = Math.sqrt(d2);
		double nx = dx / d;
		double ny = dy / d;
		double nz = dz / d;
		offer(support(nx, ny, nz) - d, nx, ny, nz, cx + qx, cy + qy, cz + qz, t.surface[idx], idx);
	}

	/** Probes the lower arc of the tyre against sloped tops, which also rounds off the kink where slopes meet. */
	private void slope(Terrain t, double hx, double hy, double hz, double r) {
		// Down direction within the wheel plane.
		double dn = ay;
		double dx = ax * dn;
		double dy = ay * dn - 1;
		double dz = az * dn;
		double l = Math.sqrt(dx * dx + dy * dy + dz * dz);
		if (l < 0.25) {
			dx = 0;
			dy = -1;
			dz = 0;
			l = 1;
			r = mount.width * 0.5;
		}
		dx /= l;
		dy /= l;
		dz /= l;
		double fx = ay * dz - az * dy;
		double fy = az * dx - ax * dz;
		double fz = ax * dy - ay * dx;
		double deep = 0;
		int cell = -1;
		double bnx = 0;
		double bny = 1;
		double bnz = 0;
		double bx = 0;
		double by = 0;
		double bz = 0;
		for (int i = -4; i <= 4; i++) {
			double c = COS[i + 4];
			double s = SIN[i + 4];
			double x = hx + (dx * c + fx * s) * r;
			double y = hy + (dy * c + fy * s) * r;
			double z = hz + (dz * c + fz * s) * r;
			int cx = SoftBody.floor(x);
			int cy = SoftBody.floor(y);
			int cz = SoftBody.floor(z);
			for (int q = -1; q <= 1; q++) {
				int idx = t.index(cx, cy + q, cz);
				if (idx < 0 || t.type[idx] != Terrain.RAMP) {
					continue;
				}
				float[] h = t.ramp[idx];
				double lx = x - cx;
				double lz = z - cz;
				double a = h[0] + (h[1] - h[0]) * lx;
				double b = h[2] + (h[3] - h[2]) * lx;
				double top = cy + q + a + (b - a) * lz;
				double gx = (h[1] - h[0]) * (1 - lz) + (h[3] - h[2]) * lz;
				double gz = b - a;
				double inv = 1 / Math.sqrt(1 + gx * gx + gz * gz);
				double depth = (top - y) * inv;
				if (depth > deep && depth < 0.9) {
					deep = depth;
					cell = idx;
					bnx = -gx * inv;
					bny = inv;
					bnz = -gz * inv;
					bx = x;
					by = y;
					bz = z;
				}
			}
		}
		if (cell >= 0) {
			offer(deep, bnx, bny, bnz, bx, by, bz, t.surface[cell], cell);
		}
	}

	private static final double[] COS = new double[9];
	private static final double[] SIN = new double[9];

	static {
		for (int i = -4; i <= 4; i++) {
			COS[i + 4] = Math.cos(Math.toRadians(i * 15));
			SIN[i + 4] = Math.sin(Math.toRadians(i * 15));
		}
	}

	/** Rolling over another vehicle: pushes the hub up and the panel down. */
	void pressOn(SoftBody b, SoftBody o, int tri, double dt) {
		int h = mount.hub;
		Lattice l = o.lattice;
		int i = l.tri[tri * 3];
		int j = l.tri[tri * 3 + 1];
		int k = l.tri[tri * 3 + 2];
		double abx = o.px[j] - o.px[i];
		double aby = o.py[j] - o.py[i];
		double abz = o.pz[j] - o.pz[i];
		double acx = o.px[k] - o.px[i];
		double acy = o.py[k] - o.py[i];
		double acz = o.pz[k] - o.pz[i];
		double nx = aby * acz - abz * acy;
		double ny = abz * acx - abx * acz;
		double nz = abx * acy - aby * acx;
		double nl = Math.sqrt(nx * nx + ny * ny + nz * nz);
		if (nl < 1e-9) {
			return;
		}
		nx /= nl;
		ny /= nl;
		nz /= nl;
		double apx = b.px[h] - o.px[i];
		double apy = b.py[h] - o.py[i];
		double apz = b.pz[h] - o.pz[i];
		double dist = apx * nx + apy * ny + apz * nz;
		double reach = support(nx, ny, nz);
		if (dist > reach || dist < -0.1) {
			return;
		}
		double qx = apx - nx * dist;
		double qy = apy - ny * dist;
		double qz = apz - nz * dist;
		double d00 = abx * abx + aby * aby + abz * abz;
		double d01 = abx * acx + aby * acy + abz * acz;
		double d11 = acx * acx + acy * acy + acz * acz;
		double d20 = qx * abx + qy * aby + qz * abz;
		double d21 = qx * acx + qy * acy + qz * acz;
		double den = d00 * d11 - d01 * d01;
		if (Math.abs(den) < 1e-12) {
			return;
		}
		double wb = (d11 * d20 - d01 * d21) / den;
		double wc = (d00 * d21 - d01 * d20) / den;
		double wa = 1 - wb - wc;
		if (wa < -0.02 || wb < -0.02 || wc < -0.02) {
			return;
		}
		double pvx = o.vx[i] * wa + o.vx[j] * wb + o.vx[k] * wc;
		double pvy = o.vy[i] * wa + o.vy[j] * wb + o.vy[k] * wc;
		double pvz = o.vz[i] * wa + o.vz[j] * wb + o.vz[k] * wc;
		double rvx = b.vx[h] - pvx;
		double rvy = b.vy[h] - pvy;
		double rvz = b.vz[h] - pvz;
		double depth = Math.min(reach - dist, 0.25);
		double vn = rvx * nx + rvy * ny + rvz * nz;
		double f = Math.min(70000, TYRE_K * 0.7 * depth - vn * 900 * Math.min(1, depth * 60));
		if (f <= 0) {
			return;
		}
		double rx = -nx * dist;
		double ry = -ny * dist;
		double rz = -nz * dist;
		double sx = ax * spin;
		double sy = ay * spin;
		double sz = az * spin;
		rvx += sy * rz - sz * ry;
		rvy += sz * rx - sx * rz;
		rvz += sx * ry - sy * rx;
		vn = rvx * nx + rvy * ny + rvz * nz;
		rvx -= vn * nx;
		rvy -= vn * ny;
		rvz -= vn * nz;
		double v = Math.sqrt(rvx * rvx + rvy * rvy + rvz * rvz);
		double g = -0.8 * mount.grip * f / (v + 0.3);
		double ox = nx * f + rvx * g;
		double oy = ny * f + rvy * g;
		double oz = nz * f + rvz * g;
		// Impulses, because this runs between the force pass and the integration.
		b.fx[h] += ox;
		b.fy[h] += oy;
		b.fz[h] += oz;
		o.fx[i] -= ox * wa;
		o.fy[i] -= oy * wa;
		o.fz[i] -= oz * wa;
		o.fx[j] -= ox * wb;
		o.fy[j] -= oy * wb;
		o.fz[j] -= oz * wb;
		o.fx[k] -= ox * wc;
		o.fy[k] -= oy * wc;
		o.fz[k] -= oz * wc;
		double mx = ry * oz - rz * oy;
		double my = rz * ox - rx * oz;
		double mz = rx * oy - ry * ox;
		double axial = mx * ax + my * ay + mz * az;
		if (detached) {
			lx += mx * dt;
			ly += my * dt;
			lz += mz * dt;
		} else {
			spin += axial / mount.inertia * dt;
		}
		grounded = true;
		load = Math.max(load, f);
	}
}
