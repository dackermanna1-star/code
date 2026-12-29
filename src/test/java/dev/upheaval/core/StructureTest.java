package dev.upheaval.core;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.upheaval.core.structure.Fracturer;
import dev.upheaval.core.structure.StructuralAnalysis;
import dev.upheaval.core.structure.StructuralAnalysis.Failure;
import dev.upheaval.core.structure.StructuralAnalysis.Params;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

class StructureTest {
    private static List<Failure> analyse(GridWorld w, List<int[]> removed, float influence, int maxNodes) {
        for (int[] r : removed) {
            w.dig(r[0], r[1], r[2]);
        }
        int[] c = removed.get(0);
        StructuralAnalysis a = new StructuralAnalysis(w, new Params(c[0] + .5, c[1] + .5, c[2] + .5, influence, .45f, 1f, maxNodes, 42L, true), removed);
        while (!a.advance(50)) {
            // Exercise the incremental path.
        }
        return a.solve();
    }

    private static void box(GridWorld w, int x0, int y0, int z0, int x1, int y1, int z1, Matter m) {
        for (int x = x0; x <= x1; x++) {
            for (int y = y0; y <= y1; y++) {
                for (int z = z0; z <= z1; z++) {
                    w.put(x, y, z, m);
                }
            }
        }
    }

    @Test
    void towerWithoutItsBaseFallsCompletely() {
        GridWorld w = new GridWorld();
        box(w, 0, 0, 0, 0, 15, 0, Matter.MASONRY);
        List<Failure> f = analyse(w, List.of(new int[] {0, 0, 0}), 2f, 6000);
        assertEquals(15, f.size());
    }

    @Test
    void solidWallSurvivesASmallHole() {
        GridWorld w = new GridWorld();
        box(w, -8, 0, 0, 8, 8, 0, Matter.MASONRY);
        List<Failure> f = analyse(w, List.of(new int[] {0, 2, 0}, new int[] {0, 3, 0}, new int[] {1, 2, 0}), 1.5f, 6000);
        assertTrue(f.size() <= 4, "only loose blocks near the hole may drop, got " + f.size());
        assertTrue(f.stream().allMatch(b -> Math.abs(b.x()) < 4 && b.y() < 7));
    }

    @Test
    void longCantileverSnapsAndStubStays() {
        GridWorld w = new GridWorld();
        box(w, 0, 0, 0, 0, 5, 0, Matter.MASONRY);
        box(w, 1, 5, 0, 12, 5, 0, Matter.MASONRY);
        w.put(0, 6, 0, Matter.MASONRY);
        List<Failure> f = analyse(w, List.of(new int[] {0, 6, 0}), 1f, 6000);
        assertTrue(f.stream().anyMatch(b -> b.x() == 12), "the far end is unsupported");
        assertTrue(f.stream().noneMatch(b -> b.x() <= 1), "the root still holds");
    }

    @Test
    void steelSpansFurtherThanWood() {
        assertTrue(reach(Matter.METAL) > reach(Matter.WOOD));
        assertTrue(reach(Matter.WOOD) > reach(Matter.SOIL));
    }

    private static int reach(Matter m) {
        GridWorld w = new GridWorld();
        box(w, 0, 0, 0, 0, 3, 0, Matter.METAL);
        box(w, 1, 3, 0, 25, 3, 0, m);
        w.put(0, 4, 0, m);
        List<Failure> f = analyse(w, List.of(new int[] {0, 4, 0}), 0.5f, 6000);
        return f.stream().mapToInt(Failure::x).min().orElse(99);
    }

    @Test
    void hallOnItsLastPillarIsCrushed() {
        GridWorld w = new GridWorld();
        // Heavy slab on four corner pillars; three get blown out.
        box(w, 0, 6, 0, 6, 16, 6, Matter.MASONRY);
        int[][] feet = {{0, 0}, {6, 0}, {0, 6}, {6, 6}};
        List<int[]> removed = new ArrayList<>();
        for (int p = 0; p < 4; p++) {
            for (int y = 0; y < 6; y++) {
                w.put(feet[p][0], y, feet[p][1], Matter.MASONRY);
                if (p > 0) {
                    removed.add(new int[] {feet[p][0], y, feet[p][1]});
                }
            }
        }
        List<Failure> f = analyse(w, removed, 5f, 6000);
        assertTrue(f.size() > 400, "nearly everything should come down, got " + f.size());
    }

