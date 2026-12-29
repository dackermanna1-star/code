package dev.hearthwild.worldgen.build;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.hearthwild.landscape.Plot;
import dev.hearthwild.landscape.Region;
import dev.hearthwild.landscape.SiteKind;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

/** Draws every kind of building in many variations and inspects the result. */
class BuildingTest {
	private record Result(PlotPiece.Brief brief, Blueprint plan, long millis) {
	}

	private static List<Result> campuses;
	private static List<Result> village;

	/** The buildings under test; the seed of each is its position in the list plus one. */
	static List<PlotPiece.Brief> briefs() {
		List<PlotPiece.Brief> a = new ArrayList<>();
		Region[] regions = Region.values();
		long seed = 1;
		for (SiteKind k : SiteKind.values()) {
			if (k != SiteKind.VILLAGE) {
				for (int i = 0; i < 6; i++) {
					a.add(Game.campus(k, regions[(int) (seed * 7 % regions.length)], i & 3, seed++));
				}
			}
		}
		int[][] sizes = {{12, 12}, {15, 14}, {18, 17}, {22, 20}, {26, 24}};
		for (Plot.Use u : Plot.Use.values()) {
			if (u != Plot.Use.CAMPUS) {
				for (int i = 0; i < 20; i++) {
					int[] q = sizes[u == Plot.Use.HOUSE || u == Plot.Use.COTTAGE || u == Plot.Use.SHOP ? i % 4 : 2 + i % 3];
					a.add(Game.lot(u, q[0], q[1], regions[(int) (seed * 5 % regions.length)], i & 3, seed++));
				}
			}
		}
		return a;
	}

	@BeforeAll
	static void draw() {
		Game.start();
		List<PlotPiece.Brief> all = briefs();
		campuses = all.parallelStream().filter(q -> q.kind() != SiteKind.VILLAGE).map(BuildingTest::draw).toList();
		village = all.parallelStream().filter(q -> q.kind() == SiteKind.VILLAGE).map(BuildingTest::draw).toList();
	}

	private static Result draw(PlotPiece.Brief b) {
		long t = System.nanoTime();
		Blueprint p = PlotPiece.draw(b);
		return new Result(b, p, (System.nanoTime() - t) / 1_000_000);
	}

	@Test
	void everyBlockNameIsKnown() {
		assertEquals(java.util.Set.of(), Draft.Problems.seen());
	}

	@Test
	void sameSeedGivesTheSameBuilding() {
		for (Result r : campuses.subList(0, 12)) {
			Blueprint again = PlotPiece.draw(r.brief);
			long bad = IntStream.range(0, again.w).parallel().mapToLong(x -> {
				long n = 0;
				for (int z = 0; z < again.d; z++) {
					for (int y = 0; y < again.h; y++) {
						n += again.get(again.x0 + x, again.y0 + y, again.z0 + z) == r.plan.get(again.x0 + x, again.y0 + y, again.z0 + z) ? 0 : 1;
					}
				}
				return n;
			}).sum();
			assertEquals(0, bad, r.brief.toString());
		}
	}

	/** Rooms that are deliberately walled up or need a little digging. */
	private static boolean secret(Room r) {
		return r.use.equals("vault") || r.use.equals("shrine") || r.use.equals("hidden");
	}

	private static Map<String, List<String>> unreachable(List<Result> all) {
		Map<String, List<String>> out = new TreeMap<>();
		for (Result r : all) {
			Walker w = new Walker(r.plan);
			String name = r.brief.kind() == SiteKind.VILLAGE ? r.brief.plot().use().name() : r.brief.kind().name();
			for (Room room : r.plan.rooms) {
				if (!secret(room) && !w.reached(room)) {
					out.computeIfAbsent(name, k -> new ArrayList<>()).add(room.use + "@y" + (room.d.wy(room.y) - r.plan.ground) + "#" + r.brief.plot().seed());
				}
			}
		}
		return out;
	}

	@Test
	void roomsCanBeReached() {
		StringBuilder report = new StringBuilder();
		int rooms = 0, lost = 0;
		for (List<Result> set : List.of(campuses, village)) {
			for (Result r : set) {
				rooms += r.plan.rooms.size();
			}
			for (var e : unreachable(set).entrySet()) {
				lost += e.getValue().size();
				report.append(e.getKey()).append(' ').append(e.getValue().size()).append(": ").append(e.getValue().subList(0, Math.min(14, e.getValue().size()))).append('\n');
			}
		}
		System.out.println("ROOMS " + rooms + ", unreachable " + lost + "\n" + report);
		// Collapsed floors may cut off a few rooms of a ruin; that is part of exploring it.
		assertTrue(lost <= rooms * 0.01, "unreachable rooms: " + lost + " of " + rooms + "\n" + report);
	}

	/** The large ruins each tell a story; it must not be lost because something else stood in its place. */
	@Test
	void notesAreLeftBehind() {
		Map<SiteKind, Integer> silent = new java.util.EnumMap<>(SiteKind.class);
		for (Result r : campuses) {
			SiteKind k = r.brief.kind();
			if (k == SiteKind.FARMSTEAD || k == SiteKind.APARTMENTS) {
				continue;
			}
			boolean found = false;
			for (int x = 0; x < r.plan.w && !found; x++) {
				for (int z = 0; z < r.plan.d && !found; z++) {
					for (int y = 0; y < r.plan.h && !found; y++) {
						var s = r.plan.get(r.plan.x0 + x, r.plan.y0 + y, r.plan.z0 + z);
						found = s != null && s.is(net.minecraft.world.level.block.Blocks.LECTERN);
					}
				}
			}
			if (!found) {
				silent.merge(k, 1, Integer::sum);
			}
		}
		assertEquals(Map.of(), silent);
	}

	@Test
	void roomsAreFurnished() {
		Map<String, int[]> bare = new TreeMap<>();
		for (List<Result> set : List.of(campuses, village)) {
			for (Result r : set) {
				for (Room room : r.plan.rooms) {
					int things = 0;
					for (int x = room.x0; x <= room.x1; x++) {
						for (int z = room.z0; z <= room.z1; z++) {
							for (int y = room.y; y < room.y + room.h; y++) {
								things += room.d.air(x, y, z) || room.d.get(x, y, z) == null ? 0 : 1;
							}
						}
					}
					int[] n = bare.computeIfAbsent(room.use, k -> new int[2]);
					n[0]++;
					n[1] += things < 3 ? 1 : 0;
				}
			}
		}
		bare.values().removeIf(n -> n[1] == 0);
		StringBuilder s = new StringBuilder();
		bare.forEach((k, n) -> s.append(k).append(' ').append(n[1]).append('/').append(n[0]).append("  "));
		System.out.println("BARE " + s);
		int[] sum = new int[2];
		bare.values().forEach(n -> sum[0] += n[1]);
		assertTrue(sum[0] <= 40, "nearly empty rooms: " + s);
	}

	@Test
	void drawingIsQuick() {
		Map<String, Long> worst = new TreeMap<>();
		for (Result r : campuses) {
			worst.merge(r.brief.kind().name(), r.millis, Math::max);
		}
		long house = village.stream().mapToLong(Result::millis).max().orElse(0);
		System.out.println("DRAW ms " + worst + " village lot " + house);
		assertTrue(worst.values().stream().allMatch(t -> t < 6000), worst.toString());
	}
}
