package dev.upheaval.core;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.upheaval.core.physics.BodyPool;
import dev.upheaval.core.physics.BodySolver;
import dev.upheaval.core.physics.DebrisInteractions;
import dev.upheaval.core.physics.Hulls;
import dev.upheaval.core.physics.ImpactListener;
import org.junit.jupiter.api.Test;

class PhysicsTest {
    private static final float DT = 0.05f;

    private static int spawn(BodyPool p, Matter m, ShapeFamily f, double x, double y, double z, float h) {
        int i = p.add(m, x, y, z, h, h, h, 0.6f, Hulls.forFamily(f));
        p.setRotation(i, 0.18f, 0.36f, 0.09f, (float) Math.sqrt(1 - .18 * .18 - .36 * .36 - .09 * .09));
        return i;
    }

    @Test
    void everyMaterialComesToRestOnTheGround() {
        GridWorld w = new GridWorld();
        for (Matter m : Matter.values()) {
            for (float h : new float[] {0.05f, 0.15f, 0.4f, 0.5f}) {
                BodyPool p = new BodyPool(1);
                BodySolver s = new BodySolver(p);
                int i = spawn(p, m, m.primary, 0.3, 9, 0.6, h);
                p.setVelocity(i, 3f, 2f, -2f);
                p.setSpin(i, 4f, -3f, 6f);
                p.set(i, BodyPool.PLATE, m.primary.isPlate());
                int ticks = 0;
                while (!p.has(i, BodyPool.ASLEEP) && ticks++ < 1200) {
                    s.step(i, w, DT, ImpactListener.NONE);
                }
                assertTrue(p.has(i, BodyPool.ASLEEP), m + " h=" + h + " never settled, v2=" + p.speedSqr(i) + " y=" + p.y[i]);
                assertTrue(p.y[i] > -0.08 && p.y[i] < 1.1, m + " h=" + h + " rests at y=" + p.y[i]);
            }
        }
    }

    @Test
    void boxLandsFlatOnAFace() {
        GridWorld w = new GridWorld();
        BodyPool p = new BodyPool(1);
        BodySolver s = new BodySolver(p);
        int i = spawn(p, Matter.MASONRY, ShapeFamily.BRICK, 0.5, 4, 0.5, 0.5f);
        for (int t = 0; t < 400; t++) {
            s.step(i, w, DT, ImpactListener.NONE);
        }
        assertEquals(0.5, p.y[i], 0.03, "a unit cube at rest has its centre half a block up");
    }

    @Test
    void fastBodiesDoNotTunnel() {
        GridWorld w = new GridWorld();
        for (int y = 0; y < 12; y++) {
            for (int z = -6; z < 7; z++) {
                w.put(10, y, z, Matter.ROCK);
            }
        }
        for (float h : new float[] {0.04f, 0.2f, 0.5f}) {
            BodyPool p = new BodyPool(1);
            BodySolver s = new BodySolver(p);
            int i = spawn(p, Matter.ROCK, ShapeFamily.ROCK, 0, 5, 0.5, h);
            p.setVelocity(i, 65f, 0f, 0f);
            for (int t = 0; t < 60; t++) {
                s.step(i, w, DT, ImpactListener.NONE);
                assertTrue(p.x[i] < 10.2, "size " + h + " went through the wall: x=" + p.x[i]);
                assertTrue(p.y[i] > -0.3, "size " + h + " went through the floor: y=" + p.y[i]);
            }
        }
    }

    @Test
    void rocksRollFurtherDownASlopeThanSoil() {
        GridWorld w = new GridWorld();
        for (int x = 0; x < 40; x++) {
            for (int y = 0; y < 20 - x / 2; y++) {
                w.put(x, y, 0, Matter.ROCK);
                w.put(x, y, 1, Matter.ROCK);
                w.put(x, y, -1, Matter.ROCK);
            }
        }
        double rock = roll(w, Matter.ROCK);
        double soil = roll(w, Matter.SOIL);
        assertTrue(rock > soil + 2, "rock reached " + rock + ", soil reached " + soil);
    }

    private static double roll(GridWorld w, Matter m) {
        double total = 0;
        for (int n = 0; n < 12; n++) {
            BodyPool p = new BodyPool(1);
            BodySolver s = new BodySolver(p);
            int i = spawn(p, m, m.primary, 1.0, 21, 0.2 + n * 0.05, 0.35f);
            p.setVelocity(i, 4.5f, 0f, 0f);
            for (int t = 0; t < 400; t++) {
                s.step(i, w, DT, ImpactListener.NONE);
            }
            total += p.x[i];
        }
        return total / 12;
    }

