package dev.umbralight.config;

/** Flashlight rules. Read from {@code config/umbralight-gameplay.json}; on a server, the server's file applies. */
public final class GameplayConfig {
	private static final ConfigFile<GameplayConfig> FILE = new ConfigFile<>("umbralight-gameplay.json", GameplayConfig.class, GameplayConfig::new);
	private static GameplayConfig instance = new GameplayConfig();

	/** If false, flashlights never run out. */
	public boolean batteryDrain = true;
	/** Multiplies how long a battery lasts. 1.0 gives 10 minutes on high, 20 on medium and 40 on low. */
	public double batteryLife = 1.0;

	public static GameplayConfig get() {
		return instance;
	}

	public static void load() {
		instance = FILE.load();
		instance.batteryLife = Math.clamp(instance.batteryLife, 0.05, 100.0);
	}
}
