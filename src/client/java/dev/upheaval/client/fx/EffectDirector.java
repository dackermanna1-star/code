package dev.upheaval.client.fx;

import dev.upheaval.client.audio.DestructionAudio;
import dev.upheaval.client.sim.BlockLook;
import dev.upheaval.client.sim.ChunkViews;
import dev.upheaval.client.sim.DustSystem;
import dev.upheaval.client.sim.FragmentPool;
import dev.upheaval.client.sim.FragmentSystem;
import dev.upheaval.config.UpheavalConfig;
import dev.upheaval.core.FastRandom;
import dev.upheaval.core.Matter;
import dev.upheaval.core.ShapeFamily;
import dev.upheaval.net.DestructionPayload;
import java.util.ArrayList;
import java.util.List;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;

/**
 * Turns events into effects. Every recipe draws on the blocks that were really involved, and every number that matters
 * is randomised per event, so no two events look alike.
 */
public final class EffectDirector implements FragmentSystem.Listener, ChunkViews.HitListener {
    private static final float TAU = 6.2831855f;

    private final Emitter emit;
    private final FastRandom rng;
    private final CameraShake shake;
    private final DestructionAudio audio;
    private final Governor governor;
    private Vec3 camera = Vec3.ZERO;
    /** Dust puffs that impacts and trails may still add this tick. */
    private int smallPuffs;

    /** Recent impact energy, decaying within a couple of seconds. */
    private float commotion;

    private record Blast(double x, double y, double z, int tick) {
    }

    private final List<Blast> announced = new ArrayList<>();
    private int ticks;

    EffectDirector(Emitter emit, CameraShake shake, DestructionAudio audio, Governor governor) {
        this.emit = emit;
        this.rng = emit.rng;
        this.shake = shake;
        this.audio = audio;
        this.governor = governor;
    }

    void tick(Vec3 camera) {
        this.ticks++;
        this.camera = camera;
        this.smallPuffs = 14;
        this.announced.removeIf(b -> this.ticks - b.tick > 5);
    }

    // ---- Events ----------------------------------------------------------------------------------------------------

    void event(DestructionPayload p) {
        for (int i = 0; i < p.positions().length; i++) {
            if (p.kind() != DestructionPayload.Kind.STRESS) {
                long q = p.positions()[i];
                this.emit.world.expectEmpty(BlockPos.getX(q), BlockPos.getY(q), BlockPos.getZ(q));
            }
        }
        switch (p.kind()) {
            case BLAST -> {
                this.announced.add(new Blast(p.x(), p.y(), p.z(), this.ticks));
                if (UpheavalConfig.client().replaceExplosionEffects) {
                    this.blast(p);
                }
            }
            case WIND -> this.wind(p.x(), p.y(), p.z(), p.energy());
            case CRUMBLE -> this.crumble(p, false);
            case SHATTER -> this.crumble(p, true);
            case STRESS -> this.stress(p);
        }
    }

    /**
     * An explosion packet from the game itself. If the server has the mod its detailed announcement came first; on any
     * other server the effect is built from what can be seen around the blast.
     *
     * @return whether the vanilla effect should be skipped
     */
    boolean vanillaExplosion(Vec3 c, float radius) {
        if (!UpheavalConfig.client().replaceExplosionEffects) {
            return false;
        }
        for (Blast b : this.announced) {
            if (c.distanceToSqr(b.x, b.y, b.z) < 0.25) {
                return true;
            }
        }
        List<BlockPos> positions = new ArrayList<>();
        List<BlockState> states = new ArrayList<>();
        int r = (int) Math.ceil(radius * 0.8f);
        BlockPos centre = BlockPos.containing(c);
        for (BlockPos p : BlockPos.betweenClosed(centre.offset(-r, -r, -r), centre.offset(r, r, r))) {
            BlockState s = this.emit.world.state(p.getX(), p.getY(), p.getZ());
            double d = Math.sqrt(p.getCenter().distanceToSqr(c));
            // Mimics the ragged edge of a vanilla crater, including its dependence on toughness.
            if (s != null && !s.isAir() && s.getFluidState().isEmpty()
                && d < radius * this.rng.range(0.55f, 0.85f) - s.getBlock().getExplosionResistance() * 0.12f) {
                positions.add(p.immutable());
                states.add(s);
            }
        }
        this.blast(DestructionPayload.of(DestructionPayload.Kind.BLAST, c.x, c.y, c.z, radius, positions, states));
        return true;
    }

    private float reach(double x, double y, double z) {
        double d = Math.sqrt(this.camera.distanceToSqr(x, y, z));
        float range = UpheavalConfig.client().simulationRange;
        // Full amount nearby, a third at the edge, nothing solid beyond it.
        return d > range * 1.1 ? 0f : (float) Math.min(1.15 - 0.8 * d / range, 1.0);
    }

    private float distance(double x, double y, double z) {
        return (float) Math.sqrt(this.camera.distanceToSqr(x, y, z));
    }

