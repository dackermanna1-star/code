package dev.upheaval.client.audio;

import dev.upheaval.client.mixin.ChannelAccessor;
import dev.upheaval.client.mixin.SoundEngineAccessor;
import dev.upheaval.client.mixin.SoundManagerAccessor;
import dev.upheaval.config.UpheavalConfig;
import dev.upheaval.core.FastRandom;
import dev.upheaval.core.Matter;
import dev.upheaval.registry.UpheavalSounds;
import dev.upheaval.world.LevelVoxelField;
import java.util.ArrayList;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import net.minecraft.client.Minecraft;
import net.minecraft.client.resources.sounds.AbstractSoundInstance;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.client.sounds.ChannelAccess;
import net.minecraft.client.sounds.SoundManager;
import net.minecraft.client.sounds.WeighedSoundEvents;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.RandomSource;
import net.minecraft.world.phys.Vec3;

/**
 * Decides which of the many things happening at once are worth hearing. Requests are delayed by distance, merged when
 * several of the same kind land together, ranked by loudness at the listener, and only the best get one of the limited
 * voices. Each voice is then muffled by distance and walls and sent through a reverb that matches the surroundings.
 */
public final class DestructionAudio {
    private static final float BLOCKS_PER_TICK = 343f / 20f;
    private static final int NEW_PER_TICK = 9;
    private static final int MAX_WAITING = 256;

    private static final class Request {
        SoundEvent event;
        double x;
        double y;
        double z;
        float volume;
        float pitch;
        float range;
        int due;
        /** Volume at the listener, used for ranking. */
        float heard;
    }

    private static final class Voice extends AbstractSoundInstance {
        Voice(Request r, float volume, RandomSource random) {
            super(r.event, SoundSource.BLOCKS, random);
            this.x = r.x;
            this.y = r.y;
            this.z = r.z;
            this.volume = volume;
            this.pitch = r.pitch;
        }
    }

    private final LevelVoxelField world;
    private final FastRandom rng;
    private final RandomSource random = RandomSource.create();
    private final AcousticProbe probe = new AcousticProbe();
    private static final ReverbBus BUS = new ReverbBus();
    private final List<Request> waiting = new ArrayList<>();
    private final List<Request> due = new ArrayList<>();
    private final List<SoundInstance> voices = new ArrayList<>();
    private final Map<SoundEvent, Float> ranges = new IdentityHashMap<>();
    private Vec3 ear = Vec3.ZERO;
    private int ticks;
    private int fragmentSounds;

    public DestructionAudio(LevelVoxelField world, FastRandom rng) {
        this.world = world;
        this.rng = rng;
    }

    public int activeVoices() {
        return this.voices.size();
    }

    // ---- What happened ---------------------------------------------------------------------------------------------

    public void explosion(double x, double y, double z, float power, Matter ground) {
        float size = Math.min(power / 4f, 2.5f);
        float d = this.distance(x, y, z);
        // Bigger charges sound deeper; this is most of what tells them apart.
        float pitch = 1.12f / (float) Math.pow(size, 0.22);
        // Up close the crack dominates, further out only the low roll is left.
        float crack = Math.max(1f - d / 90f, 0f);
        this.request(UpheavalSounds.EXPLOSION_NEAR, x, y, z, Math.min(0.75f + 0.25f * size, 1f) * crack, pitch, 0);
        this.request(UpheavalSounds.EXPLOSION_SUB, x, y, z, Math.min(0.55f + 0.35f * size, 1f), pitch * 0.95f, 0);
        this.request(UpheavalSounds.EXPLOSION_FAR, x, y, z, Math.min(0.35f + d / 90f, 1f) * Math.min(0.5f + 0.4f * size, 1f), pitch * 0.92f, 1);
        // Loose material keeps coming down around the crater long after the bang.
        SoundEvent rain = switch (this.group(ground)) {
            case WOOD -> UpheavalSounds.RAIN_WOOD;
            case SOIL -> UpheavalSounds.RAIN_DIRT;
            default -> UpheavalSounds.RAIN_STONE;
        };
        for (int k = 0; k < 3; k++) {
            float a = this.rng.next() * 6.2832f;
            float r = power * this.rng.range(0.6f, 1.7f);
            this.request(rain, x + Math.cos(a) * r, y, z + Math.sin(a) * r, (0.75f - 0.18f * k) * Math.min(size, 1.2f), this.rng.range(0.88f, 1.12f),
                12 + k * 11 + this.rng.nextInt(9));
        }
        this.request(this.settle(ground), x, y, z, 0.6f, 1f, 52 + this.rng.nextInt(25));
        this.request(UpheavalSounds.DUST, x, y, z, 0.5f, 0.9f, 6);
    }

