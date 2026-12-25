package dev.crumplezone;

import dev.crumplezone.physics.SoftBody;
import dev.crumplezone.vehicle.VehicleCatalog;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PhysicsTest {
	static Stream<String> cars() {
		return VehicleCatalog.all().stream().map(m -> m.spec().id);
	}

	private static void launch(SoftBody b, double kmh) {
		double[] f = CrashLab.pose(b);
		b.addVelocity(f[9] * kmh / 3.6, 0, f[11] * kmh / 3.6);
	}

	private static double z(SoftBody b) {
		return CrashLab.pose(b)[2];
	}

	private static double up(SoftBody b) {
		return CrashLab.pose(b)[7];
	}

	@ParameterizedTest
	@MethodSource("cars")
	void parkedCarStaysPutAndFallsAsleep(String id) {
		CrashLab lab = new CrashLab();
		SoftBody b = lab.spawn(id, 0, 0, 0, 0);
		b.controls.occupied = false;
		lab.run(12);
		assertEquals(0, CrashLab.brokenBeams(b), "broken beams");
		assertEquals(0, z(b), 0.15, "rolled away");
		assertTrue(up(b) > 0.99, "upright");
		assertTrue(b.calmTicks > 40, "never settled");
	}

	@ParameterizedTest
	@MethodSource("cars")
	void drivesAndStops(String id) {
		CrashLab lab = new CrashLab();
		SoftBody b = lab.spawn(id, 0, 0, 0, 0);
		lab.run(1);
		b.power.start();
		b.controls.throttle = 1;
		lab.run(6);
		assertTrue(CrashLab.speed(b) > 11, "only reached " + CrashLab.speed(b) * 3.6 + " km/h");
		assertEquals(0, CrashLab.brokenBeams(b), "broken beams");
		b.controls.throttle = 0;
		b.controls.handbrake = true;
		b.controls.brake = 1;
		double before = z(b);
		double v = CrashLab.speed(b);
		for (int i = 0; i < 160 && CrashLab.speed(b) > 0.7; i++) {
			lab.tick();
		}
		assertTrue(CrashLab.speed(b) <= 0.7, "still rolling");
		assertTrue(z(b) - before < v * v / (2 * 4.5), "took " + (z(b) - before) + " m to stop from " + v * 3.6 + " km/h");
	}

	@ParameterizedTest
	@MethodSource("cars")
	void wallCrumplesTheFrontButNotTheRest(String id) {
		CrashLab lab = new CrashLab();
		lab.blocks = (x, y, z) -> y < 0 || z >= 12 ? 1 : 0;
		SoftBody b = lab.spawn(id, 0, 0, 0, 0);
		b.controls.occupied = false;
		lab.run(0.3);
		launch(b, 80);
		lab.run(3);
		assertEquals(0, lab.resets, "simulation blew up");
		assertTrue(CrashLab.maxStretch(b) > 0.08, "hardly bent: " + CrashLab.maxStretch(b));
		assertTrue(b.maxZ < 12.3, "went through the wall");
		assertTrue(CrashLab.speed(b) < 6, "still doing " + CrashLab.speed(b));
	}

	@Test
	void harderCrashesDoMoreDamage() {
		double[] damage = new double[3];
		for (int i = 0; i < 3; i++) {
			CrashLab lab = new CrashLab();
			lab.blocks = (x, y, z) -> y < 0 || z >= 12 ? 1 : 0;
			SoftBody b = lab.spawn("meridian", 0, 0, 0, 0);
			b.controls.occupied = false;
			lab.run(0.3);
			launch(b, new int[] {8, 45, 110}[i]);
			lab.run(4);
			for (int k = 0; k < b.lattice.beams; k++) {
				damage[i] += b.broken[k] ? 1 : Math.abs(b.rest[k] / b.lattice.rest[k] - 1);
			}
		}
		assertTrue(damage[0] < damage[1] * 0.5 && damage[1] < damage[2] * 0.8, java.util.Arrays.toString(damage));
	}

	@Test
	void headOnWrecksComeToRest() {
		CrashLab lab = new CrashLab();
		SoftBody a = lab.spawn("meridian", 0, 0, 0, 0);
		SoftBody b = lab.spawn("breadbox", 0.4, 0, 14, 180);
		a.controls.occupied = b.controls.occupied = false;
		lab.run(0.3);
		launch(a, 70);
		launch(b, 70);
		lab.run(14);
		assertEquals(0, lab.resets, "simulation blew up");
		assertTrue(a.calmTicks > 40 && b.calmTicks > 40, "still quivering: " + a.calmTicks + ", " + b.calmTicks);
	}

	@Test
	void planksGiveWayAndStoneDoesNot() {
		for (float strength : new float[] {30000, 1}) {
			CrashLab lab = new CrashLab();
			lab.blocks = (x, y, z) -> y < 0 ? 1 : z == 12 ? strength : 0;
			SoftBody b = lab.spawn("packmule", 0, 0, 0, 0);
			b.controls.occupied = false;
			lab.run(0.3);
			launch(b, 90);
			lab.run(2);
			assertEquals(strength > 1, !lab.gone.isEmpty(), "blocks broken");
			assertEquals(strength > 1, z(b) > 13, "at " + z(b));
		}
	}

	@Test
	void repairUndoesEverything() {
		CrashLab lab = new CrashLab();
		lab.blocks = (x, y, z) -> y < 0 || z >= 12 ? 1 : 0;
		SoftBody b = lab.spawn("pip", 0, 0, 0, 0);
		lab.run(0.3);
		launch(b, 100);
		lab.run(2);
		assertTrue(CrashLab.maxStretch(b) > 0.08);
		b.repair(0.1);
		assertEquals(0, CrashLab.brokenBeams(b));
		assertEquals(0, CrashLab.maxStretch(b), 1e-9);
		assertFalse(b.asleep);
	}
}