    @Test
    void naturalGroundOutsideTheBlastIsStable() {
        GridWorld w = new GridWorld();
        List<int[]> crater = new ArrayList<>();
        for (int x = -3; x <= 3; x++) {
            for (int y = -4; y < 0; y++) {
                for (int z = -3; z <= 3; z++) {
                    crater.add(new int[] {x, y, z});
                }
            }
        }
        List<Failure> f = analyse(w, crater, 7f, 6000);
        assertEquals(0, f.size(), "an open crater in solid ground does not collapse");
    }

    @Test
    void undercutCliffSheds() {
        GridWorld w = new GridWorld();
        List<int[]> cave = new ArrayList<>();
        // Hollow out a wide chamber a few blocks under the surface.
        for (int x = -7; x <= 7; x++) {
            for (int z = -7; z <= 7; z++) {
                for (int y = -8; y <= -4; y++) {
                    cave.add(new int[] {x, y, z});
                }
            }
        }
        cave.sort((a, b) -> Integer.compare(Math.abs(a[0]) + Math.abs(a[2]), Math.abs(b[0]) + Math.abs(b[2])));
        List<Failure> f = analyse(w, cave, 11f, 20000);
        assertFalse(f.isEmpty(), "the roof is wider than rock can span");
        assertTrue(f.stream().allMatch(b -> b.y() >= -3 && Math.abs(b.x()) < 7 && Math.abs(b.z()) < 7), "only the roof falls");
    }

    @Test
    void explorationLimitFailsSafe() {
        GridWorld w = new GridWorld();
        box(w, 0, 0, 0, 0, 0, 0, Matter.WOOD);
        box(w, -20, 1, -20, 20, 3, 20, Matter.WOOD);
        List<int[]> r = List.of(new int[] {0, 0, 0});
        w.dig(0, 0, 0);
        StructuralAnalysis a = new StructuralAnalysis(w, new Params(.5, .5, .5, 2f, .45f, 1f, 500, 1L, false), r);
        assertTrue(a.advance(Integer.MAX_VALUE));
        assertTrue(a.truncated());
        assertTrue(a.size() < 1500, "exploration is bounded");
    }

    @Test
    void worksFarFromSpawn() {
        GridWorld near = new GridWorld();
        box(near, 0, 0, 0, 0, 9, 0, Matter.MASONRY);
        int shift = 29_000_000;
        var far = new dev.upheaval.core.structure.StructureView() {
            @Override
            public Matter matter(int x, int y, int z) {
                return near.matter(x - shift, y, z + shift);
            }

            @Override
            public boolean natural(int x, int y, int z) {
                return near.natural(x - shift, y, z + shift);
            }

            @Override
            public boolean immovable(int x, int y, int z) {
                return near.immovable(x - shift, y, z + shift);
            }
        };
        near.dig(0, 0, 0);
        StructuralAnalysis a = new StructuralAnalysis(far, new Params(shift, 0, -shift, 2f, .45f, 1f, 6000, 7L, true), List.of(new int[] {shift, 0, -shift}));
        a.advance(Integer.MAX_VALUE);
        List<Failure> f = a.solve();
        assertEquals(9, f.size());
        assertTrue(f.stream().allMatch(b -> b.x() == shift && b.z() == -shift));
    }

    @Test
    void chunksPartitionTheFailure() {
        List<Failure> in = new ArrayList<>();
        for (int x = 0; x < 9; x++) {
            for (int y = 0; y < 9; y++) {
                for (int z = 0; z < 3; z++) {
                    in.add(new Failure(x, y, z, y < 5 ? Matter.MASONRY : Matter.SAND, 2f));
                }
            }
        }
        List<Fracturer.Chunk> chunks = Fracturer.split(in, new FastRandom(3), 1f);
        Set<Failure> seen = new HashSet<>();
        int biggest = 0;
        for (Fracturer.Chunk c : chunks) {
            assertTrue(seen.addAll(c.blocks()));
            biggest = Math.max(biggest, c.size());
            if (c.matter() == Matter.SAND) {
                assertEquals(1, c.size());
            }
        }
        assertEquals(in.size(), seen.size());
        assertTrue(biggest >= 5 && biggest <= 27, "biggest chunk " + biggest);
    }
}
