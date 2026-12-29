package dev.stratus.client.config;

/** Bundles of performance-related settings. Purely artistic settings are never touched by a preset. */
public enum QualityPreset {
	BATTERY_SAVER("battery") {
		@Override
		void applyTo(StratusConfig c) {
			c.precipitationDensity = 0.5F;
			c.fogQuality = StratusConfig.FogQuality.LOW;
			c.clouds = StratusConfig.CloudMode.VANILLA;
			c.lightShafts = false;
			c.reflections = StratusConfig.ReflectionMode.SKY;
			c.vegetationDistance = 48;
			c.effectDistance = 64;
			c.detailDensity = 0.4F;
		}
	},
	/** Tuned for integrated and low-power GPUs such as the fanless Apple M1. */
	BALANCED("balanced") {
		@Override
		void applyTo(StratusConfig c) {
			c.precipitationDensity = 1.0F;
			c.fogQuality = StratusConfig.FogQuality.MEDIUM;
			c.clouds = StratusConfig.CloudMode.VOLUMETRIC;
			c.lightShafts = true;
			c.reflections = StratusConfig.ReflectionMode.SKY;
			c.vegetationDistance = 96;
			c.effectDistance = 96;
			c.detailDensity = 0.8F;
		}
	},
	HIGH("high") {
		@Override
		void applyTo(StratusConfig c) {
			c.precipitationDensity = 1.3F;
			c.fogQuality = StratusConfig.FogQuality.HIGH;
			c.clouds = StratusConfig.CloudMode.VOLUMETRIC;
			c.lightShafts = true;
			c.reflections = StratusConfig.ReflectionMode.SCREEN_SPACE;
			c.vegetationDistance = 160;
			c.effectDistance = 112;
			c.detailDensity = 1.0F;
		}
	},
	/** Whatever the individual settings say. */
	CUSTOM("custom") {
		@Override
		void applyTo(StratusConfig c) {
		}
	};

	private final String key;

	QualityPreset(String key) {
		this.key = key;
	}

	abstract void applyTo(StratusConfig config);

	public String translationKey() {
		return "stratus.options.preset." + this.key;
	}
}
