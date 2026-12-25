package net.alicemod;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonParseException;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashSet;
import java.util.Set;
import net.fabricmc.loader.api.FabricLoader;

/** Settings of the world she lives in, from {@code config/alice.json}. */
public final class AliceConfig {
	private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
	private static AliceConfig instance;

	/** How often she speaks up on her own. 0 is only when spoken to or in danger, 1 is normal, 2 is a chatterbox. */
	public float chattiness = 1.0f;
	/** Whether she joins the first player of a world by herself. If off, use /alice summon. */
	public boolean joinsByHerself = true;
	/** Blocks she keeps between herself and the player while walking along. */
	public float followDistance = 3.0f;
	/** Whether players can address her in the public chat with "Alice, ...". */
	public boolean listensToChat = true;
	/** Ids of installed response providers that should not be used. */
	public Set<String> disabledResponseProviders = new HashSet<>();

	public static AliceConfig get() {
		if (instance == null) {
			instance = load(FabricLoader.getInstance().getConfigDir().resolve("alice.json"), AliceConfig.class, new AliceConfig());
			instance.chattiness = Math.clamp(instance.chattiness, 0.0f, 3.0f);
			instance.followDistance = Math.clamp(instance.followDistance, 2.0f, 10.0f);
			if (instance.disabledResponseProviders == null) {
				instance.disabledResponseProviders = new HashSet<>();
			}
		}
		return instance;
	}

	/** Reads a settings file, writing one with the defaults if there is none yet. */
	public static <T> T load(Path file, Class<T> type, T defaults) {
		try {
			if (Files.exists(file)) {
				T loaded = GSON.fromJson(Files.readString(file), type);
				return loaded == null ? defaults : loaded;
			}
			save(file, defaults);
		} catch (IOException | JsonParseException e) {
			AliceMod.LOGGER.error("Could not read {}, using the default settings", file, e);
		}
		return defaults;
	}

	public static void save(Path file, Object settings) {
		try {
			Files.createDirectories(file.getParent());
			Files.writeString(file, GSON.toJson(settings));
		} catch (IOException e) {
			AliceMod.LOGGER.error("Could not write {}", file, e);
		}
	}
}
