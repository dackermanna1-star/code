package dev.upheaval.client.audio;

import dev.upheaval.client.sim.BlockLook;
import dev.upheaval.core.Matter;
import dev.upheaval.world.LevelVoxelField;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;

/**
 * Works out what kind of space the listener is in by casting a few rays per tick into the surroundings. The result is
 * a room size, how enclosed it is and how dull its walls are, which is all a reverb needs.
 */
final class AcousticProbe {
    /** Description of a space, handed to the sound thread as one immutable value. */
    record Room(float decay, float decayHf, float gain, float delay) {
        static final Room OPEN = new Room(0.3f, 0.7f, 0f, 0.01f);
    }

    private static final int RAYS = 32;
    private static final int PER_TICK = 4;
    private static final int REACH = 40;
    private static final float[][] DIRECTIONS = directions();

    private final float[] distance = new float[RAYS];
    private final float[] damping = new float[RAYS];
    private int next;
    private volatile Room room = Room.OPEN;

    Room room() {
        return this.room;
    }

    void tick(LevelVoxelField world, Vec3 ear) {
        for (int k = 0; k < PER_TICK; k++) {
            this.cast(this.next, world, ear);
            this.next = (this.next + 1) % RAYS;
        }
        float hits = 0f;
        float reach = 0f;
        float dull = 0f;
        for (int i = 0; i < RAYS; i++) {
            if (this.distance[i] > 0f) {
                hits++;
                reach += this.distance[i];
                dull += this.damping[i];
            }
        }
        if (hits == 0f) {
            this.room = Room.OPEN;
            return;
        }
        float enclosed = hits / RAYS;
        reach /= hits;
        dull /= hits;
        // Half the rays always meet the ground; only what comes on top of that makes a space.
        float closed = Math.max((enclosed - 0.58f) / 0.42f, 0f);
        // Sabine: decay grows with volume over absorbing surface, i.e. with mean distance over absorption.
        float decay = Math.min(0.35f + 0.13f * reach / (0.05f + dull), 7f) * (0.35f + 0.65f * closed);
        this.room = new Room(Math.max(decay, 0.2f), 0.85f - 0.5f * dull, closed * closed * 0.75f + closed * 0.1f, Math.min(reach / 343f, 0.1f));
    }

    private void cast(int i, LevelVoxelField world, Vec3 ear) {
        float[] d = DIRECTIONS[i];
        for (int s = 1; s <= REACH; s++) {
            int x = (int) Math.floor(ear.x + d[0] * s);
            int y = (int) Math.floor(ear.y + d[1] * s);
            int z = (int) Math.floor(ear.z + d[2] * s);
            if (world.blocks(x, y, z)) {
                this.distance[i] = s;
                BlockState state = world.state(x, y, z);
                this.damping[i] = state == null ? 0.3f : damping(BlockLook.of(state).matter);
                return;
            }
        }
        this.distance[i] = 0f;
    }

    static float damping(Matter m) {
        return switch (m) {
            case ROCK, MASONRY, METAL, GLASS, ICE -> 0.06f;
            case WOOD -> 0.22f;
            case GRAVEL, SAND, CLAY, SOIL -> 0.35f;
            case TURF -> 0.5f;
            case SNOW, FABRIC, FOLIAGE, PLANT -> 0.8f;
        };
    }

    /** Counts solid blocks between two points, up to a limit. */
    static int wallsBetween(LevelVoxelField world, Vec3 ear, double x, double y, double z, int limit) {
        double dx = x - ear.x;
        double dy = y - ear.y;
        double dz = z - ear.z;
        double d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        int steps = (int) Math.min(d, 64);
        int walls = 0;
        // Stop short of the source, which usually sits on or in the ground.
        for (int s = 1; s < steps - 1 && walls < limit; s++) {
            double t = s / d;
            if (world.blocks((int) Math.floor(ear.x + dx * t), (int) Math.floor(ear.y + dy * t), (int) Math.floor(ear.z + dz * t))) {
                walls++;
            }
        }
        return walls;
    }

    /** Evenly spread directions, visited in an order that keeps consecutive ones far apart. */
    private static float[][] directions() {
        float[][] d = new float[RAYS][];
        for (int i = 0; i < RAYS; i++) {
            int k = i * 13 % RAYS;
            double y = 1 - 2 * (k + 0.5) / RAYS;
            double r = Math.sqrt(1 - y * y);
            double a = k * 2.399963;
            d[i] = new float[] {(float) (Math.cos(a) * r), (float) y, (float) (Math.sin(a) * r)};
        }
        return d;
    }
}
