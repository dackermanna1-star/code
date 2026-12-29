package dev.criticality.client.config;

import dev.criticality.config.JsonConfig;

/** Everything a player can tune about looks, sound and cost. Stored in {@code config/criticality-client.json}. */
public final class ClientConfig implements JsonConfig.Options {
	private static final String FILE = "criticality-client.json";
	private static ClientConfig instance;

	// --- Quality ---
	public QualityPreset.Level quality = QualityPreset.Level.MEDIUM;
	/** Lowers the cost of the volumetrics while a detonation keeps the frame rate below {@link #targetFps}. */
	public boolean adaptiveQuality = true;
	public int targetFps = 50;
	/** Multiplies the volume resolution of the preset. */
	public float resolutionScale = 1.0F;
	/** Blocks beyond which a detonation is no longer drawn. */
	public int renderDistance = 5000;

	// --- Clouds ---
	/** Turning this off keeps flash, fireball, shock front and dust, but no mushroom cloud forms. */
	public boolean mushroomClouds = true;
	/** 0 soft, 1 normal, 2 heavily textured. */
	public float cloudDetail = 1.0F;
	public float smokeDensity = 1.0F;

	// --- Particles ---
	public float particleDensity = 1.0F;
	public boolean debris = true;
	public boolean fallingAsh = true;
	public boolean fireSmoke = true;

	// --- Light and screen effects ---
	public float flashIntensity = 1.0F;
	/** Photosensitivity: turns the flash into a slow, dim swell and removes its double pulse. */
	public boolean reducedFlashing = false;
	public float terrainLight = 1.0F;
	public float bloom = 1.0F;
	public float distortion = 1.0F;
	public float cameraShake = 1.0F;

	// --- Sound ---
	public float volumeBlast = 1.0F;
	public float volumeShock = 1.0F;
	public float volumeRumble = 1.0F;
	public float volumeDebris = 1.0F;
	public float volumeAmbience = 1.0F;
	/** Ringing ears after a close detonation. */
	public boolean tinnitus = true;

	public static ClientConfig get() {
		if (instance == null) {
			instance = JsonConfig.load(FILE, ClientConfig.class, ClientConfig::new);
		}
		return instance;
	}

	public void save() {
		sanitize();
		JsonConfig.save(FILE, this);
	}

	/** Replaces all options with their defaults. */
	public static ClientConfig reset() {
		instance = new ClientConfig();
		instance.save();
		return instance;
	}

	@Override
	public void sanitize() {
		quality = quality == null ? QualityPreset.Level.MEDIUM : quality;
		targetFps = Math.clamp(targetFps, 20, 240);
		resolutionScale = clamp(resolutionScale, 0.5F, 2.0F);
		renderDistance = Math.clamp(renderDistance, 256, 12_000);
		cloudDetail = clamp(cloudDetail, 0.0F, 2.0F);
		smokeDensity = clamp(smokeDensity, 0.25F, 2.0F);
		particleDensity = clamp(particleDensity, 0.0F, 2.0F);
		flashIntensity = clamp(flashIntensity, 0.0F, 1.5F);
		terrainLight = clamp(terrainLight, 0.0F, 2.0F);
		bloom = clamp(bloom, 0.0F, 2.0F);
		distortion = clamp(distortion, 0.0F, 2.0F);
		cameraShake = clamp(cameraShake, 0.0F, 2.0F);
		volumeBlast = clamp(volumeBlast, 0.0F, 1.0F);
		volumeShock = clamp(volumeShock, 0.0F, 1.0F);
		volumeRumble = clamp(volumeRumble, 0.0F, 1.0F);
		volumeDebris = clamp(volumeDebris, 0.0F, 1.0F);
		volumeAmbience = clamp(volumeAmbience, 0.0F, 1.0F);
	}

	private static float clamp(float value, float min, float max) {
		return Float.isFinite(value) ? Math.clamp(value, min, max) : min;
	}
}
