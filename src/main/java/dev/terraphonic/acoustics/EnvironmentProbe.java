package dev.terraphonic.acoustics;

import java.util.Arrays;

/**
 * Estimates the reverberant character of a space by bouncing rays off its walls and feeding the
 * statistics into Eyring's formula: RT60 = 0.161 V / (-S ln(1 - a)), with 4V/S equal to the mean
 * free path that the rays measure directly. Openings count as perfect absorbers.
 */
public final class EnvironmentProbe {
	private static final double SPEED_OF_SOUND = 343;
	private static final double MAX = AcousticView.MAX_RAY;
	private static final double GOLDEN = Math.PI * (3 - Math.sqrt(5));

	private final AcousticView.Hit hit = new AcousticView.Hit();

	public ListenerEnvironment probe(AcousticView view, double x, double y, double z, int rays, int bounces) {
		double pathSum = 0;
		int segments = 0;
		double absorbLow = 0;
		double absorbHigh = 0;
		int reflections = 0;
		int escaped = 0;
		int upward = 0;
		int upwardOpen = 0;
		double nearSum = 0;
		int nearCount = 0;
		double hardSum = 0;
		double echoSum = 0;
		double echoDistance = 0;
		double[] first = new double[rays];
		double longest = 0;
		double bestX = 1;
		double bestY = 0;
		double bestZ = 0;

		for (int i = 0; i < rays; i++) {
			double dy = 1 - 2 * (i + 0.5) / rays;
			double r = Math.sqrt(1 - dy * dy);
			double dx = Math.cos(GOLDEN * i) * r;
			double dz = Math.sin(GOLDEN * i) * r;
			double px = x;
			double py = y;
			double pz = z;
			boolean up = dy > 0.15;
			if (up) {
				upward++;
			}
			for (int b = 0; b <= bounces; b++) {
				view.cast(px, py, pz, dx, dy, dz, MAX, hit);
				if (b == 0) {
					double d = hit.hit ? hit.distance : MAX;
					first[i] = d;
					if (d > longest) {
						longest = d;
						bestX = dx;
						bestY = dy;
						bestZ = dz;
					}
					if (hit.hit) {
						if (d < 34) {
							nearSum += d;
							nearCount++;
						}
						if (d > 14 && Math.abs(dy) < 0.55) {
							double s = 1 - hit.material.absorptionHigh;
							echoSum += s;
							echoDistance += s * d;
						}
					}
				}
				if (!hit.hit) {
					escaped++;
					if (b == 0 && up) {
						upwardOpen++;
					}
					// Only charge the part of the flight that belongs to this space.
					pathSum += Math.min(MAX, 24);
					segments++;
					break;
				}
				pathSum += hit.distance;
				segments++;
				reflections++;
				absorbLow += hit.material.absorptionLow;
				absorbHigh += hit.material.absorptionHigh;
				hardSum += 1 - Math.min(1, hit.material.absorptionHigh * 1.6);
				px += dx * (hit.distance - 1e-3);
				py += dy * (hit.distance - 1e-3);
				pz += dz * (hit.distance - 1e-3);
				// Specular bounce, slightly roughened: Minecraft's walls are flat, real ones are not.
				double jitter = 0.35 * Math.sin(i * 12.9898 + b * 78.233);
				if (hit.axis == 0) {
					dx = -dx;
					dy += jitter;
				} else if (hit.axis == 1) {
					dy = -dy;
					dz += jitter;
				} else {
					dz = -dz;
					dx += jitter;
				}
				double n = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
				dx *= n;
				dy *= n;
				dz *= n;
			}
		}

		// One ray slipping out through an open door must not turn a bedroom into a canyon: distances count
		// up to twice what nine rays in ten stay within. The long axis of a real tunnel survives that.
		double[] sorted = first.clone();
		Arrays.sort(sorted);
		double reach = 2 * sorted[rays * 9 / 10];
		// Direction tensor weighted by distance cubed: one long axis is a tunnel, two a low hall, three a room.
		double cubeSum = 0;
		double txx = 0;
		double tyy = 0;
		double tzz = 0;
		double txy = 0;
		double txz = 0;
		double tyz = 0;
		for (int i = 0; i < rays; i++) {
			double dy = 1 - 2 * (i + 0.5) / rays;
			double r = Math.sqrt(1 - dy * dy);
			double dx = Math.cos(GOLDEN * i) * r;
			double dz = Math.sin(GOLDEN * i) * r;
			double d = Math.min(first[i], reach);
			double w = d * d * d;
			cubeSum += w;
			txx += w * dx * dx;
			tyy += w * dy * dy;
			tzz += w * dz * dz;
			txy += w * dx * dy;
			txz += w * dx * dz;
			tyz += w * dy * dz;
		}

		double freePath = pathSum / Math.max(1, segments);
		double events = Math.max(1, reflections + escaped);
		double alphaLow = Math.min(0.99, (absorbLow + escaped) / events);
		double alphaHigh = Math.min(0.995, (absorbHigh + escaped) / events);
		double air = 0.007; // high-frequency absorption by the air itself, per metre
		double low = 0.0402 * freePath / Math.max(0.012, -Math.log(1 - alphaLow));
		double high = 0.0402 * freePath / (-Math.log(1 - alphaHigh) + air * freePath);
		double enclosure = 1 - (double) escaped / rays;
		double decay = audible(low);
		double tunnel = enclosure * Math.clamp((elongation(txx, tyy, tzz, txy, txz, tyz) - 0.25) / 0.35, 0, 1);
		double near = nearCount == 0 ? 34 : nearSum / nearCount;
		return new ListenerEnvironment(
				(float) enclosure,
				upward == 0 ? 0 : (float) upwardOpen / upward,
				(float) decay,
				(float) Math.clamp(high / Math.max(0.05, low), 0.12, 1.2),
				(float) freePath,
				(float) (4.18879 * cubeSum / rays),
				(float) (2 * near / SPEED_OF_SOUND),
				(float) tunnel,
				(float) Math.clamp(echoSum / rays * 1.6, 0, 1),
				(float) (echoSum > 0 ? 2 * echoDistance / echoSum / SPEED_OF_SOUND : 0.3),
				reflections == 0 ? 0.3f : (float) (hardSum / reflections),
				(float) bestX, (float) bestY, (float) bestZ, (float) longest);
	}