    private void blast(DestructionPayload p) {
        UpheavalConfig.Client cfg = UpheavalConfig.client();
        FastRandom r = this.rng;
        double cx = p.x();
        double cy = p.y();
        double cz = p.z();
        float power = Math.max(p.energy(), 0.5f);
        float scale = power / 4f;
        float far = this.distance(cx, cy, cz);
        this.shake.add(Math.min(scale, 3f) * Math.max(1f - far / (16f + power * 9f), 0f) * 1.15f);
        this.audio.explosion(cx, cy, cz, power, this.dominant(p));
        if (far > 260f) {
            return;
        }
        float near = this.reach(cx, cy, cz);
        float quality = this.governor.quality();
        this.emit.fragments.blast(cx, cy, cz, power * 2.6f, 900f * scale);
        this.emit.dust.push(cx, cy, cz, power * 3.5f, 9f * scale);

        boolean submerged = this.emit.isWater(cx, cy, cz);
        int light = this.emit.light(cx, cy, cz);
        for (int k = 1; k <= 3; k++) {
            light = Emitter.brighter(light, this.emit.light(cx, cy + k * 1.5, cz));
        }
        if (submerged) {
            this.waterBurst(cx, cy, cz, power, light);
        } else {
            this.fireball(cx, cy, cz, power, quality, light);
        }

        // Ejecta leave in rays rather than evenly, which is what gives a real blast its ragged outline.
        int rays = 4 + r.nextInt(5);
        float[] rayAngle = new float[rays];
        float[] rayLift = new float[rays];
        for (int k = 0; k < rays; k++) {
            rayAngle[k] = r.next() * TAU;
            rayLift[k] = r.range(0.45f, 2.2f);
        }
        int samples = p.positions().length;
        float launch = 7.5f + 2.1f * power;
        if (samples > 0 && near > 0f) {
            float solid = Math.min(p.total() / (18f * scale + 6f), 1f);
            int fragments = r.round(250f * (float) Math.pow(scale, 1.2) * cfg.debrisDensity * quality * near * solid);
            int grains = r.round(fragments * 2.6f);
            for (int n = 0; n < fragments + grains; n++) {
                int i = r.nextInt(samples);
                BlockLook look = BlockLook.of(p.states()[i]);
                boolean small = n >= fragments;
                if (small && !r.chance(0.25f + 0.75f * look.matter.grain)) {
                    continue;
                }
                long q = p.positions()[i];
                double x = BlockPos.getX(q) + r.next();
                double y = BlockPos.getY(q) + r.next();
                double z = BlockPos.getZ(q) + r.next();
                float dx = (float) (x - cx);
                float dy = (float) (y - cy);
                float dz = (float) (z - cz);
                float d = (float) Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.35f;
                // What lies below the charge cannot go down, so it leaves upwards and outwards.
                dy = dy < 0f ? 0.45f * d - dy * 0.55f : dy + 0.35f * d;
                dx += r.gauss() * 0.28f * d;
                dz += r.gauss() * 0.28f * d;
                if (r.chance(0.45f)) {
                    int k = r.nextInt(rays);
                    float spread = rayAngle[k] + r.gauss() * 0.10f;
                    dx = (float) Math.cos(spread) * d + dx * 0.15f;
                    dz = (float) Math.sin(spread) * d + dz * 0.15f;
                    dy = d * rayLift[k] * r.range(0.85f, 1.15f);
                }
                float inv = 1f / (float) Math.sqrt(dx * dx + dy * dy + dz * dz + 1e-4f);
                float v = launch * r.range(0.3f, 1.25f) * (1.15f - 0.5f * Math.min(d / (power + 1f), 1f));
                int tint = this.emit.tint(look, x, y, z);
                int lit = Emitter.glowing(light, 11);
                if (small) {
                    this.emit.grain(look, tint, x, y, z, dx * inv * v * 1.25f, dy * inv * v * 1.15f, dz * inv * v * 1.25f, lit);
                    continue;
                }
                // Soil holds together in clods, so blasts in the ground throw more large pieces than the power law gives.
                float size = look.matter.isEarth() && r.chance(0.3f) ? r.range(0.13f, 0.30f) : this.emit.fragmentSize(0.06f, 0.26f + 0.05f * Math.min(power, 6f) / 4f);
                v *= 1.1f - 0.9f * size;
                int f = this.emit.fragment(look, tint, x, y, z, size, dx * inv * v, dy * inv * v, dz * inv * v, lit);
                if (f >= 0 && size > 0.10f && look.matter.dust > 0.1f && r.chance(0.55f)) {
                    this.emit.fragments.pool.trail[f] = r.range(0.35f, 1.3f);
                }
            }
        }
        if (samples > 0) {
            this.plume(p, power, quality, light);
            this.jets(p, power, quality, light, launch, rayAngle, rayLift);
        }
        if (!submerged) {
            this.confined(p, power, quality, light);
            this.surge(cx, cy, cz, power, quality, light);
        }
        this.ruffle(cx, cy, cz, power * 2.4f, 5f + power, near * quality);
    }

    private void fireball(double cx, double cy, double cz, float power, float quality, int light) {
        FastRandom r = this.rng;
        float size = 0.55f + 0.16f * power;
        // A flash so short that it registers as light rather than as an object.
        int flash = this.emit.dust.spawn(cx, cy, cz, 0f, 0f, 0f, power * 0.75f, power * 0.5f, 1f, 0.16f, 0f, 1f, 0.9f, 0.7f, 0xF000F0);
        if (flash >= 0) {
            this.emit.dust.tile[flash] = DustSystem.DISC;
            this.emit.dust.heat[flash] = 1f;
            this.emit.dust.cooling[flash] = 3f;
        }
        int puffs = r.round((9f + 3.2f * power) * (0.5f + 0.5f * quality));
        for (int k = 0; k < puffs; k++) {
            float a = r.next() * TAU;
            float up = r.range(-0.25f, 1f);
            float flat = (float) Math.sqrt(Math.max(1f - up * up, 0f));
            float v = r.range(0.25f, 1f) * (4f + 1.5f * power);
            float dx = (float) Math.cos(a) * flat;
            float dz = (float) Math.sin(a) * flat;
            double at = r.next() * power * 0.22;
            float soot = r.range(0.13f, 0.30f);
            int i = this.emit.dust.spawn(cx + dx * at, cy + up * at, cz + dz * at, dx * v, up * v * 0.9f + 1.2f, dz * v, size * r.range(0.6f, 1.15f),
                size * r.range(1.1f, 2.1f), r.range(0.75f, 1f), r.range(2.2f, 5.5f) * (0.75f + power * 0.07f), -0.75f, soot * 1.06f, soot, soot * 0.96f, light);
            if (i >= 0) {
                this.emit.dust.heat[i] = r.range(0.6f, 1f);
                this.emit.dust.cooling[i] = r.range(1.1f, 2.1f) / (0.6f + 0.13f * power);
            }
        }
    }

