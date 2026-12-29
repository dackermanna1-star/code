package dev.upheaval.config;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonParseException;
import dev.upheaval.Upheaval;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.util.Mth;

/**
 * All settings, stored as {@code config/upheaval.json}. {@link World} is read by the server (or the integrated server)
 * and decides what happens to blocks; {@link Client} only affects how it looks, sounds and performs locally.
 */
public final class UpheavalConfig {
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().disableHtmlEscaping().create();
    private static final Path FILE = FabricLoader.getInstance().getConfigDir().resolve("upheaval.json");
    private static UpheavalConfig instance = new UpheavalConfig();

    public World world = new World();
    public Client client = new Client();

    public enum WorldDamage {
        /** Collapses, ejecta and rubble all change the world. */
        FULL,
        /** Collapses change the world but nothing is deposited where debris lands. */
        NO_RUBBLE,
        /** Only what vanilla would destroy is destroyed. Everything else is visual. */
        VISUAL_ONLY
    }

    public enum MiningCollapse {
        NONE,
        /** Cutting a trunk fells the tree; nothing else reacts to mining. */
        TREES,
        /** Any block break can bring down whatever it was holding up. */
        ALL
    }

    public static final class World {
        public boolean enabled = true;
        public WorldDamage worldDamage = WorldDamage.FULL;
        /** Overall violence: ejecta count and speed, crater rim damage, cracked zone around blasts. */
        public float intensity = 1f;
        /** Multiplies vanilla explosion block damage reach. 1 leaves crater sizes untouched. */
        public float craterScale = 1f;
        public boolean structuralCollapse = true;
        public boolean terrainCollapse = true;
        public float structuralStrength = 1f;
        public MiningCollapse miningCollapse = MiningCollapse.TREES;
        public int maxCollapseBlocks = 1500;
        public int maxAnalysisBlocks = 6000;
        /** Falling chunks break fragile blocks they land on. */
        public boolean impactDamage = true;
        public boolean entityDamage = true;
        public float entityDamageScale = 1f;
        /** Share of fallen blocks that survive as blocks rather than crumbling, 0..1. */
        public float blockRetention = 0.55f;
        public boolean rubblePiles = true;

        /** Chests, furnaces and the like stay where they are, even in mid-air. When off they break and drop their contents. */
        public boolean keepContainersInPlace = false;
        public int protectSpawnRadius = 0;
        public List<String> protectedDimensions = new ArrayList<>();
        /** Block ids that are never moved or broken by this mod. The tag #upheaval:protected does the same. */
        public List<String> protectedBlocks = new ArrayList<>();
        /** Optional overrides, block id to material name, e.g. "somemod:slate_wall": "MASONRY". */
        public Map<String, String> materialOverrides = new TreeMap<>();

        public float gravity = 13f;
        public int maxHeavyBodies = 96;
        public int blockChangesPerTick = 96;
        /** Milliseconds per tick the analysis may use; collapses take a little longer instead of lagging the server. */
        public float analysisBudgetMs = 3f;

        void sanitise() {
            this.worldDamage = this.worldDamage == null ? WorldDamage.FULL : this.worldDamage;
            this.miningCollapse = this.miningCollapse == null ? MiningCollapse.TREES : this.miningCollapse;
            this.intensity = clamp(this.intensity, 0.1f, 3f, 1f);
            this.craterScale = clamp(this.craterScale, 0.25f, 3f, 1f);
            this.structuralStrength = clamp(this.structuralStrength, 0.2f, 10f, 1f);
            this.maxCollapseBlocks = Mth.clamp(this.maxCollapseBlocks, 0, 20000);
            this.maxAnalysisBlocks = Mth.clamp(this.maxAnalysisBlocks, 200, 60000);
            this.entityDamageScale = clamp(this.entityDamageScale, 0f, 10f, 1f);
            this.blockRetention = clamp(this.blockRetention, 0f, 1f, 0.55f);
            this.protectSpawnRadius = Mth.clamp(this.protectSpawnRadius, 0, 10000);
            this.gravity = clamp(this.gravity, 2f, 40f, 13f);
            this.maxHeavyBodies = Mth.clamp(this.maxHeavyBodies, 0, 512);
            this.blockChangesPerTick = Mth.clamp(this.blockChangesPerTick, 8, 2000);
            this.analysisBudgetMs = clamp(this.analysisBudgetMs, 0.25f, 25f, 3f);
            this.protectedDimensions = this.protectedDimensions == null ? new ArrayList<>() : this.protectedDimensions;
            this.protectedBlocks = this.protectedBlocks == null ? new ArrayList<>() : this.protectedBlocks;
            this.materialOverrides = this.materialOverrides == null ? new TreeMap<>() : this.materialOverrides;
        }
    }

    public enum Preset {
        LOW(350, 900, 260, 0.45f, 56, 20f, false, 1),
        /** Tuned for a fanless Apple M1 laptop at native resolution. */
        BALANCED(900, 2600, 620, 1f, 96, 45f, true, 2),
        HIGH(1800, 5000, 1100, 1.5f, 144, 90f, true, 2),
        CINEMATIC(4000, 12000, 2200, 2.4f, 224, 240f, true, 2);

        final int fragments;
        final int grains;
        final int dust;
        final float density;
        final int range;
        final float lifetime;
        final boolean soft;
        final int collision;

