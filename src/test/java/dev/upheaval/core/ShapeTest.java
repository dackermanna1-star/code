package dev.upheaval.core;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.upheaval.core.shape.FragmentShape;
import dev.upheaval.core.shape.ShapeLibrary;
import org.junit.jupiter.api.Test;

class ShapeTest {
    @Test
    void solidsAreClosedAndFaceOutwards() {
        for (ShapeFamily f : ShapeFamily.values()) {
            if (f.isFlat()) {
                continue;
            }
            for (int v = 0; v < ShapeLibrary.VARIANTS; v++) {
                for (int lod = 0; lod < 2; lod++) {
                    FragmentShape s = ShapeLibrary.get(f, v, lod);
                    assertTrue(s.quads >= 4 && s.quads < 60, f + " has " + s.quads + " quads");
                    double volume = 0;
                    double[] area = new double[3];
                    for (int q = 0; q < s.quads; q++) {
                        for (int t = 0; t < 2; t++) {
                            double[] a = p(s, q, 0);
                            double[] b = p(s, q, 1 + t);
                            double[] c = p(s, q, 2 + t);
                            double[] n = cross(sub(b, a), sub(c, a));
                            volume += dot(a, cross(b, c)) / 6;
                            for (int k = 0; k < 3; k++) {
                                area[k] += n[k];
                            }
                            double facing = n[0] * s.normals[q * 3] + n[1] * s.normals[q * 3 + 1] + n[2] * s.normals[q * 3 + 2];
                            assertTrue(facing > -1e-5, f + " variant " + v + " winds inwards");
                        }
                    }
                    assertTrue(volume > 0.4 && volume <= 8.001, f + " volume " + volume);
                    // The vector areas of a closed surface cancel out.
                    for (double a : area) {
                        assertEquals(0, a, 1e-2, f + " variant " + v + " lod " + lod + " has a hole");
                    }
                }
            }
        }
    }

    @Test
    void variantsDiffer() {
        for (ShapeFamily f : new ShapeFamily[] {ShapeFamily.ROCK, ShapeFamily.CLOD, ShapeFamily.SPLINTER}) {
            FragmentShape a = ShapeLibrary.get(f, 0, 0);
            FragmentShape b = ShapeLibrary.get(f, 1, 0);
            assertTrue(!java.util.Arrays.equals(a.positions, b.positions));
        }
    }

    private static double[] p(FragmentShape s, int q, int k) {
        int o = q * 12 + k * 3;
        return new double[] {s.positions[o], s.positions[o + 1], s.positions[o + 2]};
    }

    private static double[] sub(double[] a, double[] b) {
        return new double[] {a[0] - b[0], a[1] - b[1], a[2] - b[2]};
    }

    private static double[] cross(double[] a, double[] b) {
        return new double[] {a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]};
    }

    private static double dot(double[] a, double[] b) {
        return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    }
}