    /** The cloud of pulverised ground: heavy at the bottom, thinner and finer the higher it goes. */
    private void plume(DestructionPayload p, float power, float quality, int light) {
        FastRandom r = this.rng;
        int samples = p.positions().length;
        float scale = power / 4f;
        float solid = Math.min(p.total() / (14f * scale + 4f), 1f);
        int puffs = r.round(44f * (float) Math.pow(scale, 1.15) * UpheavalConfig.client().dustDensity * (0.35f + 0.65f * quality) * solid);
        float lean = r.next() * TAU;
        for (int n = 0; n < puffs; n++) {
            int i = r.nextInt(samples);
            BlockLook look = BlockLook.of(p.states()[i]);
            if (!r.chance(0.12f + look.matter.dust)) {
                continue;
            }
            long q = p.positions()[i];
            double x = BlockPos.getX(q) + r.next();
            double y = BlockPos.getY(q) + r.next();
            double z = BlockPos.getZ(q) + r.next();
            float dx = (float) (x - p.x());
            float dz = (float) (z - p.z());
            float d = (float) Math.sqrt(dx * dx + dz * dz) + 0.6f;
            float rise = r.next();
            float out = r.range(1.2f, 4.2f) * (1.25f - rise * 0.8f) * (0.7f + 0.3f * scale);
            float up = (1.5f + rise * rise * (7f + 2.2f * power)) * (0.75f + 0.25f * scale);
            float size = r.range(0.45f, 0.95f) * (0.75f + 0.25f * scale);
            this.emit.dust(look, this.emit.tint(look, x, y, z), x, y, z, dx / d * out + (float) Math.cos(lean) * rise, up, dz / d * out + (float) Math.sin(lean) * rise,
                size, size * r.range(1.6f, 3.6f), r.range(0.45f, 0.9f), r.range(4.5f, 13f) * (0.8f + 0.2f * scale), light);
        }
    }

    /** Streaks of pulverised ground along the rays of ejecta. They shoot out, hang for a moment and rain down again. */
    private void jets(DestructionPayload p, float power, float quality, int light, float launch, float[] angle, float[] lift) {
        FastRandom r = this.rng;
        float solid = Math.min(p.total() / (14f * power / 4f + 4f), 1f);
        int perJet = r.round(11f * solid * UpheavalConfig.client().dustDensity * (0.4f + 0.6f * quality));
        for (int k = 0; k < angle.length; k += 1 + r.nextInt(2)) {
            int i = r.nextInt(p.positions().length);
            BlockLook look = BlockLook.of(p.states()[i]);
            if (!r.chance(0.1f + look.matter.dust)) {
                continue;
            }
            int tint = this.emit.tint(look, p.x(), p.y(), p.z());
            float inv = 1f / (float) Math.sqrt(1f + lift[k] * lift[k]);
            float dx = (float) Math.cos(angle[k]) * inv;
            float dy = lift[k] * inv;
            float dz = (float) Math.sin(angle[k]) * inv;
            float reach = launch * r.range(0.9f, 1.5f);
            float free = this.emit.clearance(p.x(), p.y() + 0.6, p.z(), dx, dy, dz, power);
            for (int j = 0; j < perJet; j++) {
                // The tip of a jet is thin and fast, its foot broad and slow.
                float t = (j + r.next()) / perJet;
                float size = (0.60f - 0.34f * t) * (0.75f + 0.25f * power / 4f);
                double at = Math.min(0.3 + t * power * 0.55, free);
                float v = reach * (0.35f + 0.55f * t);
                int d = this.emit.dust(look, tint, p.x() + dx * at, p.y() + 0.3 + dy * at, p.z() + dz * at, dx * v + r.gauss() * 0.4f, dy * v + r.gauss() * 0.4f,
                    dz * v + r.gauss() * 0.4f, size, size * r.range(1.3f, 2.2f), r.range(0.6f, 0.95f) * (1f - 0.35f * t), r.range(2.2f, 3.8f) * (1f - 0.55f * t), light);
                if (d >= 0) {
                    this.emit.dust.weight[d] = r.range(1.2f, 2.8f);
                }
            }
        }
    }

    /** Where walls hold the blast in, the dust has nowhere to go but along the passage. */
    private void confined(DestructionPayload p, float power, float quality, int light) {
        FastRandom r = this.rng;
        final int rays = 26;
        float far = 4f + power * 4f;
        float[] dir = new float[rays * 3];
        float[] free = new float[rays];
        float wall = power * 1.6f + 1.5f;
        int held = 0;
        double y = p.y() + 0.4;
        for (int k = 0; k < rays; k++) {
            float up = 0.95f - 1.15f * (k + 0.5f) / rays;
            float flat = (float) Math.sqrt(1f - up * up);
            dir[k * 3] = (float) Math.cos(k * 2.39996f) * flat;
            dir[k * 3 + 1] = up;
            dir[k * 3 + 2] = (float) Math.sin(k * 2.39996f) * flat;
            free[k] = this.emit.clearance(p.x(), y, p.z(), dir[k * 3], up, dir[k * 3 + 2], far);
            held += free[k] < wall ? 1 : 0;
        }
        float pressure = (held / (float) rays - 0.45f) / 0.4f;
        if (pressure <= 0f || p.positions().length == 0) {
            return;
        }
        int puffs = r.round((22f + 9f * power) * Math.min(pressure, 1f) * UpheavalConfig.client().dustDensity * (0.4f + 0.6f * quality));
        for (int n = 0; n < puffs; n++) {
            // Of a few random directions the one with the most room wins.
            int k = r.nextInt(rays);
            for (int again = 0; again < 3; again++) {
                int other = r.nextInt(rays);
                k = free[other] > free[k] ? other : k;
            }
            BlockLook look = BlockLook.of(p.states()[r.nextInt(p.states().length)]);
            if (!r.chance(0.25f + look.matter.dust)) {
                continue;
            }
            float at = free[k] * r.range(0.1f, 0.85f);
            float v = r.range(5f, 13f) * (0.6f + 0.1f * power);
            double x = p.x() + dir[k * 3] * at;
            double z = p.z() + dir[k * 3 + 2] * at;
            float size = r.range(0.6f, 1.1f);
            this.emit.dust(look, this.emit.tint(look, x, y, z), x, y + dir[k * 3 + 1] * at, z, dir[k * 3] * v, dir[k * 3 + 1] * v * 0.5f, dir[k * 3 + 2] * v, size,
                size * r.range(1.2f, 2.2f), r.range(0.4f, 0.75f), r.range(7f, 17f), this.emit.light(x, y, z));
        }
    }

