package dev.terraphonic.acoustics;

import org.junit.jupiter.api.Test;

import java.util.Random;

import static org.junit.jupiter.api.Assertions.*;

class AcousticsTest {
	private static final double EYE = 1.62;

	private static ListenerEnvironment probe(TestWorld.Blocks blocks, double x, double y, double z) {
		return new EnvironmentProbe().probe(TestWorld.view(blocks), x, y, z, 176, 3);
	}

	private static SourceAcoustics solve(SourceSolver.Scene scene, double x, double y, double z) {
		SourceAcoustics out = new SourceAcoustics();
		new SourceSolver().solve(scene, x, y, z, 32, out);
		return out;
	}

	private static double decibels(double gain) {
		return 20 * Math.log10(gain);
	}

	/** RT60 of a shoebox from the textbook. */
	private static double eyring(double w, double h, double d, double absorption) {
		double volume = w * h * d;
		double surface = 2 * (w * h + w * d + h * d);
		return 0.161 * volume / (-surface * Math.log(1 - absorption));
	}

	// ---- ray casting ------------------------------------------------------------------------

	@Test
	void raysAgreeWithBruteForceMarching() {
		Random random = new Random(7);
		boolean[] filled = new boolean[40 * 40 * 40];
		for (int i = 0; i < filled.length; i++) {
			filled[i] = random.nextInt(40) == 0;
		}
		AcousticView view = TestWorld.view((x, y, z) -> x >= -20 && x < 20 && y >= -20 && y < 20 && z >= -20 && z < 20 && filled[((x + 20) * 40 + y + 20) * 40 + z + 20] ? Material.STONE : null);
		AcousticView.Hit hit = new AcousticView.Hit();
		int hits = 0;
		for (int i = 0; i < 3000; i++) {
			double[] o = {random.nextDouble() * 30 - 15, random.nextDouble() * 30 - 15, random.nextDouble() * 30 - 15};
			if (!view.isOpen(AcousticView.floor(o[0]), AcousticView.floor(o[1]), AcousticView.floor(o[2]))) {
				continue;
			}
			double dx = random.nextGaussian();
			double dy = random.nextGaussian();
			double dz = random.nextGaussian();
			double n = Math.sqrt(dx * dx + dy * dy + dz * dz);
			dx /= n;
			dy /= n;
			dz /= n;
			view.cast(o[0], o[1], o[2], dx, dy, dz, 30, hit);
			double marched = 30;
			for (double t = 0; t < 30; t += 0.002) {
				if (!view.isOpen(AcousticView.floor(o[0] + dx * t), AcousticView.floor(o[1] + dy * t), AcousticView.floor(o[2] + dz * t))) {
					marched = t;
					break;
				}
			}
			if (hit.hit) {
				hits++;
				// Marching may step across the very corner of a block, so it can only ever be late.
				assertTrue(hit.distance <= marched + 0.003, "ray " + i + ": " + hit.distance + " vs " + marched);
				assertFalse(view.isOpen(hit.x, hit.y, hit.z));
			} else {
				assertEquals(30, marched, 1e-9, "ray " + i + " missed a block");
			}
		}
		assertTrue(hits > 1000);
	}

	// ---- room estimation --------------------------------------------------------------------

	@Test
	void reverbTimeMatchesEyringForShoeboxes() {
		int[][] sizes = {{6, 4, 6}, {12, 6, 10}, {24, 12, 20}, {40, 20, 40}};
		for (Material material : new Material[] {Material.STONE, Material.WOOD, Material.CLOTH}) {
			for (int[] s : sizes) {
				ListenerEnvironment e = probe(TestWorld.room(0, 0, 0, s[0] - 1, s[1] - 1, s[2] - 1, material), s[0] * 0.4, EYE, s[2] * 0.45);
				double expected = EnvironmentProbe.audible(eyring(s[0], s[1], s[2], material.absorptionLow));
				assertEquals(1, e.enclosure(), 1e-6);
				assertEquals(0, e.skyOpenness(), 1e-6);
				assertEquals(expected, e.decay(), expected * 0.25, material + " " + s[0] + "x" + s[1] + "x" + s[2]);
			}
		}
	}

	@Test
	void furnishingsDeadenARoomAndTrebleDiesFirst() {
		ListenerEnvironment stone = probe(TestWorld.room(0, 0, 0, 11, 5, 11, Material.STONE), 5, EYE, 6);
		ListenerEnvironment wool = probe(TestWorld.room(0, 0, 0, 11, 5, 11, Material.CLOTH), 5, EYE, 6);
		assertTrue(stone.decay() > wool.decay() * 5);
		assertTrue(wool.decayHfRatio() < 0.45);
		assertTrue(stone.hardness() > wool.hardness() + 0.5);
	}