	/** (largest - middle eigenvalue) / trace of a symmetric 3x3 matrix: 1 for a line, 0 for a plane or ball. */
	private static double elongation(double xx, double yy, double zz, double xy, double xz, double yz) {
		double trace = xx + yy + zz;
		double q = trace / 3;
		double off = xy * xy + xz * xz + yz * yz;
		double p = Math.sqrt(((xx - q) * (xx - q) + (yy - q) * (yy - q) + (zz - q) * (zz - q) + 2 * off) / 6);
		if (p < 1e-9 * trace || trace <= 0) {
			return 0;
		}
		double a = (xx - q) / p;
		double b = (yy - q) / p;
		double c = (zz - q) / p;
		double d = xy / p;
		double e = xz / p;
		double f = yz / p;
		double halfDeterminant = (a * (b * c - f * f) - d * (d * c - f * e) + e * (d * f - b * e)) / 2;
		double angle = Math.acos(Math.clamp(halfDeterminant, -1, 1)) / 3;
		double largest = q + 2 * p * Math.cos(angle);
		double smallest = q + 2 * p * Math.cos(angle + 2 * Math.PI / 3);
		double middle = trace - largest - smallest;
		return (largest - middle) / trace;
	}

	/**
	 * Calculated decay times are kept as they are up to three seconds. Beyond that, block worlds lack the
	 * cracks and rubble that calm real halls and caves, and several seconds of ringing would smear every
	 * footstep, so they flatten towards five and a half. A bigger space still always rings longer.
	 */
	static double audible(double seconds) {
		return seconds <= 3 ? Math.max(0.1, seconds) : 3 + 2.5 * (1 - Math.exp((3 - seconds) / 2.5));
	}
}
