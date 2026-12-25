package dev.crumplezone;

import dev.crumplezone.physics.SoftBody;

import java.util.HashMap;
import java.util.Map;

/** Timings and calibration numbers for the physics core. */
public final class Bench {
	private static double time(CrashLab lab, int ticks) {
		long t = System.nanoTime();
		for (int i = 0; i < ticks; i++) {
			lab.tick();
		}
		return (System.nanoTime() - t) / 1e6 / ticks;
	}

	private static void launch(SoftBody b, double kmh) {
		double[] f = CrashLab.pose(b);
		b.addVelocity(f[9] * kmh / 3.6, 0, f[11] * kmh / 3.6);
	}

	private static void head(boolean profile) {
		CrashLab lab = new CrashLab();
		SoftBody a = lab.spawn("meridian", 0, 0, 0, 0);
		SoftBody b = lab.spawn("breadbox", 0.4, 0, 16, 180);
		a.controls.occupied = b.controls.occupied = false;
		time(lab, 10);
		launch(a, 80);
		launch(b, 80);
		Map<String, Integer> hot = new HashMap<>();
		Thread main = Thread.currentThread();
		boolean[] stop = new boolean[1];
		Thread sampler = new Thread(() -> {
			while (!stop[0]) {
				StackTraceElement[] s = main.getStackTrace();
				if (s.length > 0) {
					hot.merge(s[0].getClassName().replaceAll(".*\\.", "") + "." + s[0].getMethodName() + ":" + s[0].getLineNumber() / 10 * 10, 1, Integer::sum);
				}
				try {
					Thread.sleep(2);
				} catch (InterruptedException e) {
					return;
				}
			}
		});
		System.out.printf("head-on: approach %.2f ms", time(lab, 6));
		double worst = 0;
		for (int i = 0; i < 20; i++) {
			worst = Math.max(worst, time(lab, 1));
		}
		System.out.printf(", worst crash tick %.2f ms", worst);
		if (profile) {
			sampler.start();
		}
		System.out.printf(", tangled %.2f ms, %d bodies, calm %d %d%n", time(lab, 160), lab.bodies.size(), a.calmTicks, b.calmTicks);
		stop[0] = true;
		if (!profile) {
			for (int s = 0; s < 6; s++) {
				lab.run(3);
				StringBuilder t = new StringBuilder();
				for (SoftBody q : lab.bodies) {
					double e = 0;
					double f = 0;
					double w = 0;
					for (int i : q.active) {
						double v2 = q.vx[i] * q.vx[i] + q.vy[i] * q.vy[i] + q.vz[i] * q.vz[i];
						e += v2 * q.lattice.mass[i];
						w += q.lattice.mass[i];
						f = Math.max(f, v2);
					}
					t.append(String.format("  %.0fkg rms %.3f max %.2f calm %d", w, Math.sqrt(e / w), Math.sqrt(f), q.calmTicks));
				}
				System.out.println("   " + t);
			}
		}
		if (profile) {
			hot.entrySet().stream().sorted((p, q) -> q.getValue() - p.getValue()).limit(16).forEach(e -> System.out.println("   " + e.getValue() + " " + e.getKey()));
		}
	}

	public static void main(String[] args) {
		if (args.length > 0) {
			head(false);
			return;
		}
		for (int k = 0; k < 2; k++) {
			head(k == 1);
		}
		for (String id : new String[] {"meridian", "stiletto", "pip", "packmule", "breadbox", "goliath"}) {
			CrashLab lab = new CrashLab();
			SoftBody b = lab.spawn(id, 0, 0, 0, 0);
			b.controls.occupied = false;
			double ms = time(lab, 60);
			int calmAt = -1;
			for (int i = 0; i < 400 && calmAt < 0; i++) {
				lab.tick();
				if (b.calmTicks > 40) {
					calmAt = i + 60;
				}
			}
			StringBuilder s = new StringBuilder();
			for (int kmh : new int[] {20, 40, 60, 90, 130}) {
				CrashLab w = new CrashLab();
				w.blocks = (x, y, z) -> y < 0 || z >= 12 ? 1 : 0;
				SoftBody c = w.spawn(id, 0, 0, 0, 0);
				time(w, 5);
				launch(c, kmh);
				double g = 0;
				for (int i = 0; i < 40; i++) {
					w.tick();
					g = Math.max(g, c.peakG);
				}
				s.append(String.format(" %d:%.0fg", kmh, g));
			}
			System.out.printf("%-9s parked %.2f ms, asleep after %d ticks; wall%s%n", id, ms, calmAt, s);
			if (calmAt < 0) {
				double v = 0;
				int n = 0;
				for (int i : b.active) {
					double w = Math.hypot(Math.hypot(b.vx[i], b.vy[i]), b.vz[i]);
					if (w > v) {
						v = w;
						n = i;
					}
				}
				System.out.printf("          restless: %.3f m/s at node %d (%.2f %.2f %.2f) part %d, body %.3f m/s%n", v, n, b.lattice.x[n], b.lattice.y[n], b.lattice.z[n], b.lattice.nodePart[n], CrashLab.speed(b));
			}
		}
	}
}
