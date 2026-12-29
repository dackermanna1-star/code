package dev.terraphonic.acoustics;

/**
 * Works out how a single source is heard: straight through whatever is in the way, around it through
 * openings, damped by air and distance, and how strongly it excites the reverbs.
 *
 * <p>Not thread-safe; every thread that solves keeps its own instance.
 */
public final class SourceSolver {
	/** Everything about the listener's side that is shared by all sources in one pass. */
	public record Scene(AcousticView view, PropagationField field, ListenerEnvironment environment,
			double x, double y, double z, int occlusionRays, boolean propagation, float reverb, float damping, boolean submerged) {
	}

	private static final double[][] OFFSETS = {{0, 0}, {0.7, 0}, {-0.7, 0}, {0, 0.7}, {0, -0.7}};

	private final PropagationField.Path path = new PropagationField.Path();
	private final AcousticView.Hit hit = new AcousticView.Hit();

	/**
	 * @param range distance at which the engine's linear attenuation reaches zero, or 0 if the sound is not attenuated
	 */
	public void solve(Scene scene, double sx, double sy, double sz, double range, SourceAcoustics out) {
		double dx = sx - scene.x;
		double dy = sy - scene.y;
		double dz = sz - scene.z;
		double distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
		out.shiftX = out.shiftY = out.shiftZ = 0;

		double directLow = 1;
		double directHigh = 1;
		boolean blocked = false;
		if (scene.occlusionRays > 0 && distance > 0.9 && distance < 160) {
			// Several slightly offset rays: a source peeking past an edge is only partly shadowed.
			double inv = 1 / distance;
			double sideX = -dz * inv;
			double sideZ = dx * inv;
			double side = Math.sqrt(sideX * sideX + sideZ * sideZ);
			if (side < 1e-3) {
				sideX = 1;
				side = 1;
			}
			sideX /= side;
			sideZ /= side;
			double low = 0;
			double high = 0;
			int rays = Math.min(scene.occlusionRays, OFFSETS.length);
			for (int i = 0; i < rays; i++) {
				double u = OFFSETS[i][0];
				double v = OFFSETS[i][1];
				long loss = scene.view.loss(scene.x, scene.y, scene.z, sx + sideX * u, sy + v, sz + sideZ * u, false);
				double weight = i == 0 ? 1 : 0.5;
				low += weight * Math.pow(10, -AcousticView.lowBand(loss) / 10);
				high += weight * Math.pow(10, -AcousticView.highBand(loss) / 10);
				if (i == 0 && loss == 0 && rays > 1) {
					low = high = 1 + 0.5 * (rays - 1); // plain view, no need to look further
					break;
				}
			}
			double total = 1 + 0.5 * (rays - 1);
			directLow = low / total;
			directHigh = high / total;
			// Leaves weaken the straight path without closing it; only solid obstacles have a way around.
			blocked = directLow < 0.75 && !scene.view.clear(scene.x, scene.y, scene.z, sx, sy, sz);
		}

		// Sound finds its way around: compare the shortcut through the wall with the detour through air.
		double detour = 0;
		double detourHigh = 0;
		double apparent = distance;
		if (blocked && scene.propagation && scene.field.find(scene.view, sx, sy, sz, scene.x, scene.y, scene.z, path)) {
			double bend = path.bend / Math.PI;
			double extra = Math.max(0, path.length - distance);
			double lossLow = 1.2 + 8 * bend + 0.16 * extra;
			double lossHigh = 4 + 18 * bend + 0.32 * extra;
			detour = Math.pow(10, -lossLow / 10);
			detourHigh = Math.pow(10, -lossHigh / 10);
			double hx = path.x - scene.x;
			double hy = path.y - scene.y;
			double hz = path.z - scene.z;
			double head = Math.max(0.5, Math.sqrt(hx * hx + hy * hy + hz * hz));
			double w = detour / (detour + directLow);
			double inv = 1 / Math.max(distance, 1e-3);
			double mx = dx * inv * (1 - w) + hx / head * w;
			double my = dy * inv * (1 - w) + hy / head * w;
			double mz = dz * inv * (1 - w) + hz / head * w;
			double m = Math.sqrt(mx * mx + my * my + mz * mz);
			if (m > 0.05) {
				apparent = distance + (path.length - distance) * w;
				double scale = apparent / m;
				out.shiftX = (float) (mx * scale - dx);
				out.shiftY = (float) (my * scale - dy);
				out.shiftZ = (float) (mz * scale - dz);
			}
		}

		out.distance = (float) apparent;
		double low = Math.min(1, directLow + detour);
		double high = Math.min(low, directHigh + detourHigh);
		double gain = Math.sqrt(low);
		double gainHf = Math.sqrt(high / Math.max(low, 1e-9));

		// Air soaks up treble with distance: about 3 dB at 5 kHz per 40 blocks, exaggerated a little
		// because Minecraft's distances are compressed.
		gainHf *= Math.pow(10, -apparent * 0.075 / 20);

		if (range > 0) {
			// OpenAL itself fades in a straight line to zero at `range`. Multiplying that by a softened
			// inverse-distance law gives the quick loss up close and long quiet tail of real sound,
			// while everything still falls silent exactly where vanilla would.
			double reference = Math.min(4, range * 0.2);
			double inverse = reference / (reference + Math.max(0, apparent - reference) * 0.55);
			gain *= 0.35 + 0.65 * inverse;
		}

		if (scene.submerged) {
			gainHf *= 0.12;
			gain *= 0.75;
		}
		gainHf *= scene.damping;
		out.gain = (float) Math.clamp(gain, 0, 1);
		out.gainHf = (float) Math.clamp(gainHf, 0.002, 1);

		solveReverb(scene, sx, sy, sz, distance, low, high, range, out);
	}

