package dev.umbralight.client.config;

import net.minecraft.util.Mth;

import dev.umbralight.config.ConfigFile;

/** Client settings, stored in {@code config/umbralight-client.json}. Every field can also be changed in the settings screen. */
public final class UmbraConfig {
	private static final ConfigFile<UmbraConfig> FILE = new ConfigFile<>("umbralight-client.json", UmbraConfig.class, UmbraConfig::new);
	private static UmbraConfig instance = new UmbraConfig();

	/** Turns the lighting engine off without removing the mod. Flashlights still work as items but give no light. */
	public boolean enabled = true;

	// Performance
	public Quality quality = Quality.BALANCED;
	/** Lowers ray and sample counts while the frame rate stays below the target. */
	public boolean adaptiveQuality = true;
	public int targetFps = 60;
	/** Shadows of the sun and moon that follow the shape of blocks. */
	public boolean skyShadows = true;
	/** Light from held, dropped and burning things. */
	public boolean dynamicLights = true;

	// Look
	/** Brightness of moonlight, starlight and the night sky. 0 gives moonless nights. */
	public float moonlight = 1.0F;
	/** Light that remains in completely dark places. 0 is pitch-black. */
	public float minimumLight = 1.0F;
	/** Strength of torches, lava and other blocks. */
	public float blockLight = 1.0F;
	/** How much flames flicker. */
	public float flicker = 1.0F;
	public float exposure = 1.0F;
	/** Slowly brightens the picture in the dark, as eyes do. */
	public boolean eyeAdaptation = true;
	/** Loss of colour in very dim light. */
	public float nightColorLoss = 0.75F;
	/** Visibility of the flashlight beam in the air. */
	public float beamHaze = 1.0F;
	/** Degrees by which the path of sun and moon leans south, so that noon shadows are not straight down. */
	public float sunPathTilt = 25.0F;

	/** Charge indicator next to the hotbar while holding a flashlight. */
	public boolean flashlightHud = true;

	public static UmbraConfig get() {
		return instance;
	}

	public static void load() {
		instance = FILE.load();
		instance.validate();
	}

	public void save() {
		FILE.save(this);
	}

	/** Hand-edited files may contain anything. */
	private void validate() {
		if (this.quality == null) {
			this.quality = Quality.BALANCED;
		}
		this.targetFps = Mth.clamp(this.targetFps, 20, 240);
		this.moonlight = clamp(this.moonlight, 0.0F, 4.0F);
		this.minimumLight = clamp(this.minimumLight, 0.0F, 20.0F);
		this.blockLight = clamp(this.blockLight, 0.25F, 3.0F);
		this.flicker = clamp(this.flicker, 0.0F, 2.0F);
		this.exposure = clamp(this.exposure, 0.5F, 2.0F);
		this.nightColorLoss = clamp(this.nightColorLoss, 0.0F, 1.0F);
		this.beamHaze = clamp(this.beamHaze, 0.0F, 3.0F);
		this.sunPathTilt = clamp(this.sunPathTilt, 0.0F, 45.0F);
	}

	private static float clamp(float value, float min, float max) {
		return Float.isFinite(value) ? Mth.clamp(value, min, max) : 1.0F;
	}
}