    /** Ground-hugging ring of dust that the pressure wave lifts off the surface. */
    private void surge(double cx, double cy, double cz, float power, float quality, int light) {
        FastRandom r = this.rng;
        int n = r.round((12f + 3.5f * power) * UpheavalConfig.client().dustDensity * (0.4f + 0.6f * quality));
        float phase = r.next() * TAU;
        for (int k = 0; k < n; k++) {
            float a = phase + (k + r.next() * 0.8f) / n * TAU;
            float at = power * r.range(0.45f, 0.95f);
            double x = cx + Math.cos(a) * at;
            double z = cz + Math.sin(a) * at;
            int y = this.emit.ground(x, cy + 2.5, z, 6);
            BlockLook look = y == Integer.MIN_VALUE ? null : this.emit.lookAt((int) Math.floor(x), y, (int) Math.floor(z));
            if (look == null || !r.chance(0.2f + look.matter.dust)) {
                continue;
            }
            float v = r.range(4f, 9f) * (0.65f + 0.35f * power / 4f);
            float size = r.range(0.35f, 0.75f);
            this.emit.dust(look, this.emit.tint(look, x, y, z), x, y + 1.2, z, (float) Math.cos(a) * v, r.range(0.1f, 0.9f), (float) Math.sin(a) * v, size,
                size * r.range(1.8f, 3.2f), r.range(0.25f, 0.55f), r.range(2.2f, 5.5f), light);
        }
    }

    /** The pressure wave tears at grass and leaves around the event without breaking them. */
    private void ruffle(double cx, double cy, double cz, float radius, float strength, float amount) {
        FastRandom r = this.rng;
        int tries = r.round(80f * UpheavalConfig.client().debrisDensity * amount);
        for (int k = 0; k < tries; k++) {
            float a = r.next() * TAU;
            float at = radius * (float) Math.sqrt(r.range(0.06f, 1f));
            double x = cx + Math.cos(a) * at;
            double z = cz + Math.sin(a) * at;
            float push = strength * (1.1f - at / radius);
            BlockLook found = null;
            double y = 0;
            if (r.chance(0.55f)) {
                int g = this.emit.ground(x, cy + 3.5, z, 8);
                if (g != Integer.MIN_VALUE) {
                    BlockLook plant = this.emit.lookAt((int) Math.floor(x), g + 1, (int) Math.floor(z));
                    BlockLook soil = this.emit.lookAt((int) Math.floor(x), g, (int) Math.floor(z));
                    found = plant != null && plant.matter.isVegetation() ? plant : soil != null && soil.matter == Matter.TURF ? soil : null;
                    y = g + 1.05 + r.next() * (found == plant ? 0.5 : 0.05);
                }
            } else {
                y = cy + r.range(-0.3f, 1f) * radius;
                found = this.emit.lookAt((int) Math.floor(x), (int) Math.floor(y), (int) Math.floor(z));
                found = found != null && found.matter == Matter.FOLIAGE ? found : null;
            }
            if (found == null) {
                continue;
            }
            int light = this.emit.light(x, y, z);
            int tint = this.emit.tint(found, x, y, z);
            ShapeFamily f = found.matter == Matter.FOLIAGE ? ShapeFamily.LEAF : ShapeFamily.BLADE;
            int count = 1 + r.nextInt(3);
            for (int j = 0; j < count; j++) {
                float v = push * r.range(0.3f, 1f);
                this.emit.fragments.spawn(found, f, tint, x + r.signed() * 0.4, y, z + r.signed() * 0.4,
                    f == ShapeFamily.LEAF ? r.range(0.045f, 0.09f) : r.range(0.06f, 0.15f), (float) Math.cos(a) * v, r.range(0.8f, 3.2f), (float) Math.sin(a) * v, light);
            }
        }
    }

    private void waterBurst(double cx, double cy, double cz, float power, int light) {
        FastRandom r = this.rng;
        double surface = cy;
        for (int k = 0; k < 12 && this.emit.isWater(cx, surface, cz); k++) {
            surface += 1;
        }
        float depth = (float) (surface - cy);
        for (int k = 0; k < 30 + power * 14; k++) {
            this.emit.level.addParticle(ParticleTypes.BUBBLE, cx + r.gauss() * power * 0.4, cy + r.gauss() * power * 0.4, cz + r.gauss() * power * 0.4,
                r.signed() * 0.6, r.next() * 0.8, r.signed() * 0.6);
        }
        float strength = Math.max(1f - depth / (power * 2.2f), 0f);
        if (strength <= 0f || this.emit.isWater(cx, surface, cz)) {
            return;
        }
        this.audio.splash(cx, surface, cz, strength * Math.min(power / 4f, 1.5f));
        int spray = r.round((14f + 6f * power) * strength * UpheavalConfig.client().dustDensity);
        for (int k = 0; k < spray; k++) {
            float a = r.next() * TAU;
            float at = r.next() * power * 0.5f;
            float up = r.range(5f, 13f + power * 1.5f) * strength;
            int i = this.emit.dust.spawn(cx + Math.cos(a) * at, surface + 0.2, cz + Math.sin(a) * at, (float) Math.cos(a) * r.range(0.5f, 3f), up,
                (float) Math.sin(a) * r.range(0.5f, 3f), r.range(0.3f, 0.7f), r.range(0.8f, 1.6f), r.range(0.4f, 0.75f), r.range(1.2f, 2.8f), 5.5f, 0.86f, 0.92f, 0.97f, light);
            if (i >= 0) {
                this.emit.dust.tile[i] = (byte) (DustSystem.WISP + r.nextInt(4));
            }
        }
        for (int k = 0; k < 50 * strength * power / 4f; k++) {
            float a = r.next() * TAU;
            this.emit.level.addParticle(ParticleTypes.SPLASH, cx + Math.cos(a) * power * r.next(), surface + 0.1, cz + Math.sin(a) * power * r.next(), 0, 0, 0);
        }
    }

