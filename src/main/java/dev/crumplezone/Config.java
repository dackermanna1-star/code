package dev.crumplezone;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import net.fabricmc.loader.api.FabricLoader;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

/** Server-side settings, stored in config/crumplezone.json. */
public final class Config {
	private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
	private static Config instance = new Config();

	/** Whether crashing cars can break blocks. */
	public boolean breakBlocks = true;
	/** Smashed blocks fly off as debris instead of just vanishing. */
	public boolean flyingDebris = true;
	/** Multiplies the force blocks withstand. Lower values make the world more fragile. */
	public double blockStrength = 1.0;
	/** Chance that a block broken by a car drops as an item. */
	public double blockDropChance = 0.35;
	/** Damage multiplier for creatures that get hit. */
	public double pedestrianDamage = 1.0;
	/** Damage multiplier for people inside a crashing car. */
	public double occupantDamage = 1.0;
	/** Burning cars eventually blow up. */
	public boolean explosions = true;
	/** Turn block steps in natural terrain into slopes that cars can climb. */
	public boolean smoothTerrain = true;
	/** Ticks until torn-off parts vanish; 0 keeps them for ever. */
	public int debrisLifetime = 6000;
	/** Vehicles and loose parts simulated at the same time in one dimension; the rest wait their turn. */
	public int maxActiveBodies = 48;
	/** Show speeds in mph instead of km/h. */
	public boolean milesPerHour = false;
	/** Doors, bonnets and other loose parts per dimension; the oldest vanish first. */
	public int maxDebris = 80;

	public static Config get() {
		return instance;
	}

	public static void load() {
		Path file = FabricLoader.getInstance().getConfigDir().resolve(CrumpleZone.ID + ".json");
		try {
			if (Files.exists(file)) {
				Config c = GSON.fromJson(Files.readString(file), Config.class);
				if (c != null) {
					instance = c;
				}
			}
			Files.createDirectories(file.getParent());
			Files.writeString(file, GSON.toJson(instance));
		} catch (IOException | RuntimeException e) {
			CrumpleZone.LOGGER.warn("Could not read {}, using defaults", file, e);
		}
	}
}
