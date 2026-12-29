package dev.criticality.config;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonParseException;
import dev.criticality.Criticality;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.function.Supplier;
import net.fabricmc.loader.api.FabricLoader;

/** Reads and writes plain option objects as JSON. A broken file is set aside, never silently overwritten. */
public final class JsonConfig {
	private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();

	private JsonConfig() {
	}

	public interface Options {
		/** Clamps every value into its supported range, because the files are edited by hand. */
		void sanitize();
	}

	public static <T extends Options> T load(String fileName, Class<T> type, Supplier<T> defaults) {
		Path file = path(fileName);
		T options = null;
		if (Files.exists(file)) {
			try {
				options = GSON.fromJson(Files.readString(file), type);
			} catch (IOException | JsonParseException e) {
				Criticality.LOGGER.error("Could not read {}, using defaults", file, e);
				try {
					Files.move(file, file.resolveSibling(fileName + ".broken"), StandardCopyOption.REPLACE_EXISTING);
				} catch (IOException moveError) {
					Criticality.LOGGER.warn("Could not set {} aside", file, moveError);
				}
			}
		}
		if (options == null) {
			options = defaults.get();
		}
		options.sanitize();
		// Written back so that new options show up in files from older versions.
		save(fileName, options);
		return options;
	}

	public static void save(String fileName, Options options) {
		Path file = path(fileName);
		try {
			Files.createDirectories(file.getParent());
			Path temp = file.resolveSibling(fileName + ".tmp");
			Files.writeString(temp, GSON.toJson(options));
			Files.move(temp, file, StandardCopyOption.REPLACE_EXISTING);
		} catch (IOException e) {
			Criticality.LOGGER.error("Could not save {}", file, e);
		}
	}

	private static Path path(String fileName) {
		return FabricLoader.getInstance().getConfigDir().resolve(fileName);
	}
}
