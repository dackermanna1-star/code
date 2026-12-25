package dev.crumplezone;

import dev.crumplezone.physics.SoftBody;

/** Renders a few standard crashes to PNG. */
public final class CrashShots {
	static SoftBody launch(CrashLab l, String id, double x, double z, double yaw, double v) {
		SoftBody b = l.spawn(id, x, 0.02, z, yaw);
		return b;
	}

	static void go(SoftBody b, double yaw, double v) {
		double a = Math.toRadians(yaw);
		b.addVelocity(-Math.sin(a) * v, 0, Math.cos(a) * v);
		for (var w : b.wheels) {
			w.spin = v / w.mount.radius;
		}
	}

	static void report(String name, CrashLab l) {
		StringBuilder s = new StringBuilder(name + ": bodies " + l.bodies.size() + " resets " + l.resets + " blocks " + l.gone.size() + " |");
		for (int i = 0; i < l.bodies.size(); i++) {
			SoftBody d = l.bodies.get(i);
			if (d.isDebris()) {
				s.append(' ').append(d.lattice.parts.get(d.lattice.nodePart[d.active[0]]).name()).append(':').append(d.active.length);
			} else {
				s.append(String.format(" [%s broken %d health %.2f]", d.spec.id, CrashLab.brokenBeams(d), d.power.engineHealth));
			}
		}
		System.out.println(s);
	}

	public static void main(String[] a) throws Exception {
		String out = a[0];
		String only = a.length > 1 ? a[1] : "";
		if (only.isEmpty() || only.contains("wall")) {
			for (double v : new double[] {10, 18, 28}) {
				CrashLab l = new CrashLab();
				l.blocks = (x, y, z) -> y < 0 || z >= 5 && y < 3 ? 1 : 0;
				SoftBody b = l.spawn("meridian", 0.5, 0.02, 0.5, 0);
				l.run(0.4);
				go(b, 0, v);
				l.run(1.5);
				report("wall " + v, l);
				double[] p = CrashLab.pose(b);
				Preview.shot(l.bodies, p[0], 0, p[2] + 0.8, 50, 14, 7.5, 0.7, out + "/wall" + (int) v + ".png");
			}
		}
		if (only.isEmpty() || only.contains("offset")) {
			CrashLab l = new CrashLab();
			l.blocks = (x, y, z) -> y < 0 || z >= 5 && z < 6 && x == 1 && y < 3 ? 1 : 0;
			SoftBody b = l.spawn("stiletto", 0.5, 0.02, 0.5, 0);
			l.run(0.4);
			go(b, 0, 22);
			l.run(2.5);
			report("offset pillar 79 km/h", l);
			double[] p = CrashLab.pose(b);
			Preview.shot(l.bodies, p[0], 0, p[2], Math.toDegrees(Math.atan2(-p[9], p[11])) * -1 + 40, 16, 9, 0.7, out + "/offset.png");
		}
		if (only.isEmpty() || only.contains("headon")) {
			CrashLab l = new CrashLab();
			SoftBody b = l.spawn("pip", 0.2, 0.02, -6, 0);
			SoftBody c = l.spawn("packmule", 0.9, 0.02, 6, 180);
			l.run(0.4);
			go(b, 0, 17);
			go(c, 180, 17);
			l.run(2.5);
			report("head-on", l);
			double[] p = CrashLab.pose(b);
			double[] q = CrashLab.pose(c);
			Preview.shot(l.bodies, (p[0] + q[0]) / 2, 0, (p[2] + q[2]) / 2, 120, 18, 13, 0.7, out + "/headon.png");
		}
		if (only.isEmpty() || only.contains("roll")) {
			CrashLab l = new CrashLab();
			SoftBody b = l.spawn("breadbox", 0.5, 3.5, 0, 0);
			for (int i : b.active) {
				double dx = b.px[i] - 0.5;
				double dy = b.py[i] - 4.3;
				b.vx[i] = 12 - dy * 5;
				b.vy[i] = dx * 5;
				b.vz[i] = 6;
			}
			l.run(5);
			report("rollover", l);
			double[] p = CrashLab.pose(b);
			Preview.shot(l.bodies, p[0], 0, p[2], 40, 20, 12, 1, out + "/roll.png");
		}
		if (only.isEmpty() || only.contains("crushed")) {
			CrashLab l = new CrashLab();
			SoftBody c = l.spawn("meridian", 0.5, 0.02, 0, 90);
			SoftBody b = l.spawn("goliath", 0.5, 0.02, -7, 0);
			l.run(0.4);
			go(b, 0, 9);
			b.power.start();
			b.controls.throttle = 0.5;
			l.run(2.6);
			report("monster truck", l);
			double[] p = CrashLab.pose(c);
			Preview.shot(l.bodies, p[0], 0, p[2] + 1, 60, 14, 15, 1, out + "/crushed.png");
		}
		if (only.isEmpty() || only.contains("side")) {
			CrashLab l = new CrashLab();
			SoftBody c = l.spawn("meridian", 0.5, 0.02, 0, 90);
			SoftBody b = l.spawn("breadbox", 0.5, 0.02, -7, 0);
			l.run(0.4);
			go(b, 0, 16);
			l.run(2.5);
			report("t-bone", l);
			double[] p = CrashLab.pose(c);
			Preview.shot(l.bodies, p[0], 0, p[2], 140, 20, 13, 0.7, out + "/side.png");
		}
	}
}
