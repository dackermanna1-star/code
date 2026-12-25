package dev.fullstop;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonParseException;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import net.fabricmc.loader.api.FabricLoader;

/** config/fullstop.json. Gameplay values are read by the server, comfort values by the client. */
public final class Config {
	private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
	private static final Path FILE = FabricLoader.getInstance().getConfigDir().resolve("fullstop.json");
	private static Config instance = new Config();

	/** Punches reshape the landscape. Turn off to keep every block where it is. */
	public boolean terrainDamage = true;
	/** Scales tunnels, craters and blasts (0.25 - 2). */
	public float terrainScale = 1.0F;
	/** Chests, furnaces and anything else that stores data survive area moves. */
	public boolean protectContainers = true;
	/** Area moves pass harmlessly through villagers, golems, pets and name-tagged mobs. Direct punches never do. */
	public boolean spareInnocents = true;

	/** Camera shake multiplier. */
	public float cameraShake = 1.0F;
	/** High-contrast ink frames at the moment of impact. Vanilla "Hide Lightning Flashes" also disables them. */
	public boolean impactFrames = true;
	/** Third-person cinematic during End of Story. */
	public boolean cinematics = true;
	/** Full-screen refraction shaders. */
	public boolean screenShaders = true;
	/** Particle and debris budget multiplier (0.25 - 2). */
	public float effectDensity = 1.0F;

	public static Config get() {
		return instance;
	}

	public static void load() {
		if (Files.exists(FILE)) {
			try {
				Config read = GSON.fromJson(Files.readString(FILE), Config.class);
				if (read != null) instance = read;
			} catch (IOException | JsonParseException e) {
				FullStop.LOG.warn("Could not read {}, using defaults", FILE, e);
			}
		}
		instance.terrainScale = Math.clamp(instance.terrainScale, 0.25F, 2.0F);
		instance.effectDensity = Math.clamp(instance.effectDensity, 0.25F, 2.0F);
		instance.cameraShake = Math.clamp(instance.cameraShake, 0.0F, 2.0F);
		save();
	}

	public static void save() {
		try {
			Files.createDirectories(FILE.getParent());
			Files.writeString(FILE, GSON.toJson(instance));
		} catch (IOException e) {
			FullStop.LOG.warn("Could not write {}", FILE, e);
		}
	}
}
