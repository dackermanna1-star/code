package dev.terraphonic.config;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonParseException;
import dev.terraphonic.Terraphonic;
import net.fabricmc.loader.api.FabricLoader;

import java.io.IOException;
import java.io.Reader;
import java.io.Writer;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;

/** All user settings, stored as {@code config/terraphonic.json}. Volumes are 0..1.5, 1 being the intended mix. */
public final class TerraphonicConfig {
	public enum Detail {
		LOW(4, 12, 40, 14, 3, 0.5f),
		MEDIUM(6, 16, 72, 22, 5, 0.8f),
		HIGH(8, 20, 112, 32, 8, 1),
		ULTRA(12, 24, 176, 44, 11, 1.25f);

		/** Non-empty chunk sections snapshotted per tick. */
		public final int sectionsPerTick;
		public final int fieldRadius;
		public final int probeRays;
		/** Upper limit for looping ambience voices. */
		public final int loops;
		/** Upper limit for individually simulated animals. */
		public final int callers;
		public final float density;

		Detail(int sectionsPerTick, int fieldRadius, int probeRays, int loops, int callers, float density) {
			this.sectionsPerTick = sectionsPerTick;
			this.fieldRadius = fieldRadius;
			this.probeRays = probeRays;
			this.loops = loops;
			this.callers = callers;
			this.density = density;
		}
	}

	public enum Occlusion {
		OFF(0), FAST(1), FULL(5);

		public final int rays;

		Occlusion(int rays) {
			this.rays = rays;
		}
	}

	public enum Reverb {
		OFF(0), LOW(1), MEDIUM(2), HIGH(3);

		public final int buses;

		Reverb(int buses) {
			this.buses = buses;
		}
	}

	private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();

	public boolean enabled = true;

	// Acoustics
	public Occlusion occlusionQuality = Occlusion.FULL;
	public boolean propagation = true;
	public Reverb reverbQuality = Reverb.HIGH;
	public float reverbStrength = 0.8f;

	// Amount and detail
	public Detail environmentalDetail = Detail.HIGH;
	/** How often things happen: wildlife, drips, creaks. */
	public float soundDensity = 1;

	// Category volumes
	public float windVolume = 1;
	public float rainVolume = 1;
	public float thunderVolume = 1;
	public float waterVolume = 1;
	public float fireVolume = 1;
	public float wildlifeVolume = 1;
	public float insectVolume = 1;
	public float caveVolume = 1;
	public float structureVolume = 1;
	public float footstepVolume = 1;
	public float blockVolume = 1;
	public float gearVolume = 1;

	// Behaviour
	/** 1 is the true speed of sound; higher values stretch the delay to suit Minecraft's short distances. */
	public float soundDelay = 2.5f;
	public boolean wildlifeReacts = true;
	public boolean blastDeafening = true;
	/** Vanilla's occasional eerie cave stings. */
	public boolean vanillaCaveSounds = true;
	public boolean debugOverlay = false;

	private transient boolean physicsBlocked;

	/** Another mod already does occlusion and reverb; running both would fight over the same filters. */
	public void blockPhysics() {
		physicsBlocked = true;
	}

	public boolean physicsActive() {
		return enabled && !physicsBlocked;
	}

	public static TerraphonicConfig load() {
		Path path = path();
		if (Files.exists(path)) {
			try (Reader reader = Files.newBufferedReader(path)) {
				TerraphonicConfig config = GSON.fromJson(reader, TerraphonicConfig.class);
				if (config != null) {
					config.sanitise();
					return config;
				}
			} catch (IOException | JsonParseException e) {
				Terraphonic.LOGGER.warn("Could not read {}, using defaults", path, e);
			}
		}
		TerraphonicConfig config = new TerraphonicConfig();
		config.save();
		return config;
	}

	public void save() {
		sanitise();
		Path path = path();
		try {
			Files.createDirectories(path.getParent());
			Path temp = path.resolveSibling(path.getFileName() + ".tmp");
			try (Writer writer = Files.newBufferedWriter(temp)) {
				GSON.toJson(this, writer);
			}
			Files.move(temp, path, StandardCopyOption.REPLACE_EXISTING);
		} catch (IOException e) {
			Terraphonic.LOGGER.warn("Could not save {}", path, e);
		}
	}

	/** Hand-edited files may contain anything. */
	private void sanitise() {
		occlusionQuality = occlusionQuality == null ? Occlusion.FULL : occlusionQuality;
		reverbQuality = reverbQuality == null ? Reverb.HIGH : reverbQuality;
		environmentalDetail = environmentalDetail == null ? Detail.HIGH : environmentalDetail;
		reverbStrength = clamp(reverbStrength, 0, 1.5f);
		soundDensity = clamp(soundDensity, 0, 2);
		soundDelay = clamp(soundDelay, 0, 6);
		windVolume = clamp(windVolume, 0, 1.5f);
		rainVolume = clamp(rainVolume, 0, 1.5f);
		thunderVolume = clamp(thunderVolume, 0, 1.5f);
		waterVolume = clamp(waterVolume, 0, 1.5f);
		fireVolume = clamp(fireVolume, 0, 1.5f);
		wildlifeVolume = clamp(wildlifeVolume, 0, 1.5f);
		insectVolume = clamp(insectVolume, 0, 1.5f);
		caveVolume = clamp(caveVolume, 0, 1.5f);
		structureVolume = clamp(structureVolume, 0, 1.5f);
		footstepVolume = clamp(footstepVolume, 0, 1.5f);
		blockVolume = clamp(blockVolume, 0, 1.5f);
		gearVolume = clamp(gearVolume, 0, 1.5f);
	}

	private static float clamp(float v, float lo, float hi) {
		return Float.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 1;
	}

	private static Path path() {
		return FabricLoader.getInstance().getConfigDir().resolve("terraphonic.json");
	}
}