	@Test
	void openGroundHasNoRoomAndCorridorsLookLikeTunnels() {
		ListenerEnvironment field = probe((x, y, z) -> y < 0 ? Material.SOIL : null, 0.5, EYE, 0.5);
		assertEquals(1, field.skyOpenness(), 1e-6);
		assertTrue(field.enclosure() < 0.05, "enclosure " + field.enclosure());
		ListenerEnvironment tunnel = probe(TestWorld.room(-60, 0, 0, 70, 2, 2, Material.STONE), 1.5, EYE, 1.5);
		ListenerEnvironment hall = probe(TestWorld.room(-10, 0, -10, 10, 20, 10, Material.STONE), 0.5, 10, 0.5);
		assertTrue(tunnel.tunnel() > 0.6, "tunnel " + tunnel.tunnel());
		assertTrue(hall.tunnel() < 0.15, "hall " + hall.tunnel());
		ListenerEnvironment lowHall = probe(TestWorld.room(-20, 0, -20, 20, 3, 20, Material.STONE), 0.5, EYE, 0.5);
		assertTrue(lowHall.tunnel() < 0.15, "a low wide hall is not a tunnel: " + lowHall.tunnel());
		// Diagonal passage: the measure must not depend on the axes.
		ListenerEnvironment slanted = probe((x, y, z) -> y >= 0 && y <= 2 && Math.abs(x - z) <= 2 ? null : Material.STONE, 0.5, EYE, 0.5);
		assertTrue(slanted.tunnel() > 0.6, "slanted " + slanted.tunnel());
		assertTrue(Math.abs(tunnel.longestX()) > 0.95, "the long axis is x");
	}

	// ---- propagation ------------------------------------------------------------------------

	/** Two rooms split by a wall at x = 10 with a doorway at z = 8..9. */
	private static final TestWorld.Blocks TWO_ROOMS = (x, y, z) -> {
		boolean inside = x >= 0 && x <= 20 && y >= 0 && y <= 3 && z >= 0 && z <= 9;
		boolean wall = x == 10 && !(z >= 8 && y <= 1);
		return inside && !wall ? null : Material.STONE;
	};

	@Test
	void soundComesThroughTheDoorNotTheWall() {
		AcousticView view = TestWorld.view(TWO_ROOMS);
		SourceSolver.Scene scene = TestWorld.scene(view, 5.5, EYE, 1.5);
		double sx = 15.5;
		double sy = 1.5;
		double sz = 1.5;
		SourceAcoustics a = solve(scene, sx, sy, sz);
		// Apparent bearing: the source is due east, the doorway to the south-east.
		double ax = sx + a.shiftX - 5.5;
		double az = sz + a.shiftZ - 1.5;
		assertTrue(az > 3, "should be pulled towards the doorway, apparent z offset " + az);
		assertTrue(ax > 0);
		double apparent = Math.sqrt(ax * ax + az * az);
		double viaDoor = 2 * Math.hypot(5, 7);
		assertEquals(viaDoor, apparent, viaDoor * 0.15);

		SourceSolver.Scene without = new SourceSolver.Scene(view, scene.field(), scene.environment(), 5.5, EYE, 1.5, 5, false, 0.8f, 1, false);
		assertTrue(a.gain > solve(without, sx, sy, sz).gain, "the detour adds energy");
	}

	@Test
	void fieldDistancesAreCloseToEuclideanInTheOpen() {
		AcousticView view = TestWorld.view((x, y, z) -> null);
		PropagationField f = PropagationField.build(view, 0.5, 0.5, 0.5, 20, 12, true);
		Random random = new Random(3);
		PropagationField.Path path = new PropagationField.Path();
		for (int i = 0; i < 500; i++) {
			double x = random.nextInt(25) - 12 + 0.5;
			double y = random.nextInt(17) - 8 + 0.5;
			double z = random.nextInt(25) - 12 + 0.5;
			assertTrue(f.find(view, x, y, z, 0.5, 0.5, 0.5, path));
			double straight = Math.sqrt((x - .5) * (x - .5) + (y - .5) * (y - .5) + (z - .5) * (z - .5));
			assertTrue(path.length >= straight - 1e-6 && path.length <= straight + 0.2, path.length + " vs " + straight);
			assertEquals(0, path.bend, 0.05);
		}
	}

