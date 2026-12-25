package dev.crumplezone;

import dev.crumplezone.physics.Pose;
import dev.crumplezone.physics.SoftBody;
import dev.crumplezone.physics.Solver;
import dev.crumplezone.physics.Terrain;
import dev.crumplezone.vehicle.VehicleCatalog;

import java.util.ArrayList;
import java.util.List;

/** Runs vehicles through scripted scenarios without Minecraft. */
public final class CrashLab {
	public interface Blocks {
		/** 0 air, 1 indestructible, otherwise a breakable block with this strength in newtons. */
		float at(int x, int y, int z);
	}

	public final List<SoftBody> bodies = new ArrayList<>();
	public final List<Terrain> terrains = new ArrayList<>();
	public Blocks blocks = (x, y, z) -> y < 0 ? 1 : 0;
	public final java.util.Set<Long> gone = new java.util.HashSet<>();
	public int resets;
	public double time;

	public SoftBody spawn(String id, double x, double y, double z, double yawDeg) {
		VehicleCatalog.Model m = VehicleCatalog.get(id);
		SoftBody b = new SoftBody(m.lattice(), m.spec());
		b.place(x, y, z, Math.toRadians(yawDeg));
		b.controls.occupied = true;
		bodies.add(b);
		terrains.add(new Terrain());
		return b;
	}

	private void fill(SoftBody b, Terrain t) {
		int x0 = (int) Math.floor(b.minX) - 3;
		int y0 = (int) Math.floor(b.minY) - 3;
		int z0 = (int) Math.floor(b.minZ) - 3;
		t.reset(x0, y0, z0, (int) Math.floor(b.maxX) + 4 - x0, (int) Math.floor(b.maxY) + 4 - y0, (int) Math.floor(b.maxZ) + 4 - z0);
		for (int y = 0; y < t.ny; y++) {
			for (int z = 0; z < t.nz; z++) {
				for (int x = 0; x < t.nx; x++) {
					float s = gone.contains(key(x0 + x, y0 + y, z0 + z)) ? 0 : blocks.at(x0 + x, y0 + y, z0 + z);
					if (s != 0) {
						int i = (y * t.nz + z) * t.nx + x;
						t.type[i] = Terrain.FULL;
						t.surface[i] = Terrain.ROAD;
						t.strength[i] = s == 1 ? 1e9f : s;
					}
				}
			}
		}
	}

	static long key(int x, int y, int z) {
		return ((long) x & 0xFFFFF) << 40 | ((long) y & 0xFFFFF) << 20 | (long) z & 0xFFFFF;
	}

	public void tick() {
		for (int i = 0; i < bodies.size(); i++) {
			fill(bodies.get(i), terrains.get(i));
		}
		new Solver(bodies, terrains).run(SoftBody.STEPS_PER_TICK, 1, null);
		List<SoftBody> extra = new ArrayList<>();
		for (int i = 0; i < bodies.size(); i++) {
			SoftBody b = bodies.get(i);
			Terrain t = terrains.get(i);
			for (int q = 0; q < t.broken.size; q++) {
				int c = t.broken.get(q);
				gone.add(key(t.cellX(c), t.cellY(c), t.cellZ(c)));
			}
			if (!b.endTick()) {
				resets++;
			}
			if (b.topologyChanged) {
				b.topologyChanged = false;
				int[] count = new int[1];
				int[] g = b.components(count);
				int main = g[b.lattice.cabinNodes[0]] >= 0 ? g[b.lattice.cabinNodes[0]] : g[b.active[0]];
				for (int c = 0; c < count[0]; c++) {
					if (c != main) {
						extra.add(b.split(g, c));
					}
				}
			}
		}
		for (SoftBody e : extra) {
			bodies.add(e);
			terrains.add(new Terrain());
		}
		time += 0.05;
	}

	public void run(double seconds) {
		int n = (int) Math.round(seconds * 20);
		for (int i = 0; i < n; i++) {
			tick();
		}
	}

