package dev.crumplezone.car;

/**
 * Body surfaces of a car as smooth functions. The structural cage and the visual mesh both sample these, so what the
 * player sees and what the solver collides are the same shape. All methods return {x, y, z}.
 */
public final class CarShape {
	public final CarSpec spec;
	/** Where the straight flanks end and the nose and tail begin to wrap around. */
	public final double noseStart, tailStart;
	/** Fraction of the wrap at which the hood and deck corners sit. */
	public static final double CORNER = 0.24;

	public CarShape(CarSpec spec) {
		this.spec = spec;
		this.noseStart = spec.frontAxle() + spec.archF() + 0.02;
		this.tailStart = spec.rearAxle() - spec.archR() - 0.02;
	}

	public double half(double z) {
		double t = z / (this.spec.front() + 0.4);
		return this.spec.width / 2 * (1 - 0.045 * t * t);
	}

	public double bottom(double z) {
		CarSpec s = this.spec;

		if (z > this.noseStart) {
			return s.chinFront;
		}

		if (z < this.tailStart) {
			return s.chinRear;
		}

		return s.sill;
	}

	/** Inward offset of the flank at a relative height from sill (0) to shoulder (1). */
	private double flank(double h) {
		CarSpec s = this.spec;
		double inset = 0;

		if (h < 0.45) {
			double t = 1 - h / 0.45;
			inset += s.sillTuck * t * t;
		}

		// A character line: the metal below it is pinched in, the shoulder above it stands proud.
		double c = (h - s.creaseHeight) / 0.16;

		if (c < 0 && c > -2.5) {
			inset += s.crease * Math.exp(-(c + 0.9) * (c + 0.9) * 1.6);
		}

		double start = 0.80;

		if (h > start) {
			double t = (h - start) / (1 - start);
			inset += s.shoulderRadius * (1 - Math.sqrt(Math.max(0, 1 - t * t)));
		}

		return inset;
	}

	/** Point on the left flank at height fraction h. */
	public double[] side(double z, double h) {
		double low = this.bottom(z);
		double y = low + (this.spec.belt.at(z) - low) * h;
		return new double[] {this.half(z) - this.flank(h) + this.flare(z, y, h), y, z};
	}

	/** Bulge over the wheel arches. */
	private double flare(double z, double y, double h) {
		CarSpec s = this.spec;
		double best = 0;

		for (int i = 0; i < 2; i++) {
			double axle = i == 0 ? s.frontAxle() : s.rearAxle();
			double r = i == 0 ? s.archF() : s.archR();
			double wheel = i == 0 ? s.wheelRadiusF : s.wheelRadiusR;
			double d = Math.hypot(z - axle, y - wheel) - r;
			double w = d < 0 ? 1 : Math.exp(-d * d / 0.022);
			best = Math.max(best, w);
		}

		return s.flare * best * Math.max(0, 1 - Math.pow(h, 6));
	}

	public double heightFraction(double z, double y) {
		double low = this.bottom(z);
		return (y - low) / (this.spec.belt.at(z) - low);
	}

	/** Lowest painted height of the flank at z, following the wheel arches. */
	public double archEdge(double z) {
		CarSpec s = this.spec;
		double edge = this.bottom(z);

		for (int i = 0; i < 2; i++) {
			double axle = i == 0 ? s.frontAxle() : s.rearAxle();
			double r = i == 0 ? s.archF() : s.archR();
			double wheel = i == 0 ? s.wheelRadiusF : s.wheelRadiusR;
			double d = Math.abs(z - axle);

			if (d < r) {
				edge = Math.max(edge, wheel + Math.sqrt(r * r - d * d));
			}
		}

		return edge;
	}

	/**
	 * Point on the nose or tail. The wrap parameter runs from the left flank (0) across the centre (0.5) to the right
	 * flank (1); h runs from chin to leading edge.
	 */
	public double[] end(boolean front, double wrap, double h) {
		CarSpec s = this.spec;
		double phi = wrap * Math.PI;
		double start = front ? this.noseStart : this.tailStart;
		double tip = front ? s.front() : s.back();
		double n = front ? s.noseRoundness : s.tailRoundness;
		double depth = Math.abs(tip - start);
		double w = this.half(start);
		double cos = Math.cos(phi);
		double sin = Math.max(0, Math.sin(phi));
		double ax = Math.pow(Math.abs(cos), 2 / n);
		double az = Math.pow(sin, 2 / n);
		double nx = Math.pow(ax, n - 1) / w;
		double nz = Math.pow(az, n - 1) / depth;
		double len = Math.hypot(nx, nz);
		nx /= len;
		nz /= len;
		double blend = nz * nz;
		double sideInset = this.flank(h) - this.flare(start, 0.6 * s.belt.at(start), h) * (1 - blend);
		double inset = sideInset * (1 - blend) + (front ? s.noseInset : s.tailInset).at(h) * blend;
		double x = w * ax - nx * inset;
		double dz = depth * az - nz * inset;
		double z = start + (front ? dz : -dz);
		double crown = (front ? s.hoodCrown * 0.55 : s.deckCrown) * (1 - ax * ax);
		double low = this.bottom(front ? start + 0.05 : start - 0.05);
		low += (s.sill - low) * Math.pow(ax, 8);
		double y = low + (s.belt.at(z) + crown - low) * h;
		return new double[] {cos < 0 ? -x : x, y, z};
	}