	@Test
	void theWayOutOfATunnelIsFoundAndMeasured() {
		// A 2-high passage running 12 blocks into a hillside whose face is at x = 0.
		AcousticView view = TestWorld.view((x, y, z) -> x < 0 ? y < 0 ? Material.SOIL : null : y >= 0 && y <= 1 && z == 0 && x <= 12 ? null : y < 30 ? Material.STONE : null);
		PropagationField f = PropagationField.build(view, 12.5, EYE, 0.5, 20, 12, true);
		assertEquals(13, f.outdoorDistance, 1.5);
		assertTrue(f.portalWidth <= 8, "a narrow way out: " + f.portalWidth);
		PropagationField sealed = PropagationField.build(TestWorld.view(TestWorld.room(0, 0, 0, 5, 3, 5, Material.STONE)), 2.5, EYE, 2.5, 20, 12, true);
		assertEquals(Double.POSITIVE_INFINITY, sealed.outdoorDistance);
	}

	// ---- complete solution ------------------------------------------------------------------

	@Test
	void wallsMuffleProgressively() {
		double lastGain = 2;
		double lastHf = 2;
		for (int thickness = 0; thickness <= 3; thickness++) {
			int t = thickness;
			AcousticView view = TestWorld.view((x, y, z) -> y < 0 || x >= 5 && x < 5 + t ? Material.STONE : null);
			SourceAcoustics a = solve(TestWorld.scene(view, 0.5, EYE, 0.5), 12.5, 1.5, 0.5);
			assertTrue(a.gain < lastGain, "gain at thickness " + t);
			assertTrue(a.gainHf <= lastHf, "treble at thickness " + t);
			lastGain = a.gain;
			lastHf = a.gainHf;
		}
		assertTrue(lastGain > 0.0001 && decibels(lastGain) < -25, "three blocks of stone: " + decibels(lastGain) + " dB");
	}

	@Test
	void oneWallLeavesAMuffledTrace() {
		AcousticView view = TestWorld.view((x, y, z) -> y < 0 || x == 5 ? Material.STONE : null);
		SourceSolver.Scene scene = TestWorld.scene(view, 0.5, EYE, 0.5);
		AcousticView open = TestWorld.view((x, y, z) -> y < 0 ? Material.STONE : null);
		SourceAcoustics free = solve(TestWorld.scene(open, 0.5, EYE, 0.5), 9.5, 1.5, 0.5);
		SourceAcoustics walled = solve(scene, 9.5, 1.5, 0.5);
		double loss = decibels(walled.gain / free.gain);
		assertTrue(loss < -8 && loss > -20, "one stone wall costs " + loss + " dB");
		assertTrue(decibels(walled.gainHf / free.gainHf) < -8, "and takes the treble with it");
	}

	@Test
	void leavesAreNearlyTransparentButSoften() {
		AcousticView view = TestWorld.view((x, y, z) -> y < 0 ? Material.SOIL : x >= 4 && x < 8 ? Material.FOLIAGE : null);
		AcousticView open = TestWorld.view((x, y, z) -> y < 0 ? Material.SOIL : null);
		SourceAcoustics canopy = solve(TestWorld.scene(view, 0.5, EYE, 0.5), 12.5, 1.5, 0.5);
		SourceAcoustics free = solve(TestWorld.scene(open, 0.5, EYE, 0.5), 12.5, 1.5, 0.5);
		double loss = decibels(canopy.gain / free.gain);
		assertTrue(loss < -0.5 && loss > -4, "four blocks of leaves: " + loss + " dB");
		assertTrue(canopy.gainHf < free.gainHf);
	}

	@Test
	void reverbFollowsTheSpace() {
		SourceAcoustics outside = solve(TestWorld.scene(TestWorld.view((x, y, z) -> y < 0 ? Material.SOIL : null), 0.5, EYE, 0.5), 6.5, 1, 0.5);
		SourceAcoustics cave = solve(TestWorld.scene(TestWorld.view(TestWorld.room(-12, 0, -12, 12, 12, 12, Material.STONE)), 0.5, EYE, 0.5), 6.5, 1, 0.5);
		SourceAcoustics bedroom = solve(TestWorld.scene(TestWorld.view(TestWorld.room(-1, 0, -1, 3, 2, 3, Material.WOOD)), 0.5, EYE, 0.5), 2.5, 1, 0.5);
		assertTrue(outside.room < 0.02, "outside " + outside.room);
		assertTrue(cave.room > 0.35, "cave " + cave.room);
		assertTrue(bedroom.room > 0.35, "a bare wooden room sounds like a room: " + bedroom.room);
	}

	@Test
	void smallHardRoomsAnswerLouderThanHugeOnes() {
		float bathroom = probe(TestWorld.room(0, 0, 0, 3, 2, 3, Material.STONE), 2, EYE, 2).reverbLevel();
		float hall = probe(TestWorld.room(-12, 0, -12, 12, 12, 12, Material.STONE), 0.5, EYE, 0.5).reverbLevel();
		float cavern = probe(TestWorld.room(-28, -10, -28, 28, 20, 28, Material.STONE), 0.5, EYE, 0.5).reverbLevel();
		assertTrue(bathroom > hall && hall > cavern, bathroom + " " + hall + " " + cavern);
		assertTrue(decibels(cavern / bathroom) > -14, "but all of them can be heard");
	}

