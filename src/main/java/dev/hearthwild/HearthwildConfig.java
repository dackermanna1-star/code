package dev.hearthwild;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonParseException;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import net.fabricmc.loader.api.FabricLoader;

/** User options, stored as {@code config/hearthwild.json}. */
public final class HearthwildConfig {
	private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
	private static volatile HearthwildConfig instance;

	// Recorded in each new world when it is created.
	public double structureDensity = 1;
	public double vegetationDensity = 1;
	public double detailDensity = 1;
	public boolean roads = true;

	// Read continuously.
	/** Rain leaves puddles on hard ground. */
	public boolean puddles = true;
	/** 0 disables plant movement; 1 is the default strength. */
	public double windStrength = 1;
	/** Rain darkens and glosses exposed surfaces. */
	public boolean wetSurfaces = true;
	/** Hide faces between touching leaf blocks. Faster, slightly less dense crowns. */
	public boolean cullLeaves = true;
	/** Quiet location-dependent sounds such as leaves, reeds and creaking metal. */
	public double ambienceVolume = 0.7;
	/** Offer Hearthwild as the preselected world type on the world creation screen. */
	public boolean defaultWorldType = true;

	public static HearthwildConfig get() {
		HearthwildConfig c = instance;
		if (c == null) {
			synchronized (HearthwildConfig.class) {
				if (instance == null) {
					instance = load();
				}
				c = instance;
			}
		}
		return c;
	}

	private static Path file() {
		return FabricLoader.getInstance().getConfigDir().resolve("hearthwild.json");
	}

	private static HearthwildConfig load() {
		HearthwildConfig c = null;
		Path file = file();
		if (Files.exists(file)) {
			try {
				c = GSON.fromJson(Files.readString(file), HearthwildConfig.class);
			} catch (IOException | JsonParseException e) {
				Hearthwild.LOG.warn("Could not read {}; using defaults and leaving the file as it is", file, e);
				return new HearthwildConfig();
			}
		}
		if (c == null) {
			c = new HearthwildConfig();
		}
		c.structureDensity = clamp(c.structureDensity, 0, 3);
		c.vegetationDensity = clamp(c.vegetationDensity, 0, 3);
		c.detailDensity = clamp(c.detailDensity, 0, 3);
		c.windStrength = clamp(c.windStrength, 0, 2);
		c.ambienceVolume = clamp(c.ambienceVolume, 0, 1);
		c.save();
		return c;
	}

	public void save() {
		try {
			Files.createDirectories(file().getParent());
			Files.writeString(file(), GSON.toJson(this));
		} catch (IOException e) {
			Hearthwild.LOG.warn("Could not write {}", file(), e);
		}
	}

	private static double clamp(double v, double lo, double hi) {
		return Double.isNaN(v) ? 1 : Math.max(lo, Math.min(hi, v));
	}
}