    public void splash(double x, double y, double z, float strength) {
        this.request(UpheavalSounds.SPLASH, x, y, z, Math.min(strength, 1f), 1.15f - 0.3f * Math.min(strength, 1f), 2);
    }

    /** Something is about to give way. */
    public void stress(double x, double y, double z, Matter m, int blocks) {
        float size = Math.min(blocks / 40f, 1f);
        SoundEvent e = switch (this.group(m)) {
            case WOOD -> UpheavalSounds.STRESS_WOOD;
            case METAL -> UpheavalSounds.STRESS_METAL;
            case SOIL -> UpheavalSounds.SETTLE_DIRT;
            default -> UpheavalSounds.STRESS_STONE;
        };
        this.request(e, x, y, z, 0.55f + 0.45f * size, 1.15f - 0.3f * size, 0);
    }

    public void crumble(double x, double y, double z, Matter m, int blocks) {
        float size = Math.min(blocks / 50f, 1f);
        Group g = this.group(m);
        if (g == Group.WOOD) {
            this.request(UpheavalSounds.CRACK_WOOD, x, y, z, 0.6f + 0.4f * size, 1.1f - 0.3f * size, 0);
        } else if (g == Group.STONE) {
            this.request(UpheavalSounds.CRACK_STONE, x, y, z, 0.6f + 0.4f * size, 1.1f - 0.3f * size, 0);
        } else {
            this.request(this.impact(m, 0.2f + 0.8f * size), x, y, z, 0.6f + 0.4f * size, 1f, 0);
        }
        if (blocks >= 14) {
            this.request(UpheavalSounds.COLLAPSE, x, y, z, 0.45f + 0.55f * size, 1.15f - 0.35f * size, 2);
            this.request(this.settle(m), x, y, z, 0.7f, 1f, 60 + this.rng.nextInt(40));
        }
    }

    public void shatter(double x, double y, double z, Matter m, int blocks, float speed) {
        float size = Math.min(0.3f + blocks / 25f, 1f);
        this.request(this.impact(m, size), x, y, z, Math.min(0.5f + speed * 0.04f, 1f), 1.1f - 0.25f * size, 0);
        if (this.group(m) == Group.STONE && speed > 5f) {
            this.request(UpheavalSounds.CRACK_STONE, x, y, z, Math.min(0.35f + speed * 0.03f, 0.9f), 1.05f - 0.2f * size, 0);
        }
        if (blocks >= 3) {
            this.request(this.settle(m), x, y, z, 0.55f, 1f, 9 + this.rng.nextInt(10));
        }
    }

    public void chunkImpact(double x, double y, double z, Matter m, float tonnes, float speed) {
        // Loudness follows the logarithm of the impact energy, which is close to how hearing works.
        float energy = tonnes * speed * speed;
        float loud = (float) Math.log1p(energy * 0.35f) / 6f;
        if (loud < 0.06f) {
            return;
        }
        float size = Math.min(tonnes / 14f + 0.25f + speed * 0.012f, 1f);
        this.request(this.impact(m, size), x, y, z, Math.min(0.2f + loud, 1f), this.rng.range(0.9f, 1.1f) * (1.18f - 0.36f * Math.min(tonnes / 20f, 1f)), 0);
        if (energy > 260f) {
            this.request(UpheavalSounds.EXPLOSION_SUB, x, y, z, Math.min(loud * 0.45f, 0.6f), 1.3f, 0);
        }
        if (energy > 120f && m.dust > 0.3f) {
            this.request(UpheavalSounds.DUST, x, y, z, Math.min(loud * 0.6f, 0.7f), this.rng.range(0.85f, 1.1f), 2);
        }
    }

