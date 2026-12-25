package net.alicemod.client.face;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.io.IOException;
import java.io.Reader;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import net.alicemod.AliceMod;
import net.alicemod.character.Emotion;
import net.alicemod.client.rig.Channel;
import net.alicemod.client.rig.PoseBuffer;
import net.minecraft.resources.Identifier;
import net.minecraft.server.packs.resources.ResourceManager;
import net.minecraft.server.packs.resources.ResourceManagerReloadListener;

/**
 * Face and posture for every {@link Emotion}, read from {@code assets/alice/alice/expressions.json}.
 * Resource packs can restyle her by overriding that file, and F3+T reloads it while tuning.
 */
public final class ExpressionLibrary implements ResourceManagerReloadListener {
	public static final ExpressionLibrary INSTANCE = new ExpressionLibrary();
	private static final Identifier FILE = AliceMod.id("alice/expressions.json");

	private volatile Map<Emotion, Expression> expressions = Map.of();

	/** Full-strength face plus additive body offsets. */
	public record Expression(FacePose face, PoseBuffer body) {
		private static final Expression EMPTY = new Expression(new FacePose(), new PoseBuffer());
	}

	private ExpressionLibrary() {
	}

	public Expression get(Emotion emotion) {
		return this.expressions.getOrDefault(emotion, Expression.EMPTY);
	}

	public boolean has(Emotion emotion) {
		return this.expressions.containsKey(emotion);
	}

	@Override
	public void onResourceManagerReload(ResourceManager manager) {
		Map<Emotion, Expression> loaded = new EnumMap<>(Emotion.class);
		try (Reader reader = manager.openAsReader(FILE)) {
			JsonObject root = JsonParser.parseReader(reader).getAsJsonObject();
			for (Emotion emotion : Emotion.values()) {
				JsonObject json = root.getAsJsonObject(emotion.id());
				if (json == null) {
					AliceMod.LOGGER.warn("No expression defined for emotion '{}'", emotion.id());
					continue;
				}
				loaded.put(emotion, parse(emotion, json));
			}
			this.expressions = loaded;
			AliceMod.LOGGER.info("Loaded {} expressions", loaded.size());
		} catch (IOException | RuntimeException e) {
			AliceMod.LOGGER.error("Could not load {}", FILE, e);
		}
	}

	private static Expression parse(Emotion emotion, JsonObject json) {
		FacePose face = new FacePose();
		PoseBuffer body = new PoseBuffer();
		if (json.has("face")) {
			json.getAsJsonObject("face").entrySet().forEach(entry -> {
				List<FaceChannel> channels = FaceChannel.byName(entry.getKey());
				if (channels.isEmpty()) {
					AliceMod.LOGGER.warn("Unknown face channel '{}' in expression '{}'", entry.getKey(), emotion.id());
				}
				channels.forEach(channel -> face.set(channel, entry.getValue().getAsFloat()));
			});
		}
		if (json.has("body")) {
			json.getAsJsonObject("body").entrySet().forEach(entry -> {
				List<Channel> channels = Channel.resolve(entry.getKey());
				if (channels.isEmpty()) {
					AliceMod.LOGGER.warn("Unknown body channel '{}' in expression '{}'", entry.getKey(), emotion.id());
				}
				channels.forEach(channel -> body.set(channel, entry.getValue().getAsFloat()));
			});
		}
		return new Expression(face, body);
	}
}
