package net.alicemod.client.body;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.io.IOException;
import java.io.Reader;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import net.alicemod.AliceMod;
import net.alicemod.character.Gesture;
import net.alicemod.client.rig.Channel;
import net.alicemod.client.rig.PoseBuffer;
import net.minecraft.resources.Identifier;
import net.minecraft.server.packs.resources.ResourceManager;
import net.minecraft.server.packs.resources.ResourceManagerReloadListener;
import net.minecraft.util.Mth;
import org.jspecify.annotations.Nullable;

/** Key-framed gestures from {@code assets/alice/alice/gestures.json}. */
public final class GestureLibrary implements ResourceManagerReloadListener {
	public static final GestureLibrary INSTANCE = new GestureLibrary();
	private static final Identifier FILE = AliceMod.id("alice/gestures.json");

	private volatile Map<Gesture, Clip> clips = Map.of();

	private GestureLibrary() {
	}

	public @Nullable Clip get(Gesture gesture) {
		return this.clips.get(gesture);
	}

	@Override
	public void onResourceManagerReload(ResourceManager manager) {
		Map<Gesture, Clip> loaded = new EnumMap<>(Gesture.class);
		try (Reader reader = manager.openAsReader(FILE)) {
			JsonObject root = JsonParser.parseReader(reader).getAsJsonObject();
			for (Gesture gesture : Gesture.values()) {
				JsonObject json = root.getAsJsonObject(gesture.id());
				if (json != null) {
					loaded.put(gesture, parse(gesture, json));
				} else if (gesture != Gesture.NONE) {
					AliceMod.LOGGER.warn("No animation defined for gesture '{}'", gesture.id());
				}
			}
			this.clips = loaded;
			AliceMod.LOGGER.info("Loaded {} gestures", loaded.size());
		} catch (IOException | RuntimeException e) {
			AliceMod.LOGGER.error("Could not load {}", FILE, e);
		}
	}

	private static Clip parse(Gesture gesture, JsonObject json) {
		float length = json.get("length").getAsFloat();
		List<Track> tracks = new ArrayList<>();
		for (Map.Entry<String, JsonElement> entry : json.getAsJsonObject("tracks").entrySet()) {
			boolean additive = entry.getKey().startsWith("+");
			List<Channel> channels = Channel.resolve(additive ? entry.getKey().substring(1) : entry.getKey());
			if (channels.isEmpty()) {
				AliceMod.LOGGER.warn("Unknown channel '{}' in gesture '{}'", entry.getKey(), gesture.id());
				continue;
			}
			JsonArray keys = entry.getValue().getAsJsonArray();
			float[] times = new float[keys.size()];
			float[] values = new float[keys.size()];
			for (int i = 0; i < keys.size(); i++) {
				times[i] = keys.get(i).getAsJsonArray().get(0).getAsFloat();
				values[i] = keys.get(i).getAsJsonArray().get(1).getAsFloat();
			}
			for (Channel channel : channels) {
				tracks.add(new Track(channel, additive, times, values));
			}
		}
		return new Clip(length, tracks);
	}

	public record Clip(float length, List<Track> tracks) {
		/** Applies the clip at {@code time}, easing in from and back out to whatever is underneath. */
		public void apply(PoseBuffer pose, float time, float weight) {
			for (Track track : this.tracks) {
				float first = track.times[0];
				float last = track.times[track.times.length - 1];
				float w = weight;
				if (time < first) {
					w *= ease(time / Math.max(first, 0.01f));
				} else if (time > last) {
					w *= 1.0f - ease((time - last) / Math.max(this.length - last, 0.01f));
				}
				float value = track.sample(time);
				if (track.additive) {
					pose.add(track.channel, value * w);
				} else {
					pose.blend(track.channel, value, w);
				}
			}
		}
	}

	private record Track(Channel channel, boolean additive, float[] times, float[] values) {
		float sample(float time) {
			int n = this.times.length;
			if (time <= this.times[0]) {
				return this.values[0];
			}
			for (int i = 1; i < n; i++) {
				if (time < this.times[i]) {
					float t = ease((time - this.times[i - 1]) / (this.times[i] - this.times[i - 1]));
					return this.values[i - 1] + (this.values[i] - this.values[i - 1]) * t;
				}
			}
			return this.values[n - 1];
		}
	}

	private static float ease(float t) {
		t = Mth.clamp(t, 0.0f, 1.0f);
		return t * t * (3.0f - 2.0f * t);
	}
}