	private void solveReverb(Scene scene, double sx, double sy, double sz, double distance, double low, double high, double range, SourceAcoustics out) {
		if (scene.reverb <= 0) {
			out.room = out.hall = out.echo = 0;
			return;
		}
		ListenerEnvironment here = scene.environment;
		// Energy reaching the listener's space; reverberation is diffuse so occlusion bites less.
		double excite = Math.pow(low, 0.35);
		double falloff = range > 0 ? Math.sqrt(Math.max(0, 1 - distance / range)) : 1;
		// A room answers with the same loudness wherever the source is, while the dry sound fades with
		// distance. Holding back a little up close keeps one's own footsteps from sounding distant.
		double wet = Math.clamp(0.6 + distance / 25, 0.6, 1);
		double roomGain = Math.pow(here.enclosure(), 1.6);
		out.room = (float) Math.clamp(scene.reverb * roomGain * excite * falloff * wet, 0, 1);

		// Is the source itself in a bigger, livelier space than the listener?
		double there = distance < 2 || distance > 56 ? 0 : localReverberance(scene.view, sx, sy, sz);
		double surplus = Math.max(0, there - Math.pow(here.enclosure(), 1.6) * Math.min(1, here.decay() / 5));
		out.hall = (float) Math.clamp(scene.reverb * surplus * excite * falloff * 0.8, 0, 1);
		out.echo = (float) Math.clamp(scene.reverb * here.echo() * here.skyOpenness() * excite * falloff * wet * 0.55, 0, 1);
		out.wetHf = (float) Math.clamp(Math.pow(high / Math.max(1e-9, low), 0.25) * Math.pow(10, -distance * 0.05 / 20) * (scene.submerged ? 0.2 : 1), 0.01, 1);
	}

	/** Cheap look around the source: 0 for open air or a small dead room, 1 for a big stone hall. */
	private double localReverberance(AcousticView view, double x, double y, double z) {
		double sum = 0;
		int enclosed = 0;
		for (int i = 0; i < 10; i++) {
			double dy = 1 - 2 * (i + 0.5) / 10;
			double r = Math.sqrt(1 - dy * dy);
			view.cast(x, y + 0.6, z, Math.cos(2.39996 * i) * r, dy, Math.sin(2.39996 * i) * r, 40, hit);
			if (hit.hit) {
				enclosed++;
				sum += hit.distance * (1 - hit.material.absorptionLow * 2.5) * (1 - hit.material.absorptionHigh);
			}
		}
		double closed = enclosed / 10.0;
		return closed * closed * closed * Math.clamp(sum / 10 / 9, 0, 1);
	}
}