    private void wind(double x, double y, double z, float power) {
        this.emit.fragments.blast(x, y, z, power * 3f, 420f);
        this.emit.dust.push(x, y, z, power * 4f, 10f);
        float quality = this.governor.quality();
        this.surge(x, y, z, Math.max(power, 1.5f), quality * 0.6f, this.emit.light(x, y, z));
        this.ruffle(x, y, z, power * 2.5f, 6f, quality);
        this.shake.add(Math.max(0.25f - this.distance(x, y, z) / 40f, 0f));
    }

    /**
     * Blocks giving way in place, or a falling piece going to bits.
     *
     * @param burst whether the pieces fly apart instead of just dropping
     */
    private void crumble(DestructionPayload p, boolean burst) {
        int samples = p.positions().length;
        if (samples == 0 || this.distance(p.x(), p.y(), p.z()) > 200f) {
            return;
        }
        UpheavalConfig.Client cfg = UpheavalConfig.client();
        FastRandom r = this.rng;
        float quality = this.governor.quality();
        float near = this.reach(p.x(), p.y(), p.z());
        float perSample = (float) p.total() / samples;
        // Large failures get fewer pieces per block; past a point more of them only adds noise.
        float share = (float) Math.pow(Math.max(p.total(), 1), -0.38);
        float fragments = Math.min(13f * share * perSample, 9f) * cfg.debrisDensity * quality * near;
        float puffs = Math.min(3.4f * share * perSample, 3f) * cfg.dustDensity * (0.4f + 0.6f * quality);
        float speed = burst ? 1.2f + p.energy() * 0.32f : 0.7f;
        // Blocks from the inside of a wall have no light of their own yet. Give them nearly that of the brightest one.
        int bright = 0;
        for (int i = 0; i < samples; i += 1 + samples / 48) {
            long q = p.positions()[i];
            bright = Emitter.brighter(bright, this.emit.light(BlockPos.getX(q) + 0.5, BlockPos.getY(q) + 0.5, BlockPos.getZ(q) + 0.5));
        }
        bright = Math.max((bright & 0xFFFF) - 32, 0) | Math.max((bright >>> 16) - 32, 0) << 16;
        for (int i = 0; i < samples; i++) {
            long q = p.positions()[i];
            int bx = BlockPos.getX(q);
            int by = BlockPos.getY(q);
            int bz = BlockPos.getZ(q);
            BlockLook look = BlockLook.of(p.states()[i]);
            int light = Emitter.brighter(bright, this.emit.light(bx + 0.5, by + 0.5, bz + 0.5));
            int tint = this.emit.tint(look, bx, by, bz);
            float ox = (float) (bx + 0.5 - p.x());
            float oz = (float) (bz + 0.5 - p.z());
            float od = (float) Math.sqrt(ox * ox + oz * oz) + 0.8f;
            int n = r.round(fragments);
            for (int k = 0; k < n; k++) {
                float vx = r.gauss() * speed + (burst ? ox / od * speed : 0f);
                float vz = r.gauss() * speed + (burst ? oz / od * speed : 0f);
                float vy = burst ? r.range(-0.1f, 1.1f) * speed : -r.next() * 1.6f;
                this.emit.fragment(look, tint, bx + r.next(), by + r.next(), bz + r.next(), this.emit.fragmentSize(0.05f, 0.30f), vx, vy, vz, light);
            }
            int g = r.round(fragments * 2.6f * look.matter.grain);
            for (int k = 0; k < g; k++) {
                this.emit.grain(look, tint, bx + r.next(), by + r.next(), bz + r.next(), r.gauss() * speed * 1.2f, burst ? r.range(-0.2f, 1.4f) * speed : -r.next(),
                    r.gauss() * speed * 1.2f, light);
            }
            int d = r.round(puffs * look.matter.dust);
            for (int k = 0; k < d; k++) {
                float size = r.range(0.35f, 0.75f);
                this.emit.dust(look, tint, bx + r.next(), by + r.next(), bz + r.next(), r.gauss() * (0.5f + speed * 0.5f), burst ? r.next() * speed * 0.6f : r.signed() * 0.6f,
                    r.gauss() * (0.5f + speed * 0.5f), size, size * r.range(1.5f, 3f), r.range(0.3f, 0.65f), r.range(3.5f, 9f), light);
            }
        }
        Matter m = this.dominant(p);
        if (burst) {
            this.audio.shatter(p.x(), p.y(), p.z(), m, p.total(), p.energy());
        } else {
            this.audio.crumble(p.x(), p.y(), p.z(), m, p.total());
        }
        float weight = Math.min(p.total() / 60f, 1f);
        this.shake.add(weight * 0.55f * Math.max(1f - this.distance(p.x(), p.y(), p.z()) / 45f, 0f));
    }

