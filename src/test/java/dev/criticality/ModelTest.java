package dev.criticality;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.mojang.serialization.JsonOps;
import dev.criticality.client.config.ClientConfig;
import dev.criticality.client.config.QualityPreset;
import dev.criticality.client.render.AdaptiveQuality;
import dev.criticality.client.sim.CloudModel;
import dev.criticality.client.sim.CloudState;
import dev.criticality.config.GameplayConfig;
import dev.criticality.detonation.ShockFront;
import dev.criticality.profile.DetonationProfile;
import java.io.IOException;
import java.lang.reflect.Field;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.TreeMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import net.minecraft.SharedConstants;
import net.minecraft.server.Bootstrap;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

/** Pure logic: shock front, cloud model, profiles, configuration and resource completeness. */
class ModelTest {
	private static final Path ROOT = Path.of(System.getProperty("criticality.root", "."));
	private static final Path MAIN = ROOT.resolve("src/main/resources");
	private static final Path CLIENT = ROOT.resolve("src/client/resources/assets/criticality");
	private static final Map<String, DetonationProfile> PROFILES = new TreeMap<>();

	@BeforeAll
	static void load() throws IOException {
		SharedConstants.tryDetectVersion();
		Bootstrap.bootStrap();
		try (Stream<Path> files = Files.list(MAIN.resolve("data/criticality/criticality/device"))) {
			for (Path file : files.toList()) {
				PROFILES.put(file.getFileName().toString().replace(".json", ""),
						DetonationProfile.CODEC.parse(JsonOps.INSTANCE, JsonParser.parseString(Files.readString(file))).getOrThrow());
			}
		}
		assertEquals(6, PROFILES.size());
	}

	@Test
	void arrivalIsTheInverseOfRadius() {
		for (float fireball : new float[]{1.0F, 6.0F, 26.0F, 180.0F, 500.0F}) {
			for (float speed : new float[]{20.0F, 120.0F, 1000.0F}) {
				ShockFront shock = ShockFront.of(fireball, speed);
				float last = 0.0F;
				for (float distance = 1.0F; distance < 8000.0F; distance *= 1.4F) {
					float t = shock.arrival(distance);
					assertTrue(t >= last, "arrival must increase with distance");
					assertEquals(distance, shock.radius(t), Math.max(distance * 1.0e-3F, 0.05F));
					last = t;
				}
			}
		}
	}

	@Test
	void overpressureDecreasesWithDistance() {
		float last = Float.MAX_VALUE;
		for (float d = 0.0F; d < 500.0F; d += 0.5F) {
			float p = ShockFront.overpressure(d, 100.0F);
			assertTrue(Float.isFinite(p) && p > 0.0F && p <= last);
			last = p;
		}
		assertEquals(1.0F, ShockFront.overpressure(50.0F, 100.0F), 0.05F);
	}

	@Test
	void cloudStateIsFiniteAndContinuous() throws IllegalAccessException {
		for (var entry : PROFILES.entrySet()) {
			for (float scale : new float[]{0.1F, 1.0F, 3.0F}) {
				for (boolean cloud : new boolean[]{true, false}) {
					var size = entry.getValue().resolve(scale);
					var env = new CloudModel.Environment();
					env.burstHeight = size.burstHeight();
					env.windX = 1.0F;
					env.mushroomCloud = cloud;
					ShockFront shock = ShockFront.of(size.fireballRadius(), 120.0F);
					CloudState now = new CloudState();
					float previousHeight = 0.0F;
					float step = 0.05F;
					for (float t = 0.0F; t < size.totalSeconds() + 5.0F; t += step) {
						CloudModel.evaluate(entry.getValue(), size, shock, env, t, now);
						for (Field field : CloudState.class.getFields()) {
							if (field.getType() == float.class) {
								assertTrue(Float.isFinite(field.getFloat(now)), () -> entry.getKey() + " " + field.getName());
							}
						}
						if (t > 0.0F) {
							// No pops: the cap never jumps by more than a small share of the cloud between two ticks.
							assertTrue(Math.abs(now.capY - previousHeight) < size.cloudHeight() * 0.02F + 0.5F, entry.getKey() + " jumps at " + t);
						}
						previousHeight = now.capY;
					}
					assertEquals(0.0F, now.opacity, 1.0e-3F, entry.getKey() + " never disappears");
				}
			}
		}
	}

	@Test
	void toggleRemovesTheMushroomOnly() {
		DetonationProfile profile = PROFILES.get("fat_man");
		var size = profile.resolve(1.0F);
		var env = new CloudModel.Environment();
		env.burstHeight = size.burstHeight();
		ShockFront shock = ShockFront.of(size.fireballRadius(), 120.0F);
		CloudState with = new CloudState();
		CloudState without = new CloudState();
		CloudModel.evaluate(profile, size, shock, env, size.riseSeconds() * 2.0F, with);
		env.mushroomCloud = false;
		CloudModel.evaluate(profile, size, shock, env, size.riseSeconds() * 2.0F, without);
		assertTrue(with.stemDensity > 0.0F && with.opacity > 0.9F);
		assertEquals(0.0F, without.stemDensity);
		assertTrue(without.capY < with.capY * 0.5F);
		CloudModel.evaluate(profile, size, shock, env, size.fireballSeconds() * 0.4F, without);
		assertTrue(without.flash > 0.5F && without.opacity > 0.9F, "flash and fireball must remain");
	}

