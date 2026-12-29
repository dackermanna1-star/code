package dev.upheaval.core.structure;

import dev.upheaval.core.FastRandom;
import dev.upheaval.core.Matter;
import dev.upheaval.core.structure.StructuralAnalysis.Failure;
import it.unimi.dsi.fastutil.longs.Long2ObjectOpenHashMap;
import java.util.ArrayList;
import java.util.List;

/** Splits a set of failed blocks into the connected chunks that will fall as single rigid pieces. */
public final class Fracturer {
    private Fracturer() {
    }

    /** @param blocks connected blocks forming one piece */
    public record Chunk(List<Failure> blocks, Matter matter) {
        public int size() {
            return this.blocks.size();
        }

        public int lowest() {
            int y = Integer.MAX_VALUE;
            for (Failure f : this.blocks) {
                y = Math.min(y, f.y());
            }
            return y;
        }
    }

    public static List<Chunk> split(List<Failure> failures, FastRandom rng, float sizeScale) {
        Long2ObjectOpenHashMap<Failure> open = new Long2ObjectOpenHashMap<>(failures.size());
        for (Failure f : failures) {
            open.put(pack(f.x(), f.y(), f.z()), f);
        }
        // Growing from the bottom up lets the pieces that leave first be the ones at the base.
        List<Failure> order = new ArrayList<>(failures);
        order.sort(java.util.Comparator.comparingInt(Failure::y));
        List<Chunk> chunks = new ArrayList<>();
        List<Failure> frontier = new ArrayList<>();
        for (Failure seed : order) {
            if (open.remove(pack(seed.x(), seed.y(), seed.z())) == null) {
                continue;
            }
            int target = targetSize(seed.matter(), rng, sizeScale);
            int extent = seed.matter() == Matter.WOOD || seed.matter() == Matter.METAL ? 4 : 3;
            List<Failure> members = new ArrayList<>(target);
            members.add(seed);
            frontier.clear();
            frontier.add(seed);
            int x0 = seed.x();
            int x1 = x0;
            int y0 = seed.y();
            int y1 = y0;
            int z0 = seed.z();
            int z1 = z0;
            while (members.size() < target && !frontier.isEmpty()) {
                int pick = rng.nextInt(frontier.size());
                Failure from = frontier.get(pick);
                Failure found = null;
                int start = rng.nextInt(6);
                for (int k = 0; k < 6 && found == null; k++) {
                    int d = (start + k) % 6;
                    int x = from.x() + (d == 0 ? 1 : d == 1 ? -1 : 0);
                    int y = from.y() + (d == 2 ? 1 : d == 3 ? -1 : 0);
                    int z = from.z() + (d == 4 ? 1 : d == 5 ? -1 : 0);
                    Failure next = open.get(pack(x, y, z));
                    if (next != null && sticks(seed.matter(), next.matter())
                        && Math.max(x1, x) - Math.min(x0, x) < extent
                        && Math.max(y1, y) - Math.min(y0, y) < extent
                        && Math.max(z1, z) - Math.min(z0, z) < extent) {
                        found = next;
                    }
                }
                if (found == null) {
                    frontier.set(pick, frontier.getLast());
                    frontier.removeLast();
                    continue;
                }
                open.remove(pack(found.x(), found.y(), found.z()));
                members.add(found);
                frontier.add(found);
                x0 = Math.min(x0, found.x());
                x1 = Math.max(x1, found.x());
                y0 = Math.min(y0, found.y());
                y1 = Math.max(y1, found.y());
                z0 = Math.min(z0, found.z());
                z1 = Math.max(z1, found.z());
            }
            chunks.add(new Chunk(members, seed.matter()));
        }
        return chunks;
    }

    private static int targetSize(Matter matter, FastRandom rng, float scale) {
        // Squaring the roll gives many small pieces and a few big slabs.
        float t = rng.next();
        float max = switch (matter) {
            case ROCK -> 12f;
            case MASONRY, WOOD, METAL -> 14f;
            case ICE -> 8f;
            case CLAY, TURF, SOIL -> 3.5f;
            default -> 1f;
        };
        return Math.max(1, Math.round((1f + (max - 1f) * t * t) * scale));
    }

    private static boolean sticks(Matter a, Matter b) {
        return a == b || a.formsChunks() && b.formsChunks() && !a.isEarth() && !b.isEarth() || a.isEarth() && b.isEarth() && !a.isGranular() && !b.isGranular();
    }

    private static long pack(int x, int y, int z) {
        return (x & 0x3FFFFFFL) << 38 | (z & 0x3FFFFFFL) << 12 | y & 0xFFFL;
    }
}