    /** Grit trickling from cracks is the only warning before something comes down. */
    private void stress(DestructionPayload p) {
        FastRandom r = this.rng;
        int samples = p.positions().length;
        int spots = Math.min(samples, 14);
        for (int k = 0; k < spots; k++) {
            int i = r.nextInt(samples);
            long q = p.positions()[i];
            int bx = BlockPos.getX(q);
            int by = BlockPos.getY(q);
            int bz = BlockPos.getZ(q);
            Direction side = Direction.values()[r.nextInt(6)];
            side = side == Direction.UP ? Direction.DOWN : side;
            if (this.emit.world.blocks(bx + side.getStepX(), by + side.getStepY(), bz + side.getStepZ())) {
                continue;
            }
            BlockLook look = BlockLook.of(p.states()[i]);
            double x = bx + 0.5 + side.getStepX() * 0.53;
            double y = by + 0.5 + side.getStepY() * 0.53;
            double z = bz + 0.5 + side.getStepZ() * 0.53;
            int light = this.emit.light(x, y, z);
            int tint = this.emit.tint(look, x, y, z);
            for (int g = 0; g < 5; g++) {
                this.emit.grain(look, tint, x + r.signed() * 0.2, y, z + r.signed() * 0.2, side.getStepX() * 0.4f + r.signed() * 0.3f, -r.next(),
                    side.getStepZ() * 0.4f + r.signed() * 0.3f, light);
            }
            if (r.chance(0.6f * look.matter.dust + 0.1f)) {
                this.emit.dust(look, tint, x, y, z, side.getStepX() * 0.5f, -0.5f, side.getStepZ() * 0.5f, 0.12f, 0.45f, 0.35f, r.range(1.2f, 2.6f), light);
            }
        }
        this.audio.stress(p.x(), p.y(), p.z(), this.dominant(p), p.total());
    }

    private Matter dominant(DestructionPayload p) {
        int[] votes = new int[Matter.values().length];
        int best = -1;
        for (BlockState s : p.states()) {
            Matter m = BlockLook.of(s).matter;
            votes[m.ordinal()]++;
            // Plants are along for the ride; they never set the tone.
            if (!m.isVegetation() && (best < 0 || votes[m.ordinal()] > votes[best])) {
                best = m.ordinal();
            }
        }
        return best < 0 ? p.states().length > 0 ? BlockLook.of(p.states()[0]).matter : Matter.SOIL : Matter.byId(best);
    }

    // ---- Heavy chunks ----------------------------------------------------------------------------------------------

    @Override
    public void chunkHit(ChunkViews.View v, double x, double y, double z, float normalY, float speed) {
        FastRandom r = this.rng;
        float far = this.distance(x, y, z);
        float tonnes = v.mass / 1000f;
        this.audio.chunkImpact(x, y, z, v.matter, tonnes, speed);
        if (far > 180f || speed < 1.4f) {
            return;
        }
        // Dust follows energy, but sub-linearly: a tenfold impact does not make a tenfold cloud.
        float energy = (float) Math.pow(tonnes * speed * speed * 0.02f, 0.6);
        float quality = this.governor.quality();
        this.shake.add(Math.min(energy * 0.16f, 0.7f) * Math.max(1f - far / 40f, 0f));
        int gx = (int) Math.floor(x);
        int gy = (int) Math.floor(y - 0.3 * Math.max(normalY, 0f));
        int gz = (int) Math.floor(z);
        BlockLook ground = this.emit.lookAt(gx, gy, gz);
        int light = this.emit.light(x, y + 0.3, z);
        float radius = Math.min(v.mesh.radius, 2.5f);
        // Many heavy blows in a short time raise one large cloud rather than hundreds of small ones.
        this.commotion += energy;
        float swell = 1f + 0.95f * this.commotion / (this.commotion + 70f);
        int puffs = Math.min(r.round((1f + energy * 4f) / swell * UpheavalConfig.client().dustDensity * (0.4f + 0.6f * quality)), 26);
        float phase = r.next() * TAU;
        for (int k = 0; k < puffs; k++) {
            BlockLook look = ground != null && r.chance(0.5f) ? ground : v.look;
            if (!r.chance(0.15f + look.matter.dust)) {
                continue;
            }
            float a = phase + (k + r.next()) / puffs * TAU;
            float out = r.range(0.8f, 1.8f) * Math.min(1.2f + speed * 0.32f, 6f);
            float size = r.range(0.25f, 0.5f) * (0.8f + Math.min(energy * 0.25f, 0.9f)) * swell;
            this.emit.dust(look, this.emit.tint(look, x, y, z), x + Math.cos(a) * radius * 0.5, y + 0.15, z + Math.sin(a) * radius * 0.5, (float) Math.cos(a) * out,
                r.range(0.2f, 1.3f) + energy * 0.12f, (float) Math.sin(a) * out, size, size * r.range(1.6f, 3.2f), r.range(0.3f, 0.65f), r.range(2.5f, 7f) * swell, light);
        }
        float near = this.reach(x, y, z);
        int chips = Math.min(r.round(energy * 6f * UpheavalConfig.client().debrisDensity * quality * near), 30);
        for (int k = 0; k < chips; k++) {
            BlockLook look = ground != null && r.chance(0.35f) ? ground : v.look;
            float a = r.next() * TAU;
            float s = r.range(0.4f, 1.2f) * Math.min(speed * 0.45f, 6.5f);
            int tint = this.emit.tint(look, x, y, z);
            double px = x + Math.cos(a) * radius * 0.35;
            double pz = z + Math.sin(a) * radius * 0.35;
            this.emit.fragment(look, tint, px, y + 0.2, pz, this.emit.fragmentSize(0.045f, 0.2f), (float) Math.cos(a) * s, r.range(0.3f, 1f) * s, (float) Math.sin(a) * s, light);
            for (int g = 0; g < 3; g++) {
                this.emit.grain(look, tint, px, y + 0.1, pz, (float) Math.cos(a) * s * 1.2f + r.signed(), r.range(0.3f, 1.4f) * s, (float) Math.sin(a) * s * 1.2f + r.signed(), light);
            }
        }
    }