	/** Shoulder line on the left; h = 1 of the flank, continued around the nose and tail corners. */
	private double[] shoulder(boolean front, double t) {
		double from = front ? this.spec.aBase - 0.02 : this.spec.cBase;
		double to = front ? this.noseStart : this.tailStart;
		double straight = Math.abs(to - from);
		double corner = 0.40;
		double at = t * (straight + corner);

		if (at <= straight) {
			return this.side(from + (to - from) * at / Math.max(straight, 1e-6), 1);
		}

		return this.end(front, (at - straight) / corner * CORNER, 1);
	}

	/** Lower edge of the windscreen or rear window; r runs from right (-1) to left (1). */
	private double[] screenFoot(boolean front, double r) {
		double[] p = this.shoulder(front, 0);
		double bow = front ? this.spec.cowlBow : -this.spec.rearBow;
		double k = 1 - r * r;
		return new double[] {p[0] * r, p[1] + (front ? 0.02 : 0.015) * k, p[2] + bow * k};
	}

	/**
	 * The hood or rear deck, as a patch stretched between the shoulders, the screen and the nose or tail. r runs from
	 * right (-1) to left (1), w from the screen (0) to the leading edge (1).
	 */
	public double[] deck(boolean front, double r, double w) {
		double u = (r + 1) / 2;
		double[] left = this.shoulder(front, w);
		double[] foot = this.screenFoot(front, r);
		double[] edge = this.end(front, 1 - CORNER - u * (1 - 2 * CORNER), 1);
		double[] footCorner = this.screenFoot(front, 1);
		double[] edgeCorner = this.end(front, CORNER, 1);
		double[] p = new double[3];

		for (int i = 0; i < 3; i++) {
			double mirror = i == 0 ? -1 : 1;
			double sides = (1 - u) * mirror * left[i] + u * left[i];
			double ends = (1 - w) * foot[i] + w * edge[i];
			double corners = (1 - w) * ((1 - u) * mirror * footCorner[i] + u * footCorner[i])
					+ w * ((1 - u) * mirror * edgeCorner[i] + u * edgeCorner[i]);
			p[i] = sides + ends - corners;
		}

		double crown = front ? this.spec.hoodCrown : this.spec.deckCrown;
		double round = 1 - r * r * r * r;
		p[1] += crown * round * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, w))), 0.75);

		if (front && this.spec.crease > 0.02) {
			// A raised centre section on the sportier hoods.
			double e = 1 / (1 + Math.exp((Math.abs(r) - 0.42) * 26));
			p[1] += 0.022 * e * Math.max(0, Math.sin(Math.PI * Math.min(1, w)));
		}

		return p;
	}

	public double pillarA(double v) {
		return this.spec.aBase + (this.spec.aTop - this.spec.aBase) * v;
	}

	public double pillarC(double v) {
		return this.spec.cBase + (this.spec.cTop - this.spec.cBase) * v;
	}

	/** Left side of the greenhouse; t runs from the windscreen pillar (0) to the rear pillar (1), v from belt to roof. */
	public double[] glassSide(double t, double v) {
		CarSpec s = this.spec;
		double z = this.pillarA(v) + (this.pillarC(v) - this.pillarA(v)) * t;
		double low = s.belt.at(z);
		double high = s.roof.at(z) - 0.035;
		double base = this.half(z) - s.shoulderRadius - 0.004;
		double x = base + (s.roofHalf - base) * v + 0.030 * 4 * v * (1 - v) * 0.8;
		return new double[] {x, low + (high - low) * v, z};
	}

	/** Windscreen or rear window; r from right (-1) to left (1), v from bottom to top. */
	public double[] screen(boolean front, double r, double v) {
		CarSpec s = this.spec;
		double[] p = this.glassSide(front ? 0 : 1, v);
		double k = 1 - r * r;
		double bowLow = front ? s.cowlBow : -s.rearBow;
		double bowHigh = front ? s.roofBow : -s.roofBow * 0.7;
		double crown = 0.02 + (s.roofCrown - 0.02) * v;
		return new double[] {p[0] * r, p[1] + crown * k, p[2] + (bowLow + (bowHigh - bowLow) * v) * k};
	}

	/** Roof skin; r from right (-1) to left (1), w from the windscreen (0) to the rear (1). */
	public double[] roof(double r, double w) {
		CarSpec s = this.spec;
		double k = 1 - r * r;
		double front = s.aTop + s.roofBow * k;
		double back = s.cTop - s.roofBow * 0.7 * k;
		double z = front + (back - front) * w;
		double rail = s.roof.at(s.aTop + (s.cTop - s.aTop) * w) - 0.035;
		// Rounds over at the gutters instead of meeting the side glass at a corner.
		double round = 1 - Math.pow(Math.abs(r), 3.2);
		return new double[] {s.roofHalf * r, rail + s.roofCrown * (0.55 * k + 0.45 * round) + 0.018 * round * Math.sin(Math.PI * w), z};
	}
}