    @Test
    void leavesFallFarSlowerThanStones() {
        GridWorld w = new GridWorld();
        BodyPool p = new BodyPool(2);
        BodySolver s = new BodySolver(p);
        int leaf = p.add(Matter.FOLIAGE, 0, 30, 0, 0.12f, 0.006f, 0.12f, 1f, Hulls.QUAD);
        p.set(leaf, BodyPool.PLATE, true);
        int stone = spawn(p, Matter.ROCK, ShapeFamily.ROCK, 5, 30, 0, 0.12f);
        for (int t = 0; t < 40; t++) {
            s.step(leaf, w, DT, ImpactListener.NONE);
            s.step(stone, w, DT, ImpactListener.NONE);
        }
        assertTrue(p.y[leaf] > p.y[stone] + 10, "leaf " + p.y[leaf] + " stone " + p.y[stone]);
    }

    @Test
    void woodFloatsAndRockSinks() {
        GridWorld w = new GridWorld();
        w.waterLevel = 6;
        BodyPool p = new BodyPool(2);
        BodySolver s = new BodySolver(p);
        int wood = spawn(p, Matter.WOOD, ShapeFamily.BRICK, 0.5, 3, 0.5, 0.2f);
        int rock = spawn(p, Matter.ROCK, ShapeFamily.ROCK, 4.5, 5.5, 0.5, 0.2f);
        for (int t = 0; t < 200; t++) {
            s.step(wood, w, DT, ImpactListener.NONE);
            s.step(rock, w, DT, ImpactListener.NONE);
        }
        assertTrue(p.y[wood] > 5, "wood at " + p.y[wood]);
        assertTrue(p.y[rock] < 1, "rock at " + p.y[rock]);
    }

    @Test
    void impactsReportSpeedAndNormal() {
        GridWorld w = new GridWorld();
        BodyPool p = new BodyPool(1);
        BodySolver s = new BodySolver(p);
        int i = spawn(p, Matter.ROCK, ShapeFamily.ROCK, 0.5, 6, 0.5, 0.3f);
        float[] hit = new float[2];
        for (int t = 0; t < 40 && hit[0] == 0; t++) {
            s.step(i, w, DT, (b, x, y, z, nx, ny, nz, speed) -> {
                hit[0] = speed;
                hit[1] = ny;
            });
        }
        // Free fall from about 5.7 blocks at 13 m/s^2.
        assertEquals(Math.sqrt(2 * 13 * 5.7), hit[0], 1.5);
        assertEquals(1f, hit[1]);
    }

    @Test
    void partialShapesSupportBodies() {
        GridWorld w = new GridWorld();
        for (int x = -3; x < 4; x++) {
            for (int z = -3; z < 4; z++) {
                w.partial.put(GridWorld.k(x, 0, z), new float[] {0, 0, 0, 1, 0.5f, 1});
            }
        }
        BodyPool p = new BodyPool(1);
        BodySolver s = new BodySolver(p);
        int i = spawn(p, Matter.MASONRY, ShapeFamily.BRICK, 0.5, 3, 0.5, 0.25f);
        for (int t = 0; t < 300; t++) {
            s.step(i, w, DT, ImpactListener.NONE);
        }
        assertEquals(0.75, p.y[i], 0.05);
    }

    @Test
    void collisionsSeparateBodiesAndBlastsWakeThem() {
        BodyPool p = new BodyPool(2);
        DebrisInteractions d = new DebrisInteractions(p, 1.25f, 0.72f);
        int a = spawn(p, Matter.ROCK, ShapeFamily.ROCK, 0, 5, 0, 0.3f);
        int b = spawn(p, Matter.ROCK, ShapeFamily.ROCK, 0.4, 5, 0, 0.3f);
        p.setVelocity(a, 5f, 0f, 0f);
        assertEquals(1, d.collide(0.1f, 2f, 100));
        assertTrue(p.vx[b] > 1f, "momentum passes to the struck body");
        assertTrue(p.vx[a] < 4f);
        p.setVelocity(b, 0, 0, 0);
        p.set(b, BodyPool.ASLEEP, true);
        assertNotEquals(0, d.blast(-2, 5, 0, 8, 2400f));
        assertTrue(p.vx[b] > 0.5f && !p.has(b, BodyPool.ASLEEP));
    }

    @Test
    void removalKeepsRemainingBodiesIntact() {
        BodyPool p = new BodyPool(3);
        spawn(p, Matter.ROCK, ShapeFamily.ROCK, 1, 0, 0, 0.1f);
        spawn(p, Matter.WOOD, ShapeFamily.BRICK, 2, 0, 0, 0.2f);
        spawn(p, Matter.SOIL, ShapeFamily.CLOD, 3, 0, 0, 0.3f);
        assertEquals(-1, p.add(Matter.ROCK, 0, 0, 0, 1, 1, 1, 1, Hulls.BOX));
        p.remove(0);
        assertEquals(2, p.count);
        assertEquals(3.0, p.x[0]);
        assertEquals(Matter.SOIL, p.matterOf(0));
        assertEquals(0.3f, p.hx[0]);
        assertEquals(2.0, p.x[1]);
    }
}
