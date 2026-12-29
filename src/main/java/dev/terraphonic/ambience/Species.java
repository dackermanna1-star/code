package dev.terraphonic.ambience;

import com.google.gson.Gson;
import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import dev.terraphonic.Terraphonic;
import dev.terraphonic.sound.SoundFamily;
import net.minecraft.resources.Identifier;
import net.minecraft.server.packs.resources.ResourceManager;

import java.io.Reader;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** One entry of {@code assets/terraphonic/wildlife.json}. */
public record Species(SoundFamily sound, Map<Habitat, Float> habitats, float[] hours, Perch perch, float minDistance, float maxDistance,
		float minGap, float maxGap, int minBout, int maxBout, float shy, float rain, float gain, int limit, boolean silentFlee) {

	public enum Perch {
		CANOPY, GROUND, WATER, SKY, FAR
	}

	private static final Identifier FILE = Identifier.fromNamespaceAndPath("terraphonic", "wildlife.json");

	public static List<Species> load(ResourceManager resources) {
		List<Species> all = new ArrayList<>();
		try (Reader reader = resources.openAsReader(FILE)) {
			JsonObject root = new Gson().fromJson(reader, JsonObject.class);
			for (JsonElement element : root.getAsJsonArray("species")) {
				try {
					all.add(parse(element.getAsJsonObject()));
				} catch (RuntimeException e) {
					Terraphonic.LOGGER.warn("Skipping bad wildlife entry {}: {}", element, e.toString());
				}
			}
		} catch (Exception e) {
			Terraphonic.LOGGER.error("Could not read {}; there will be no wildlife", FILE, e);
		}
		return List.copyOf(all);
	}

	private static Species parse(JsonObject o) {
		SoundFamily sound = Arrays.stream(SoundFamily.values()).filter(f -> f.id.getPath().equals(o.get("sound").getAsString())).findFirst()
				.orElseThrow(() -> new IllegalArgumentException("unknown sound"));
		Map<Habitat, Float> habitats = new EnumMap<>(Habitat.class);
		o.getAsJsonObject("habitats").entrySet().forEach(e -> habitats.put(Habitat.valueOf(e.getKey().toUpperCase(Locale.ROOT)), e.getValue().getAsFloat()));
		float[] hours = floats(o.getAsJsonArray("hours"));
		if (hours.length % 2 != 0) {
			throw new IllegalArgumentException("hours must be pairs");
		}
		float[] distance = floats(o.getAsJsonArray("distance"));
		float[] gap = floats(o.getAsJsonArray("gap"));
		float[] bout = floats(o.getAsJsonArray("bout"));
		return new Species(sound, habitats, hours, Perch.valueOf(o.get("perch").getAsString().toUpperCase(Locale.ROOT)), distance[0], distance[1], gap[0], gap[1],
				(int) bout[0], (int) bout[1], o.get("shy").getAsFloat(), o.get("rain").getAsFloat(), o.get("gain").getAsFloat(),
				o.has("limit") ? o.get("limit").getAsInt() : 3, o.has("silentFlee") && o.get("silentFlee").getAsBoolean());
	}

	private static float[] floats(JsonArray array) {
		float[] out = new float[array.size()];
		for (int i = 0; i < out.length; i++) {
			out[i] = array.get(i).getAsFloat();
		}
		return out;
	}

	/** How likely this animal is to be heard right now, 0 or more. */
	public float activity(Habitat habitat, float hour, float rainLevel) {
		Float presence = habitats.get(habitat);
		return presence == null ? 0 : presence * Surroundings.curve(hour, hours) * (1 + (rain - 1) * rainLevel);
	}
}
