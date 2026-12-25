package dev.crumplezone.physics;

/**
 * Something alive (or at least movable) in the way of a car: an upright box with a mass. It dents what hits it and is
 * thrown by the same impulse.
 */
public final class Obstacle {
	private static final double DEPTH = 0.34;

	/** Middle of the underside. */
	public double x, y, z;
	public final double half, height, mass;
	public double vx, vy, vz;
	/** Velocity gained from cars during the current tick. */
	public double gainX, gainY, gainZ;
	private final double floor;

	public Obstacle(double x, double y, double z, double half, double height, double mass, double vx, double vy, double vz) {
		this.x = x;
		this.y = y;
		this.z = z;
		this.half = half;
		this.height = height;
		this.mass = mass;
		this.vx = vx;
		this.vy = vy;
		this.vz = vz;
		this.floor = y;
	}

	public double gain() {
		return Math.sqrt(this.gainX * this.gainX + this.gainY * this.gainY + this.gainZ * this.gainZ);
	}

	public void move(double dt) {
		this.x += this.vx * dt;
		this.y = Math.max(this.floor, this.y + this.vy * dt);
		this.z += this.vz * dt;
	}

	/** Resolves contact with the outer skin of a car for one step. */
	public void collide(CarSim car) {
		double reach = this.half + 5;

		if (Math.abs(car.x - this.x) > reach || Math.abs(car.z - this.z) > reach || car.y - this.y > this.height + 4 || this.y - car.y > 4) {
			return;
		}

		SoftBody b = car.body;
		java.util.BitSet outer = car.model.outerNodes;

		for (int i = outer.nextSetBit(0); i >= 0; i = outer.nextSetBit(i + 1)) {
			if (this.contains(b.px[i], b.py[i], b.pz[i])) {
				this.resolve(b, i, i, i, 1, b.px[i], b.py[i], b.pz[i]);
			}
		}

		int[] t = b.structure.triangles;

		for (int k = 0; k < t.length; k += 3) {
			int p = t[k];
			int q = t[k + 1];
			int r = t[k + 2];
			double cx = (b.px[p] + b.px[q] + b.px[r]) / 3;
			double cz = (b.pz[p] + b.pz[q] + b.pz[r]) / 3;

			if (Math.abs(cx - this.x) > this.half || Math.abs(cz - this.z) > this.half) {
				continue;
			}

			double cy = (b.py[p] + b.py[q] + b.py[r]) / 3;

			if (this.contains(cx, cy, cz)) {
				this.resolve(b, p, q, r, 1 / 3.0, cx, cy, cz);
			}
		}
	}

	private boolean contains(double px, double py, double pz) {
		return Math.abs(px - this.x) < this.half && Math.abs(pz - this.z) < this.half && py > this.y && py < this.y + this.height;
	}

	private void resolve(SoftBody b, int p, int q, int r, double w, double px, double py, double pz) {
		double dx = px - this.x;
		double dz = pz - this.z;
		double ex = this.half - Math.abs(dx);
		double ez = this.half - Math.abs(dz);
		double top = this.y + this.height - py;
		double nx = 0;
		double ny = 0;
		double nz = 0;
		double depth;

		// The normal points out of the box, towards the car.
		if (top < ex && top < ez) {
			ny = 1;
			depth = top;
		} else if (ex < ez) {
			nx = Math.signum(dx);
			depth = ex;
		} else {
			nz = Math.signum(dz);
			depth = ez;
		}

		if (depth > DEPTH) {
			return;
		}

		boolean single = p == q;
		double ux = single ? b.vx[p] : (b.vx[p] + b.vx[q] + b.vx[r]) / 3;
		double uy = single ? b.vy[p] : (b.vy[p] + b.vy[q] + b.vy[r]) / 3;
		double uz = single ? b.vz[p] : (b.vz[p] + b.vz[q] + b.vz[r]) / 3;
		double vn = (ux - this.vx) * nx + (uy - this.vy) * ny + (uz - this.vz) * nz;
		double push = Math.min(1.5, depth * 6);
		double dv = push - vn;

		if (dv <= 0) {
			return;
		}

		double inv = single ? b.inv[p] : (b.inv[p] + b.inv[q] + b.inv[r]) / 9;
		double j = dv / (inv + 1 / this.mass);
		b.push(p, w, nx * j, ny * j, nz * j);

		if (!single) {
			b.push(q, w, nx * j, ny * j, nz * j);
			b.push(r, w, nx * j, ny * j, nz * j);
		}

		double k = j / this.mass;
		// Bumpers hit below the middle and scoop whatever they hit into the air.
		double scoop = ny == 0 ? 0.32 * k * Math.max(0, 1 - (py - this.y) / this.height) : 0;
		this.vx -= nx * k;
		this.vy += scoop - ny * k;
		this.vz -= nz * k;
		this.gainX -= nx * k;
		this.gainY += scoop - ny * k;
		this.gainZ -= nz * k;

		if (vn < -0.8) {
			b.addImpact(j, px, py, pz, Surface.SOFT);
		}
	}
}
