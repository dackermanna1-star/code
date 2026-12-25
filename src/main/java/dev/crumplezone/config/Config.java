package dev.crumplezone.config;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonParseException;
import dev.crumplezone.CrumpleZone;
import net.fabricmc.loader.api.FabricLoader;

/** Settings from config/crumplezone.json. The world section matters on the server, the client section on each player's machine. */
public final class Config {
	private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
	private static Config instance = new Config();

	public World world = new World();
	public Client client = new Client();

	public static final class World {
		/** Whether cars can smash blocks. */
		public boolean blockDamage = true;
		/** Multiplies how much punishment blocks take before they give way. */
		public double blockStrength = 1;
		/** Whether smashed blocks drop as items. */
		public boolean blockDrops = true;
		/** Multiplies the harm done to whatever a car runs into. */
		public double impactDamage = 1;
		/** Multiplies the harm done to people inside a crashing car. */
		public double occupantDamage = 0.5;
		/** Whether leaking wrecks can catch fire, and burning ones explode. */
		public boolean fire = true;
		public boolean explosions = true;
		/** Whether an exploding car breaks blocks. */
		public boolean explosionsBreakBlocks = false;
		/** Whether players without operator rights may use slow motion. It affects every car on the server. */
		public boolean anyoneCanSlowTime = false;
		/** Worker threads for car physics; 0 picks a number to suit the machine. */
		public int physicsThreads = 0;
	}

	public static final class Client {
		/** Uses the mod's own car shader. Turn it off if another rendering mod objects. */
		public boolean carShader = true;
		public boolean skidMarks = true;
		public boolean effects = true;
		/** 0 for kilometres per hour, 1 for miles per hour. */
		public int speedUnit = 0;
		public float chaseDistance = 6.6f;
		public boolean cameraTilt = true;
		public boolean gamepad = true;
		public float volume = 1;
	}

	public static Config get() {
		return instance;
	}

	public static World world() {
		return instance.world;
	}

	public static Client client() {
		return instance.client;
	}

	private static Path path() {
		return FabricLoader.getInstance().getConfigDir().resolve(CrumpleZone.ID + ".json");
	}

	public static void load() {
		Path path = path();

		if (Files.exists(path)) {
			try {
				Config read = GSON.fromJson(Files.readString(path), Config.class);

				if (read != null) {
					read.world = read.world == null ? new World() : read.world;
					read.client = read.client == null ? new Client() : read.client;
					instance = read;
				}
			} catch (IOException | JsonParseException e) {
				CrumpleZone.LOG.warn("Could not read {}; using the defaults and leaving the file alone", path, e);
				return;
			}
		}

		save();
	}

	public static void save() {
		try {
			Files.createDirectories(path().getParent());
			Files.writeString(path(), GSON.toJson(instance));
		} catch (IOException e) {
			CrumpleZone.LOG.warn("Could not write {}", path(), e);
		}
	}
}
