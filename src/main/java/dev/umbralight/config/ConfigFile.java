package dev.umbralight.config;

import java.io.IOException;
import java.io.Reader;
import java.io.Writer;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.function.Supplier;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonParseException;
import net.fabricmc.loader.api.FabricLoader;

import dev.umbralight.Umbralight;

/** Reads and writes plain objects as JSON in the config folder. */
public final class ConfigFile<T> {
	private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();

	private final Path path;
	private final Class<T> type;
	private final Supplier<T> defaults;

	public ConfigFile(String name, Class<T> type, Supplier<T> defaults) {
		this.path = FabricLoader.getInstance().getConfigDir().resolve(name);
		this.type = type;
		this.defaults = defaults;
	}

	/** Returns the stored values, or the defaults if there is no usable file. Missing fields keep their default. */
	public T load() {
		if (Files.exists(this.path)) {
			try (Reader reader = Files.newBufferedReader(this.path)) {
				T value = GSON.fromJson(reader, this.type);
				if (value != null) {
					return value;
				}
			} catch (IOException | JsonParseException e) {
				Umbralight.LOGGER.warn("Could not read {}, using defaults", this.path, e);
				return this.defaults.get(); // leave the broken file alone so that it can be repaired
			}
		}
		T value = this.defaults.get();
		this.save(value);
		return value;
	}

	public void save(T value) {
		try {
			Files.createDirectories(this.path.getParent());
			try (Writer writer = Files.newBufferedWriter(this.path)) {
				GSON.toJson(value, writer);
			}
		} catch (IOException e) {
			Umbralight.LOGGER.warn("Could not write {}", this.path, e);
		}
	}
}