    public void fragmentImpact(double x, double y, double z, Matter m, float size, float speed) {
        float loud = size * speed * 0.55f;
        // Chips are far too many to hear one by one; most are left to the rain and settling layers.
        if (this.fragmentSounds <= 0 || loud < 0.10f || !this.rng.chance(Math.min(loud * 1.6f, 1f))) {
            return;
        }
        this.fragmentSounds--;
        this.request(this.impact(m, size * 0.9f), x, y, z, Math.min(loud, 0.8f), this.rng.range(0.88f, 1.15f) * (1.32f - Math.min(size, 0.4f)), 0);
    }

    public void roll(double x, double y, double z, Matter m, float tonnes, float speed) {
        Group g = this.group(m);
        float loud = Math.min(0.2f + speed * 0.09f, 1f) * Math.min(0.45f + tonnes * 0.09f, 1f);
        float pitch = (1.2f - 0.4f * Math.min(tonnes / 18f, 1f)) * this.rng.range(0.9f, 1.1f);
        this.request(g == Group.STONE || g == Group.METAL ? UpheavalSounds.ROLL : this.impact(m, 0.3f), x, y, z, loud, pitch, 0);
    }

    public void slide(double x, double y, double z, Matter m, float tonnes, float speed) {
        this.request(UpheavalSounds.SLIDE, x, y, z, Math.min(0.15f + speed * 0.08f, 1f) * Math.min(0.4f + tonnes * 0.08f, 1f), (m.isEarth() ? 0.85f : 1.05f) * this.rng.range(0.9f, 1.1f), 0);
    }

    // ---- Material mapping ------------------------------------------------------------------------------------------

    private enum Group { STONE, SOIL, SAND, GRAVEL, WOOD, METAL, GLASS, FOLIAGE }

    private Group group(Matter m) {
        return switch (m) {
            case ROCK, MASONRY -> Group.STONE;
            case SOIL, TURF, CLAY -> Group.SOIL;
            case SAND, SNOW -> Group.SAND;
            case GRAVEL -> Group.GRAVEL;
            case WOOD -> Group.WOOD;
            case METAL -> Group.METAL;
            case GLASS, ICE -> Group.GLASS;
            case FOLIAGE, PLANT, FABRIC -> Group.FOLIAGE;
        };
    }

    /** @param size 0 for a chip, 1 for a boulder */
    private SoundEvent impact(Matter m, float size) {
        boolean large = size > 0.45f;
        return switch (this.group(m)) {
            case STONE -> size > 0.6f ? UpheavalSounds.STONE_LARGE : size > 0.22f ? UpheavalSounds.STONE_MEDIUM : UpheavalSounds.STONE_SMALL;
            case WOOD -> size > 0.6f ? UpheavalSounds.WOOD_LARGE : size > 0.22f ? UpheavalSounds.WOOD_MEDIUM : UpheavalSounds.WOOD_SMALL;
            case SOIL -> large ? UpheavalSounds.DIRT_LARGE : UpheavalSounds.DIRT_SMALL;
            case SAND -> large ? UpheavalSounds.SAND_LARGE : UpheavalSounds.SAND_SMALL;
            case GRAVEL -> large ? UpheavalSounds.GRAVEL_LARGE : UpheavalSounds.GRAVEL_SMALL;
            case METAL -> large ? UpheavalSounds.METAL_LARGE : UpheavalSounds.METAL_SMALL;
            case GLASS -> large ? UpheavalSounds.GLASS_LARGE : UpheavalSounds.GLASS_SMALL;
            case FOLIAGE -> large ? UpheavalSounds.FOLIAGE_LARGE : UpheavalSounds.FOLIAGE_SMALL;
        };
    }

    private SoundEvent settle(Matter m) {
        return switch (this.group(m)) {
            case WOOD -> UpheavalSounds.SETTLE_WOOD;
            case SOIL, SAND, FOLIAGE -> UpheavalSounds.SETTLE_DIRT;
            default -> UpheavalSounds.SETTLE_STONE;
        };
    }

    // ---- Voices ----------------------------------------------------------------------------------------------------

    private float distance(double x, double y, double z) {
        return (float) Math.sqrt(this.ear.distanceToSqr(x, y, z));
    }