        Preset(int fragments, int grains, int dust, float density, int range, float lifetime, boolean soft, int collision) {
            this.fragments = fragments;
            this.grains = grains;
            this.dust = dust;
            this.density = density;
            this.range = range;
            this.lifetime = lifetime;
            this.soft = soft;
            this.collision = collision;
        }
    }

    public enum Compatibility {
        /** Use the custom dust shader unless a shader pack is active. */
        AUTO,
        CUSTOM_SHADER,
        VANILLA_SHADER
    }

    public static final class Client {
        public Preset preset = Preset.BALANCED;
        /** Hard caps on simultaneously live objects. */
        public int maxFragments = 900;
        public int maxGrains = 2600;
        public int maxDust = 620;
        /** Multiplier on how much each event spawns, within the caps. */
        public float debrisDensity = 1f;
        public float dustDensity = 1f;
        /** Blocks from the camera beyond which no debris is simulated. Dust reaches further. */
        public int simulationRange = 96;
        /** Seconds that settled fragments stay on the ground. */
        public float debrisLifetime = 45f;
        public float dustLifetime = 1f;
        /** 0 = everything collides as a point, 1 = full hulls near the camera only, 2 = full hulls. */
        public int collisionQuality = 2;
        public boolean debrisCollisions = true;

        public boolean softParticles = true;
        public boolean dustShading = true;
        public boolean contactShadows = true;
        public boolean visibilityFog = true;
        public float cameraShake = 0.6f;
        public Compatibility dustRenderer = Compatibility.AUTO;

        public boolean replaceExplosionEffects = true;
        public boolean replaceBlockBreakEffects = true;
        public boolean landingEffects = true;

        /** Lowers spawn counts and detail when frames or physics run long. */
        public boolean adaptiveQuality = true;
        public int targetFps = 60;
        public float physicsBudgetMs = 3f;

        public boolean audioEnabled = true;
        public float audioVolume = 1f;
        public int maxVoices = 40;
        public boolean reverb = true;
        public boolean occlusion = true;
        public boolean speedOfSound = true;

        void sanitise() {
            this.preset = this.preset == null ? Preset.BALANCED : this.preset;
            this.dustRenderer = this.dustRenderer == null ? Compatibility.AUTO : this.dustRenderer;
            this.maxFragments = Mth.clamp(this.maxFragments, 0, 8000);
            this.maxGrains = Mth.clamp(this.maxGrains, 0, 20000);
            this.maxDust = Mth.clamp(this.maxDust, 0, 6000);
            this.debrisDensity = clamp(this.debrisDensity, 0f, 4f, 1f);
            this.dustDensity = clamp(this.dustDensity, 0f, 4f, 1f);
            this.simulationRange = Mth.clamp(this.simulationRange, 16, 320);
            this.debrisLifetime = clamp(this.debrisLifetime, 1f, 1200f, 45f);
            this.dustLifetime = clamp(this.dustLifetime, 0.2f, 5f, 1f);
            this.collisionQuality = Mth.clamp(this.collisionQuality, 0, 2);
            this.cameraShake = clamp(this.cameraShake, 0f, 2f, 0.6f);
            this.targetFps = Mth.clamp(this.targetFps, 20, 240);
            this.physicsBudgetMs = clamp(this.physicsBudgetMs, 0.5f, 25f, 3f);
            this.audioVolume = clamp(this.audioVolume, 0f, 2f, 1f);
            this.maxVoices = Mth.clamp(this.maxVoices, 4, 160);
        }

        public void apply(Preset p) {
            this.preset = p;
            this.maxFragments = p.fragments;
            this.maxGrains = p.grains;
            this.maxDust = p.dust;
            this.debrisDensity = p.density;
            this.dustDensity = Math.min(p.density, 1.5f);
            this.simulationRange = p.range;
            this.debrisLifetime = p.lifetime;
            this.softParticles = p.soft;
            this.dustShading = p.soft;
            this.contactShadows = p.soft;
            this.collisionQuality = p.collision;
            this.debrisCollisions = p.collision > 1;
        }
    }

    public static UpheavalConfig get() {
        return instance;
    }

    public static World world() {
        return instance.world;
    }

    public static Client client() {
        return instance.client;
    }

    public static void load() {
        if (Files.exists(FILE)) {
            try {
                UpheavalConfig read = GSON.fromJson(Files.readString(FILE), UpheavalConfig.class);
                if (read != null) {
                    instance = read;
                }
            } catch (IOException | JsonParseException e) {
                // Keep the broken file so a typo does not wipe someone's settings.
                Upheaval.LOGGER.error("Could not read {}, using defaults. The file was left untouched.", FILE, e);
                instance = new UpheavalConfig();
                instance.sanitise();
                return;
            }
        }
        instance.sanitise();
        save();
    }

    public static void save() {
        instance.sanitise();
        try {
            Files.createDirectories(FILE.getParent());
            Path tmp = FILE.resolveSibling("upheaval.json.tmp");
            Files.writeString(tmp, GSON.toJson(instance));
            Files.move(tmp, FILE, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            Upheaval.LOGGER.error("Could not write {}", FILE, e);
        }
    }

    private void sanitise() {
        this.world = this.world == null ? new World() : this.world;
        this.client = this.client == null ? new Client() : this.client;
        this.world.sanitise();
        this.client.sanitise();
    }

    private static float clamp(float v, float min, float max, float fallback) {
        return Float.isFinite(v) ? Mth.clamp(v, min, max) : fallback;
    }
}