    /** Per-tick effects of a moving chunk: dust streaming off it, debris shoved aside, rolling and sliding noise. */
    void chunkMotion(ChunkViews views) {
        this.commotion *= 0.965f;
        FastRandom r = this.rng;
        for (ChunkViews.View v : views.all()) {
            float speed = v.velocity.length();
            double x = v.x(0f);
            double y = v.y(0f);
            double z = v.z(0f);
            boolean touching = views.ticks() - v.lastContact < 7;
            if (speed > 2.5f) {
                this.emit.fragments.sweep(x, y, z, v.mesh.radius + 0.2f, v.velocity.x, v.velocity.y, v.velocity.z);
            }
            if (this.distance(x, y, z) > 120f) {
                continue;
            }
            if (speed > 3f && v.matter.dust > 0.1f && this.smallPuffs > 0 && r.chance(Math.min(speed * 0.035f, 0.5f) * this.governor.quality())) {
                this.smallPuffs--;
                float s = v.mesh.radius * r.range(0.25f, 0.45f);
                this.emit.dust(v.look, this.emit.tint(v.look, x, y, z), x + r.signed() * s, y + r.signed() * s, z + r.signed() * s, v.velocity.x * 0.25f, v.velocity.y * 0.2f,
                    v.velocity.z * 0.25f, s, s * 2.2f, 0.32f, r.range(1.8f, 4f), v.light);
            }
            if (!touching) {
                continue;
            }
            float flat = (float) Math.sqrt(v.velocity.x * v.velocity.x + v.velocity.z * v.velocity.z);
            v.rollPhase += v.spin * 0.05f + flat * 0.012f;
            if (v.rollPhase > 1.35f) {
                v.rollPhase = r.next() * 0.35f;
                if (v.spin > flat * 0.35f) {
                    this.audio.roll(x, y, z, v.matter, v.mass / 1000f, Math.max(flat, v.spin));
                } else if (flat > 1f) {
                    this.audio.slide(x, y, z, v.matter, v.mass / 1000f, flat);
                }
            }
        }
    }

    // ---- Fragments -------------------------------------------------------------------------------------------------

    @Override
    public void fragmentImpact(int i, double x, double y, double z, float nx, float ny, float nz, float speed) {
        FragmentPool p = this.emit.fragments.pool;
        Matter m = p.matterOf(i);
        float size = p.radius[i];
        if (size > 0.06f && !m.isVegetation()) {
            this.audio.fragmentImpact(x, y, z, m, size, speed);
        }
        if (size < 0.09f || speed < 3f || this.smallPuffs <= 0 || this.distance(x, y, z) > 60f) {
            return;
        }
        BlockLook ground = this.emit.lookAt((int) Math.floor(x - nx * 0.2), (int) Math.floor(y - ny * 0.2), (int) Math.floor(z - nz * 0.2));
        if (ground == null) {
            return;
        }
        FastRandom r = this.rng;
        int tint = this.emit.tint(ground, x, y, z);
        int light = p.light[i];
        if (r.chance(ground.matter.dust * 0.8f)) {
            this.smallPuffs--;
            float s = size * r.range(0.7f, 1.2f);
            this.emit.dust(ground, tint, x, y + 0.05, z, nx * 0.8f + r.signed() * 0.5f, ny * 0.8f, nz * 0.8f + r.signed() * 0.5f, s, s * 3.2f, 0.4f, r.range(1f, 2.4f), light);
        }
        int chips = r.round(speed * size * 4f * this.governor.quality());
        for (int k = 0; k < Math.min(chips, 5); k++) {
            this.emit.grain(ground, tint, x, y + 0.04, z, nx * 2f + r.signed() * speed * 0.3f, ny * r.range(0.5f, 1f) * speed * 0.4f, nz * 2f + r.signed() * speed * 0.3f, light);
        }
    }

    @Override
    public void fragmentTrail(int i) {
        FragmentPool p = this.emit.fragments.pool;
        if (this.smallPuffs <= 0 || (this.ticks + i & 1) != 0 || p.speedSqr(i) < 9f) {
            return;
        }
        this.smallPuffs--;
        FastRandom r = this.rng;
        Matter m = p.matterOf(i);
        // Trails take a neutral tone between the common dust colours; at this size only brightness reads.
        float warm = m.isEarth() ? 0.50f : 0.66f;
        float s = p.radius[i] * r.range(0.5f, 0.9f);
        this.emit.dust.spawn(p.x[i], p.y[i], p.z[i], p.vx[i] * 0.12f, p.vy[i] * 0.12f, p.vz[i] * 0.12f, s, s * 3f, 0.34f, r.range(0.8f, 1.9f), 0.3f, warm, warm * (m.isEarth() ? 0.82f : 0.97f),
            warm * (m.isEarth() ? 0.62f : 0.93f), p.light[i]);
    }

    // ---- Everyday events -------------------------------------------------------------------------------------------