	public static double speed(SoftBody b) {
		double[] v = b.velocity();
		return Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
	}

	public static double[] pose(SoftBody b) {
		double[] p = new double[12];
		Pose.of(b, p);
		return p;
	}

	public static double maxStretch(SoftBody b) {
		double worst = 0;
		for (int i = 0; i < b.lattice.beams; i++) {
			if (!b.broken[i] && b.lattice.beamType[i] == 0 && b.lattice.beamLatch[i] < 0) {
				worst = Math.max(worst, Math.abs(b.rest[i] / b.lattice.rest[i] - 1));
			}
		}
		return worst;
	}

	public static int brokenBeams(SoftBody b) {
		int n = 0;
		for (int i = 0; i < b.lattice.beams; i++) {
			if (b.broken[i]) {
				n++;
			}
		}
		return n;
	}

	public static void main(String[] a) {
		String only = a.length > 0 ? a[0] : "";
		for (VehicleCatalog.Model m : VehicleCatalog.all()) {
			String id = m.spec().id;
			if (!only.isEmpty() && !only.equals(id)) {
				continue;
			}
			System.out.printf("%n== %s: %d nodes, %d beams, %d tris, mass %.0f%n", id, m.lattice().nodes, m.lattice().beams, m.lattice().tris,
					new SoftBody(m.lattice(), m.spec()).totalMass());
			settle(id);
			drag(id);
			corner(id);
			for (double v : new double[] {4, 10, 17, 28}) {
				wall(id, v);
			}
		}
	}

	static void settle(String id) {
		CrashLab l = new CrashLab();
		SoftBody b = l.spawn(id, 0.5, 0.02, 0.5, 0);
		long t0 = System.nanoTime();
		l.run(4);
		double ms = (System.nanoTime() - t0) / 1e6 / 80;
		double[] p = pose(b);
		System.out.printf("settle: y %.3f pitch %.2f roll %.2f speed %.4f loads %.0f %.0f %.0f %.0f strain %.4f broken %d resets %d  %.2f ms/tick%n", p[1],
				Math.toDegrees(Math.asin(p[10])), Math.toDegrees(Math.asin(p[4])), speed(b), b.wheels[0].load, b.wheels[1].load, b.wheels[2].load, b.wheels[3].load,
				maxStretch(b), brokenBeams(b), l.resets, ms);
	}

	static void drag(String id) {
		CrashLab l = new CrashLab();
		SoftBody b = l.spawn(id, 0.5, 0.02, 0.5, 0);
		l.run(1);
		b.power.start();
		l.run(1);
		b.controls.throttle = 1;
		double t60 = -1;
		double t100 = -1;
		StringBuilder sb = new StringBuilder();
		double start = l.time;
		for (int i = 0; i < 20 * 25; i++) {
			l.tick();
			double kmh = b.power.speed * 3.6;
			if (i % 40 == 39) {
				sb.append(String.format("%.0f(%d,%.0f) ", kmh, b.power.gear, b.power.rpm()));
			}
			if (t60 < 0 && kmh > 60) {
				t60 = l.time - start;
			}
			if (t100 < 0 && kmh > 100) {
				t100 = l.time - start;
			}
		}
		double[] p = pose(b);
		double top = b.power.speed * 3.6;
		b.controls.throttle = 0;
		b.controls.brake = 1;
		double v0 = b.power.speed;
		double z0 = p[2];
		int n = 0;
		while (b.power.speed > 0.3 && n++ < 400) {
			l.tick();
		}
		System.out.printf("drag: 0-60 %.1fs 0-100 %.1fs after25s %.0f km/h drift x %.2f; brake %.1f->0 in %.1f m (%.2f g) resets %d strain %.3f%n   %s%n", t60, t100, top, p[0] - 0.5, v0,
				pose(b)[2] - z0, v0 * v0 / 2 / Math.max(0.1, pose(b)[2] - z0) / 9.81, l.resets, maxStretch(b), sb);
	}

