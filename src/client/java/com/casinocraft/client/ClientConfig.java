package com.casinocraft.client;

import com.casinocraft.CasinoCraft;
import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonParseException;
import com.mojang.logging.LogUtils;
import java.io.IOException;
import java.io.Reader;
import java.nio.file.Files;
import java.nio.file.Path;
import net.fabricmc.loader.api.FabricLoader;
import org.slf4j.Logger;

/** Presentation settings of this client, stored in {@code config/casinocraft-client.json}. */
public final class ClientConfig {
	private static final Logger LOGGER = LogUtils.getLogger();
	private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
	private static ClientConfig instance = new ClientConfig();

	/** Glide in front of the machine when its interface opens. When off, the view stays where the player looks. */
	public boolean cinematicCamera = true;
	/** Leave the machine when something hurts the player, as the camera may hide the attacker. */
	public boolean leaveWhenHurt = true;
	/** Volume of the looping machine sounds, from 0 to 1. */
	public float ambienceVolume = 1;

	private ClientConfig() {
	}

	public static ClientConfig get() {
		return instance;
	}

	static void load() {
		Path path = FabricLoader.getInstance().getConfigDir().resolve(CasinoCraft.MOD_ID + "-client.json");
		if (Files.exists(path)) {
			try (Reader reader = Files.newBufferedReader(path)) {
				ClientConfig loaded = GSON.fromJson(reader, ClientConfig.class);
				if (loaded != null) {
					loaded.ambienceVolume = Math.clamp(loaded.ambienceVolume, 0, 1);
					instance = loaded;
				}
			} catch (IOException | JsonParseException e) {
				// Keep the broken file so the player can repair it.
				LOGGER.error("Could not read {}, using default settings", path, e);
				return;
			}
		}
		try {
			Files.createDirectories(path.getParent());
			Files.writeString(path, GSON.toJson(instance));
		} catch (IOException e) {
			LOGGER.warn("Could not write {}", path, e);
		}
	}
}