	@Test
	void largerYieldsAreLargerEverywhere() {
		var small = PROFILES.get("davy_crockett").resolve(1.0F);
		var medium = PROFILES.get("little_boy").resolve(1.0F);
		var large = PROFILES.get("tsar_bomba").resolve(1.0F);
		assertTrue(small.blastRadius() < medium.blastRadius() && medium.blastRadius() < large.blastRadius());
		assertTrue(small.cloudHeight() < medium.cloudHeight() && medium.cloudHeight() < large.cloudHeight());
		assertTrue(small.riseSeconds() < medium.riseSeconds() && medium.riseSeconds() < large.riseSeconds());
	}

	@Test
	void configurationIsClamped() {
		GameplayConfig gameplay = new GameplayConfig();
		gameplay.maxDestructionRadius = 1_000_000;
		gameplay.destructionBudgetMs = -4.0F;
		gameplay.soundSpeed = 0.0F;
		gameplay.sanitize();
		assertEquals(768, gameplay.maxDestructionRadius);
		assertTrue(gameplay.destructionBudgetMs > 0.0F && gameplay.soundSpeed > 0.0F);
		ClientConfig client = new ClientConfig();
		client.quality = null;
		client.particleDensity = 99.0F;
		client.volumeBlast = -1.0F;
		client.renderDistance = -5;
		client.sanitize();
		assertNotEquals(null, client.quality);
		assertTrue(client.particleDensity <= 4.0F && client.volumeBlast == 0.0F && client.renderDistance > 0);
	}

	@Test
	void presetsGetMoreExpensive() {
		QualityPreset last = null;
		for (QualityPreset.Level level : QualityPreset.Level.values()) {
			QualityPreset p = level.preset;
			if (last != null) {
				assertTrue(p.resolution() > last.resolution() && p.steps() > last.steps() && p.particles() > last.particles());
			}
			last = p;
		}
	}

	@Test
	void adaptiveQualityFollowsFrameTime() {
		ClientConfig config = new ClientConfig();
		config.targetFps = 50;
		for (double frame : new double[]{0.04, 0.2, 0.9}) {
			AdaptiveQuality quality = new AdaptiveQuality();
			run(quality, config, frame, 30.0);
			assertTrue(quality.cost() < 0.3F, "still at " + quality.cost() + " with frames of " + frame + " s");
			run(quality, config, 0.012, 300.0);
			assertEquals(1.0F, quality.cost(), "does not recover");
		}
		AdaptiveQuality smooth = new AdaptiveQuality();
		run(smooth, config, 0.018, 20.0);
		assertEquals(1.0F, smooth.cost());
		// One long pause, for example while a world loads, must not cost quality.
		clock += 3_000_000_000L;
		run(smooth, config, 0.018, 5.0);
		assertEquals(1.0F, smooth.cost());
		config.adaptiveQuality = false;
		run(smooth, config, 0.2, 20.0);
		assertEquals(1.0F, smooth.cost(), "must stay off when disabled");
	}

	private static long clock = 1L;

	private static void run(AdaptiveQuality quality, ClientConfig config, double frame, double seconds) {
		for (double t = 0.0; t < seconds; t += frame) {
			clock += (long) (frame * 1.0e9);
			quality.frame(config, clock);
		}
	}

	/** Every key used in code or data has a translation, and every referenced asset exists. */
	@Test
	void resourcesAreComplete() throws IOException {
		JsonObject lang = JsonParser.parseString(Files.readString(CLIENT.resolve("lang/en_us.json"))).getAsJsonObject();
		Pattern key = Pattern.compile("\"((?:message|tooltip|commands|itemGroup|screen|options|key)\\.criticality\\.[a-z_.]*[a-z_])\"");
		try (Stream<Path> files = Stream.concat(Files.walk(ROOT.resolve("src/main/java")), Files.walk(ROOT.resolve("src/client/java")))) {
			for (Path file : files.filter(f -> f.toString().endsWith(".java")).toList()) {
				Matcher m = key.matcher(Files.readString(file));
				while (m.find()) {
					assertTrue(lang.has(m.group(1)), m.group(1));
				}
			}
		}
		for (String device : PROFILES.keySet()) {
			assertTrue(lang.has("device.criticality." + device) && lang.has("device.criticality." + device + ".description"), device);
		}
		JsonObject sounds = JsonParser.parseString(Files.readString(CLIENT.resolve("sounds.json"))).getAsJsonObject();
		for (var sound : sounds.entrySet()) {
			JsonObject o = sound.getValue().getAsJsonObject();
			if (o.has("subtitle")) {
				assertTrue(lang.has(o.get("subtitle").getAsString()), sound.getKey());
			}
			for (JsonElement file : o.getAsJsonArray("sounds")) {
				assertTrue(Files.exists(CLIENT.resolve("sounds/" + file.getAsString().split(":")[1] + ".ogg")), file.getAsString());
			}
		}
		try (Stream<Path> files = Files.list(CLIENT.resolve("blockstates"))) {
			for (Path file : files.toList()) {
				String name = file.getFileName().toString();
				String id = name.replace(".json", "");
				assertTrue(lang.has("block.criticality." + id), id);
				assertTrue(Files.exists(CLIENT.resolve("items/" + name)), "item " + id);
				assertTrue(Files.exists(MAIN.resolve("data/criticality/loot_table/blocks/" + name)), "loot " + id);
				Matcher m = Pattern.compile("\"criticality:(block/[a-z0-9_]+)\"").matcher(Files.readString(file));
				while (m.find()) {
					Path model = CLIENT.resolve("models/" + m.group(1) + ".json");
					assertTrue(Files.exists(model), model.toString());
					Matcher t = Pattern.compile("\"criticality:(block/[a-z0-9_]+)\"").matcher(Files.readString(model));
					while (t.find()) {
						assertTrue(Files.exists(CLIENT.resolve("textures/" + t.group(1) + ".png")), t.group(1));
					}
				}
			}
		}
	}
}
