package dev.hearthwild.landscape;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.Collections;
import java.util.EnumSet;
import java.util.List;
import java.util.Random;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;

/** Chunks are made in any order and on several threads, so the landscape must be a pure function of seed and place. */
class LandscapeTest {
	private static long digest(Landscape land, int cx, int cz) {
		Tile t = land.tile(cx, cz);
		long h = 17;
		for (int z = 0; z < 16; z++) {
			for (int x = 0; x < 16; x++) {
				h = h * 31 + t.ground(x, z);
				h = h * 31 + t.water(x, z);
				h = h * 31 + t.region(x, z).ordinal();
				h = h * 31 + Float.floatToIntBits(t.roadEdge(x, z));
			}
		}
		return h;
	}

	@Test
	void chunkOrderAndThreadsDoNotMatter() throws Exception {
		List<int[]> chunks = new ArrayList<>();
		Random r = new Random(5);
		for (int i = 0; i < 400; i++) {
			chunks.add(new int[] {r.nextInt(500) - 250, r.nextInt(500) - 250});
		}
		Landscape first = new Landscape(77, Settings.DEFAULT);
		long[] want = chunks.stream().mapToLong(c -> digest(first, c[0], c[1])).toArray();

		Landscape second = new Landscape(77, Settings.DEFAULT);
		List<Integer> order = new ArrayList<>();
		for (int i = 0; i < want.length; i++) {
			order.add(i);
		}
		Collections.shuffle(order, r);
		ExecutorService pool = Executors.newFixedThreadPool(3);
		try {
			List<Future<Long>> got = new ArrayList<>(Collections.nCopies(want.length, null));
			for (int i : order) {
				got.set(i, pool.submit(() -> digest(second, chunks.get(i)[0], chunks.get(i)[1])));
			}
			for (int i = 0; i < want.length; i++) {
				assertEquals(want[i], got.get(i).get(), "chunk " + chunks.get(i)[0] + ", " + chunks.get(i)[1]);
			}
		} finally {
			pool.shutdownNow();
		}
	}

	/** A chunk's own columns must match what its neighbour computes for the shared border. */
	@Test
	void chunksMeetWithoutSeams() {
		Landscape land = new Landscape(9, Settings.DEFAULT);
		Random r = new Random(8);
		for (int i = 0; i < 250; i++) {
			int cx = r.nextInt(400) - 200, cz = r.nextInt(400) - 200;
			Tile a = land.tile(cx, cz), east = land.tile(cx + 1, cz), south = land.tile(cx, cz + 1);
			for (int k = 0; k < 16; k++) {
				assertEquals(a.ground(16, k), east.ground(0, k), "east of chunk " + cx + ", " + cz);
				assertEquals(a.ground(k, 16), south.ground(k, 0), "south of chunk " + cx + ", " + cz);
				assertEquals(a.water(16, k), east.water(0, k), "water east of chunk " + cx + ", " + cz);
			}
		}
	}

	/** Water never stands higher than the dry ground next to it unless it is falling. */
	@Test
	void waterStaysInItsBed() {
		int wet = 0, spills = 0;
		for (long seed = 1; seed <= 3; seed++) {
			Landscape land = new Landscape(seed, Settings.DEFAULT);
			Random r = new Random(seed);
			for (int i = 0; i < 500; i++) {
				Tile t = land.tile(r.nextInt(600) - 300, r.nextInt(600) - 300);
				for (int z = 0; z < 16; z++) {
					for (int x = 0; x < 16; x++) {
						int w = t.water(x, z);
						if (w == Column.DRY || w <= t.ground(x, z)) {
							continue;
						}
						wet++;
						for (int[] d : new int[][] {{1, 0}, {-1, 0}, {0, 1}, {0, -1}}) {
							int g = t.ground(x + d[0], z + d[1]), nw = t.water(x + d[0], z + d[1]);
							if (g < w && (nw == Column.DRY || nw <= g)) {
								spills++;
							}
						}
					}
				}
			}
		}
		System.out.printf("wet columns %d, spills %d%n", wet, spills);
		assertTrue(wet > 5000, "only " + wet + " wet columns");
		assertTrue(spills < wet * 0.004, spills + " spills of " + wet);
	}

	@Test
	void everyRegionAndSiteKindOccurs() {
		Set<Region> regions = EnumSet.noneOf(Region.class);
		Set<SiteKind> kinds = EnumSet.noneOf(SiteKind.class);
		Column c = new Column();
		for (long seed = 1; seed <= 4; seed++) {
			Landscape land = new Landscape(seed, Settings.DEFAULT);
			for (int x = -9000; x <= 9000; x += 150) {
				for (int z = -9000; z <= 9000; z += 150) {
					land.natural(x, z, c);
					regions.add(c.region);
				}
			}
			for (int i = -14; i <= 14; i++) {
				for (int j = -14; j <= 14; j++) {
					Site s = land.sites().inCell(i, j);
					if (s != null) {
						kinds.add(s.kind);
					}
				}
			}
		}
		assertEquals(EnumSet.noneOf(Region.class), EnumSet.complementOf(EnumSet.copyOf(regions)), "missing regions");
		assertEquals(EnumSet.noneOf(SiteKind.class), EnumSet.complementOf(EnumSet.copyOf(kinds)), "missing sites");
	}
}