    /** A block broken by hand or by anything else that shows the normal break effect. */
    boolean blockBroken(BlockPos pos, BlockState state) {
        if (!UpheavalConfig.client().replaceBlockBreakEffects) {
            return false;
        }
        float near = this.reach(pos.getX(), pos.getY(), pos.getZ());
        if (near <= 0f || state.isAir()) {
            return near <= 0f;
        }
        this.emit.world.expectEmpty(pos.getX(), pos.getY(), pos.getZ());
        FastRandom r = this.rng;
        BlockLook look = BlockLook.of(state);
        var shape = state.getShape(this.emit.level, pos);
        if (shape.isEmpty()) {
            return false;
        }
        var box = shape.bounds();
        float volume = (float) Math.min(box.getXsize() * box.getYsize() * box.getZsize(), 1.0);
        float amount = (0.3f + 0.7f * volume) * near * this.governor.quality() * Math.min(UpheavalConfig.client().debrisDensity, 1.5f);
        int light = this.emit.light(pos.getX() + 0.5, pos.getY() + 0.5, pos.getZ() + 0.5);
        int tint = this.emit.tint(look, pos.getX(), pos.getY(), pos.getZ());
        int n = r.round(12f * amount);
        for (int k = 0; k < n; k++) {
            this.emit.fragment(look, tint, pos.getX() + r.range((float) box.minX, (float) box.maxX), pos.getY() + r.range((float) box.minY, (float) box.maxY),
                pos.getZ() + r.range((float) box.minZ, (float) box.maxZ), this.emit.fragmentSize(0.035f, 0.14f), r.gauss() * 1.3f, r.range(-0.2f, 2.2f), r.gauss() * 1.3f, light);
        }
        int g = r.round(26f * amount * (0.3f + look.matter.grain));
        for (int k = 0; k < g; k++) {
            this.emit.grain(look, tint, pos.getX() + r.range((float) box.minX, (float) box.maxX), pos.getY() + r.range((float) box.minY, (float) box.maxY),
                pos.getZ() + r.range((float) box.minZ, (float) box.maxZ), r.gauss() * 1.6f, r.range(-0.2f, 2.6f), r.gauss() * 1.6f, light);
        }
        int d = r.round(2.4f * look.matter.dust * (0.3f + 0.7f * volume) * UpheavalConfig.client().dustDensity);
        for (int k = 0; k < d; k++) {
            this.emit.dust(look, tint, pos.getX() + r.range(0.25f, 0.75f), pos.getY() + r.range(0.2f, 0.7f), pos.getZ() + r.range(0.25f, 0.75f), r.gauss() * 0.4f, r.next() * 0.5f,
                r.gauss() * 0.4f, 0.22f, 0.55f, 0.38f, r.range(1.2f, 3f), light);
        }
        return true;
    }

    /** One swing of a tool against a block. */
    boolean blockHit(BlockPos pos, BlockState state, Direction side) {
        if (!UpheavalConfig.client().replaceBlockBreakEffects) {
            return false;
        }
        FastRandom r = this.rng;
        BlockLook look = BlockLook.of(state);
        var shape = state.getShape(this.emit.level, pos);
        if (shape.isEmpty()) {
            return false;
        }
        var b = shape.bounds();
        double x = pos.getX() + (side.getStepX() > 0 ? b.maxX + 0.03 : side.getStepX() < 0 ? b.minX - 0.03 : r.range((float) b.minX, (float) b.maxX));
        double y = pos.getY() + (side.getStepY() > 0 ? b.maxY + 0.03 : side.getStepY() < 0 ? b.minY - 0.03 : r.range((float) b.minY, (float) b.maxY));
        double z = pos.getZ() + (side.getStepZ() > 0 ? b.maxZ + 0.03 : side.getStepZ() < 0 ? b.minZ - 0.03 : r.range((float) b.minZ, (float) b.maxZ));
        int light = this.emit.light(x, y, z);
        int tint = this.emit.tint(look, x, y, z);
        int n = 1 + r.nextInt(3);
        for (int k = 0; k < n; k++) {
            this.emit.grain(look, tint, x, y, z, side.getStepX() * r.range(0.5f, 2f) + r.signed() * 0.8f, side.getStepY() * r.range(0.5f, 2f) + r.range(-0.2f, 1.3f),
                side.getStepZ() * r.range(0.5f, 2f) + r.signed() * 0.8f, light);
        }
        if (r.chance(0.16f)) {
            this.emit.fragment(look, tint, x, y, z, r.range(0.025f, 0.05f), side.getStepX() * 1.4f + r.signed() * 0.6f, r.range(0.3f, 1.5f), side.getStepZ() * 1.4f + r.signed() * 0.6f, light);
        }
        return true;
    }

    /** Something heavy hit the ground: a falling block, an anvil, or the player after a long drop. */
    void landing(double x, double y, double z, BlockState falling, float speed, float width) {
        FastRandom r = this.rng;
        if (this.distance(x, y, z) > 64f) {
            return;
        }
        BlockLook ground = this.emit.lookAt((int) Math.floor(x), (int) Math.floor(y - 0.3), (int) Math.floor(z));
        BlockLook own = falling == null ? ground : BlockLook.of(falling);
        if (ground == null && own == null) {
            return;
        }
        ground = ground == null ? own : ground;
        int light = this.emit.light(x, y + 0.5, z);
        float force = Math.min(speed / 12f, 1.5f);
        int puffs = r.round(7f * force * UpheavalConfig.client().dustDensity);
        for (int k = 0; k < puffs; k++) {
            BlockLook look = r.chance(0.5f) ? ground : own;
            if (!r.chance(0.1f + look.matter.dust)) {
                continue;
            }
            float a = r.next() * TAU;
            float v = r.range(0.8f, 2.2f) * (0.5f + force);
            this.emit.dust(look, this.emit.tint(look, x, y, z), x + Math.cos(a) * width, y + 0.1, z + Math.sin(a) * width, (float) Math.cos(a) * v, r.range(0.1f, 0.6f),
                (float) Math.sin(a) * v, 0.18f, 0.55f, 0.4f, r.range(1.2f, 2.8f), light);
        }
        int chips = r.round(12f * force * UpheavalConfig.client().debrisDensity * this.governor.quality());
        for (int k = 0; k < chips; k++) {
            float a = r.next() * TAU;
            float v = r.range(0.5f, 2.4f);
            int tint = this.emit.tint(ground, x, y, z);
            this.emit.grain(ground, tint, x + Math.cos(a) * width, y + 0.05, z + Math.sin(a) * width, (float) Math.cos(a) * v, r.range(0.8f, 2.6f), (float) Math.sin(a) * v, light);
        }
        if (own != null) {
            this.audio.chunkImpact(x, y, z, own.matter, falling == null ? 0.12f : own.matter.density / 1000f, speed * 0.55f);
        }
    }
}
