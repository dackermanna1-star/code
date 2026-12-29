package dev.stratus.client.config;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonParseException;
import dev.stratus.Stratus;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.util.Mth;

import java.io.IOException;
import java.io.Reader;
import java.io.Writer;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;

/** User settings, stored as {@code config/stratus.json}. Plain fields so that every subsystem can read them cheaply. */
public final class StratusConfig {
	private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
	private static StratusConfig instance;

	public boolean enabled = true;
	public QualityPreset preset = QualityPreset.BALANCED;

	// Weather simulation
	/** Seconds a front needs to move in completely. Clearing takes a little longer. */
	public int transitionSeconds = 60;
	public float windStrength = 1.0F;
	public boolean localizedWeather = true;

	// Precipitation
	public float precipitationDensity = 1.0F;
	public boolean splashes = true;

	// Atmosphere
	public FogQuality fogQuality = FogQuality.MEDIUM;
	public float fogDensity = 1.0F;
	public boolean lightShafts = true;
	public CloudMode clouds = CloudMode.VOLUMETRIC;

	// Vegetation and water
	public float vegetationMotion = 1.0F;
	public int vegetationDistance = 96;
	public boolean waterMotion = true;

	// Surfaces
	public boolean wetSurfaces = true;
	public float puddleAmount = 1.0F;
	public ReflectionMode reflections = ReflectionMode.SKY;
	public boolean snowDusting = true;
	/** Radius in blocks inside which rain, splashes and per-column wetness are resolved in full detail. */
	public int effectDistance = 96;

	// Micro details
	public float detailDensity = 0.8F;
	public boolean windParticles = true;
	public boolean drips = true;
	public boolean footprints = true;

	// Lightning
	public boolean lightning = true;
	public float lightningFlash = 1.0F;
	public boolean delayedThunder = true;

	// Audio
	public float soundscapeVolume = 1.0F;

	// Performance
	public boolean adaptiveQuality = true;
	public int targetFps = 60;

	public static StratusConfig get() {
		if (instance == null) {
			instance = load();
		}

		return instance;
	}

	public void applyPreset(QualityPreset newPreset) {
		this.preset = newPreset;
		newPreset.applyTo(this);
	}

	public static void reload() {
		instance = load();
	}

	/** Takes effect immediately; the caller decides when to save. */
	public static void resetToDefaults() {
		instance = new StratusConfig();
	}

	private static Path path() {
		return FabricLoader.getInstance().getConfigDir().resolve("stratus.json");
	}

	private static StratusConfig load() {
		Path path = path();
		if (Files.exists(path)) {
			try (Reader reader = Files.newBufferedReader(path)) {
				StratusConfig config = GSON.fromJson(reader, StratusConfig.class);
				if (config != null) {
					config.sanitize();
					return config;
				}
			} catch (IOException | JsonParseException e) {
				// Leave the broken file alone so the user can repair it; saving from the settings screen replaces it.
				Stratus.LOGGER.warn("Could not read {}, using default settings", path, e);
				return new StratusConfig();
			}
		}

		StratusConfig config = new StratusConfig();
		config.save();
		return config;
	}

	public void save() {
		Path path = path();
		Path temp = path.resolveSibling(path.getFileName() + ".tmp");
		try {
			Files.createDirectories(path.getParent());
			try (Writer writer = Files.newBufferedWriter(temp)) {
				GSON.toJson(this, writer);
			}

			Files.move(temp, path, StandardCopyOption.REPLACE_EXISTING);
		} catch (IOException e) {
			Stratus.LOGGER.error("Could not save {}", path, e);
		}
	}

	/** Hand-edited files may contain anything: unknown enum names become null and numbers may be out of range. */
	private void sanitize() {
		if (this.preset == null) this.preset = QualityPreset.CUSTOM;
		if (this.fogQuality == null) this.fogQuality = FogQuality.MEDIUM;
		if (this.clouds == null) this.clouds = CloudMode.VOLUMETRIC;
		if (this.reflections == null) this.reflections = ReflectionMode.SKY;
		this.transitionSeconds = Mth.clamp(this.transitionSeconds, 5, 300);
		this.windStrength = clamp(this.windStrength, 0.0F, 2.0F);
		this.precipitationDensity = clamp(this.precipitationDensity, 0.0F, 2.0F);
		this.fogDensity = clamp(this.fogDensity, 0.0F, 2.0F);
		this.vegetationMotion = clamp(this.vegetationMotion, 0.0F, 2.0F);
		this.vegetationDistance = Mth.clamp(this.vegetationDistance, 16, 256);
		this.puddleAmount = clamp(this.puddleAmount, 0.0F, 1.5F);
		this.effectDistance = Mth.clamp(this.effectDistance, 32, 112);
		this.detailDensity = clamp(this.detailDensity, 0.0F, 2.0F);
		this.lightningFlash = clamp(this.lightningFlash, 0.0F, 1.0F);
		this.soundscapeVolume = clamp(this.soundscapeVolume, 0.0F, 1.0F);
		this.targetFps = Mth.clamp(this.targetFps, 30, 240);
	}

	private static float clamp(float value, float min, float max) {
		return Float.isFinite(value) ? Mth.clamp(value, min, max) : max * 0.5F;
	}

	public enum FogQuality {
		/** No ray-marched fog; vanilla distance fog only. */
		OFF(0, 0, 0),
		LOW(8, 10, 6),
		MEDIUM(12, 18, 4),
		HIGH(20, 28, 3);

		public final int fogSteps;
		public final int cloudSteps;
		/** Each low-resolution pixel covers this many screen pixels per axis. */
		public final int downscale;

		FogQuality(int fogSteps, int cloudSteps, int downscale) {
			this.fogSteps = fogSteps;
			this.cloudSteps = cloudSteps;
			this.downscale = downscale;
		}

		public String translationKey() {
			return "stratus.options.fogQuality." + this.name().toLowerCase(java.util.Locale.ROOT);
		}
	}

	public enum CloudMode {
		VANILLA,
		VOLUMETRIC;

		public String translationKey() {
			return "stratus.options.clouds." + this.name().toLowerCase(java.util.Locale.ROOT);
		}
	}

	public enum ReflectionMode {
		OFF,
		/** Puddles and wet surfaces mirror a model of the sky, including moving clouds. */
		SKY,
		/** Additionally traces the depth buffer so puddles mirror nearby blocks. */
		SCREEN_SPACE;

		public String translationKey() {
			return "stratus.options.reflections." + this.name().toLowerCase(java.util.Locale.ROOT);
		}
	}
}