    private void request(SoundEvent event, double x, double y, double z, float volume, float pitch, int delay) {
        UpheavalConfig.Client cfg = UpheavalConfig.client();
        volume *= cfg.audioVolume;
        if (!cfg.audioEnabled || volume < 0.02f || this.waiting.size() >= MAX_WAITING) {
            return;
        }
        float range = this.range(event);
        float d = this.distance(x, y, z);
        if (d >= range) {
            return;
        }
        Request r = new Request();
        r.event = event;
        r.x = x;
        r.y = y;
        r.z = z;
        r.volume = Math.min(volume * this.rng.range(0.88f, 1.08f), 1f);
        r.pitch = pitch * this.rng.range(0.95f, 1.05f);
        r.range = range;
        r.due = this.ticks + delay + (cfg.speedOfSound ? (int) (d / BLOCKS_PER_TICK) : 0);
        this.waiting.add(r);
    }

    private float range(SoundEvent event) {
        Float cached = this.ranges.get(event);
        if (cached == null) {
            WeighedSoundEvents e = Minecraft.getInstance().getSoundManager().getSoundEvent(event.location());
            cached = e == null ? 0f : (float) e.getSound(this.random).getAttenuationDistance();
            this.ranges.put(event, cached);
        }
        return cached;
    }

    public void tick(Vec3 ear) {
        this.ticks++;
        this.ear = ear;
        this.fragmentSounds = 10;
        SoundManager manager = Minecraft.getInstance().getSoundManager();
        this.voices.removeIf(v -> !manager.isActive(v));
        if (UpheavalConfig.client().reverb) {
            this.probe.tick(this.world, ear);
        }
        this.due.clear();
        for (int i = this.waiting.size() - 1; i >= 0; i--) {
            Request r = this.waiting.get(i);
            if (r.due <= this.ticks) {
                this.waiting.set(i, this.waiting.get(this.waiting.size() - 1));
                this.waiting.remove(this.waiting.size() - 1);
                r.heard = r.volume * (1f - Math.min(this.distance(r.x, r.y, r.z) / r.range, 1f));
                if (r.heard > 0.012f) {
                    this.merge(r);
                }
            }
        }
        this.due.sort((a, b) -> Float.compare(b.heard, a.heard));
        int room = Math.min(UpheavalConfig.client().maxVoices - this.voices.size(), NEW_PER_TICK);
        for (int i = 0; i < Math.min(this.due.size(), room); i++) {
            this.start(this.due.get(i), manager);
        }
    }

    /** Two equal sounds from nearly the same place within one tick are one slightly louder sound. */
    private void merge(Request r) {
        for (Request o : this.due) {
            double dx = o.x - r.x;
            double dy = o.y - r.y;
            double dz = o.z - r.z;
            if (o.event == r.event && dx * dx + dy * dy + dz * dz < 9) {
                float louder = Math.max(o.volume, r.volume);
                o.volume = Math.min(louder + Math.min(o.volume, r.volume) * 0.3f, 1f);
                o.heard = Math.max(o.heard, r.heard);
                return;
            }
        }
        this.due.add(r);
    }

    private void start(Request r, SoundManager manager) {
        UpheavalConfig.Client cfg = UpheavalConfig.client();
        Voice voice = new Voice(r, r.volume, this.random);
        manager.play(voice);
        ChannelAccess.ChannelHandle handle = ((SoundEngineAccessor) ((SoundManagerAccessor) manager).upheaval$getSoundEngine()).upheaval$getChannels().get(voice);
        if (handle == null) {
            return;
        }
        this.voices.add(voice);
        float d = this.distance(r.x, r.y, r.z);
        int walls = cfg.occlusion ? AcousticProbe.wallsBetween(this.world, this.ear, r.x, r.y, r.z, 5) : 0;
        AcousticProbe.Room room = this.probe.room();
        // Air swallows treble with distance, walls swallow nearly all of it.
        float clarity = (float) (Math.exp(-d / 130f) * Math.pow(0.55, walls));
        float direct = (float) Math.pow(0.86, walls);
        float wet = cfg.reverb ? room.gain() : 0f;
        handle.execute(channel -> BUS.route(((ChannelAccessor) channel).upheaval$getSource(), direct, clarity, wet, room));
    }

    public void clear() {
        this.waiting.clear();
        SoundManager manager = Minecraft.getInstance().getSoundManager();
        this.voices.forEach(manager::stop);
        this.voices.clear();
    }
}