	@Test
	void anOpenDoorDoesNotChangeTheRoom() {
		TestWorld.Blocks house = TestWorld.room(-3, 0, -3, 3, 4, 3, Material.WOOD);
		ListenerEnvironment closed = probe(house, 0.5, EYE, 0.5);
		for (int side = 0; side < 4; side++) {
			int s = side;
			ListenerEnvironment open = probe((x, y, z) -> {
				boolean door = y >= 0 && y < 2 && (s < 2 ? x == 0 && z == (s == 0 ? 4 : -4) : z == 0 && x == (s == 2 ? 4 : -4));
				boolean outside = x < -4 || x > 4 || z < -4 || z > 4 || y > 5;
				return door || outside && y >= 0 ? null : outside ? Material.SOIL : house.at(x, y, z);
			}, 0.5, EYE, 0.5);
			assertEquals(1, open.volume() / closed.volume(), 0.4, "volume " + closed.volume() + " became " + open.volume());
			assertTrue(open.tunnel() < 0.1, "tunnel " + open.tunnel());
			assertEquals(1, open.decay() / closed.decay(), 0.3);
		}
	}

	@Test
	void everythingStaysInRangeWhateverTheWorld() {
		Random random = new Random(11);
		for (int world = 0; world < 6; world++) {
			int density = 2 + random.nextInt(12);
			long seed = random.nextLong();
			AcousticView view = TestWorld.view((x, y, z) -> {
				long h = (x * 73428767L ^ y * 912931L ^ z * 42317861L ^ seed) * 0x9E3779B97F4A7C15L >>> 40;
				return h % density == 0 ? Material.byId(1 + (int) (h / density % 12)) : null;
			});
			SourceSolver.Scene scene = TestWorld.scene(view, 0.5, EYE, 0.5);
			for (int i = 0; i < 200; i++) {
				SourceAcoustics a = solve(scene, random.nextGaussian() * 20, random.nextGaussian() * 10, random.nextGaussian() * 20);
				for (float v : new float[] {a.gain, a.gainHf, a.room, a.hall, a.echo, a.wetHf}) {
					assertTrue(v >= 0 && v <= 1, "out of range: " + v);
				}
				assertTrue(Float.isFinite(a.shiftX + a.shiftY + a.shiftZ));
			}
		}
	}

	@Test
	void theWorkIsCheapEnoughForALaptop() {
		AcousticView cave = TestWorld.view((x, y, z) -> Math.sin(x * 0.21) + Math.sin(y * 0.33) + Math.sin(z * 0.24) > 0.4 ? Material.STONE : null);
		EnvironmentProbe probe = new EnvironmentProbe();
		SourceSolver solver = new SourceSolver();
		SourceAcoustics out = new SourceAcoustics();
		SourceSolver.Scene scene = null;
		double field = 1e9;
		double room = 1e9;
		double voices = 1e9;
		double[] start = open(cave);
		for (int i = 0; i < 40; i++) {
			long t0 = System.nanoTime();
			PropagationField f = PropagationField.build(cave, start[0], start[1], start[2], 20, 12, true);
			long t1 = System.nanoTime();
			ListenerEnvironment e = probe.probe(cave, start[0], start[1], start[2], 112, 3);
			long t2 = System.nanoTime();
			scene = new SourceSolver.Scene(cave, f, e, start[0], start[1], start[2], 5, true, 0.8f, 1, false);
			for (int v = 0; v < 64; v++) {
				solver.solve(scene, start[0] + Math.sin(v) * 20, start[1] + Math.cos(v * 3) * 8, start[2] + Math.cos(v) * 20, 32, out);
			}
			long t3 = System.nanoTime();
			field = Math.min(field, (t1 - t0) / 1e6);
			room = Math.min(room, (t2 - t1) / 1e6);
			voices = Math.min(voices, (t3 - t2) / 1e6);
		}
		System.out.printf("cost: field %.2f ms (%d cells), room %.2f ms, 64 voices %.2f ms%n", field, scene.field().reachedCells(), room, voices);
		assertTrue(field < 40 && room < 10 && voices < 10);
	}

	private static double[] open(AcousticView view) {
		for (int x = 0; x < 30; x++) {
			if (view.isOpen(x, 1, 0)) {
				return new double[] {x + 0.5, 1.5, 0.5};
			}
		}
		throw new AssertionError();
	}
}