	static void corner(String id) {
		CrashLab l = new CrashLab();
		SoftBody b = l.spawn(id, 0.5, 0.02, 0.5, 0);
		l.run(0.5);
		b.power.start();
		b.addVelocity(0, 0, 15);
		for (var w : b.wheels) {
			w.spin = 15 / w.mount.radius;
		}
		b.controls.throttle = 0.35;
		b.controls.steer = 1;
		double maxRoll = 0;
		double maxLat = 0;
		double maxSlip = 0;
		double[] prev = b.velocity();
		for (int i = 0; i < 100; i++) {
			l.tick();
			double[] p = pose(b);
			double[] v = b.velocity();
			maxRoll = Math.max(maxRoll, Math.abs(Math.toDegrees(Math.asin(p[4]))));
			if (i > 10) {
				maxLat = Math.max(maxLat, Math.hypot(v[0] - prev[0], v[2] - prev[2]) / 0.05 / 9.81);
				maxSlip = Math.max(maxSlip, Math.abs(Math.toDegrees(Math.atan2(b.power.lateral, b.power.speed))));
			}
			prev = v;
		}
		double[] p = pose(b);
		System.out.printf("corner from 54 km/h: lat %.2f g, roll %.1f deg, slip %.1f deg, up.y %.2f, end %.0f km/h at (%.1f, %.1f) resets %d%n", maxLat, maxRoll, maxSlip, p[7],
				b.power.speed * 3.6, p[0], p[2], l.resets);
	}

	static void wall(String id, double v) {
		CrashLab l = new CrashLab();
		l.blocks = (x, y, z) -> y < 0 || z >= 5 ? 1 : 0;
		SoftBody b = l.spawn(id, 0.5, 0.02, 0.5, 0);
		l.run(0.5);
		double nose = nose(b);
		b.addVelocity(0, 0, v);
		for (var w : b.wheels) {
			w.spin = v / w.mount.radius;
		}
		double g = 0;
		double min = 9;
		for (int i = 0; i < 50; i++) {
			l.tick();
			g = Math.max(g, b.peakG);
			min = Math.min(min, nose(b));
		}
		StringBuilder parts = new StringBuilder();
		for (int i = 1; i < l.bodies.size(); i++) {
			SoftBody d = l.bodies.get(i);
			parts.append(b.lattice.parts.get(b.lattice.nodePart[d.active[0]]).name()).append(':').append(d.active.length).append(' ');
		}
		double[] vv = b.velocity();
		System.out.printf("wall %3.0f km/h: crush %.2f m (dyn %.2f) of %.2f, cabin shrink %.3f, peak %.0f g, rebound %.1f m/s, broken %d, engine %.2f, resets %d, loose [%s] wheels off %d%n", v * 3.6,
				nose - nose(b), nose - min, nose, cabin(b), g, -vv[2], brokenBeams(b), b.strain(b.lattice.radiatorBeams), l.resets, parts,
				java.util.Arrays.stream(b.wheels).filter(w -> !w.present || w.detached).count());
	}

	/** Distance from the seat to the front-most structural node. */
	static double nose(SoftBody b) {
		double[] p = pose(b);
		double m = -9;
		for (int i : b.active) {
			if (b.lattice.nodePart[i] == 0) {
				m = Math.max(m, (b.px[i] - p[0]) * p[9] + (b.py[i] - p[1]) * p[10] + (b.pz[i] - p[2]) * p[11]);
			}
		}
		return m - b.spec.frontSeatZ;
	}

	static double cabin(SoftBody b) {
		int f = b.lattice.refFront[0];
		int r = b.lattice.refRear[0];
		return b.lattice.z[f] - b.lattice.z[r] - Math.sqrt(Math.pow(b.px[f] - b.px[r], 2) + Math.pow(b.py[f] - b.py[r], 2) + Math.pow(b.pz[f] - b.pz[r], 2));
	}
}
