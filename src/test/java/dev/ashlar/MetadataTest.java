package dev.ashlar;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.TreeSet;
import java.util.stream.Stream;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import dev.ashlar.draw.Icon;
import org.junit.jupiter.api.Test;

/** Catches files that exist but are not wired up, which the game would only report at runtime. */
class MetadataTest {
	private static JsonObject json(String path) throws IOException {
		try (InputStream stream = MetadataTest.class.getResourceAsStream(path)) {
			assertNotNull(stream, path);
			return JsonParser.parseReader(new InputStreamReader(stream, StandardCharsets.UTF_8)).getAsJsonObject();
		}
	}

	@Test
	void everyMixinIsRegistered() throws IOException {
		TreeSet<String> registered = new TreeSet<>();
		json("/ashlar.mixins.json").getAsJsonArray("client").forEach(name -> registered.add(name.getAsString()));
		TreeSet<String> written = new TreeSet<>();

		try (Stream<Path> files = Files.list(Path.of("src/main/java/dev/ashlar/mixin"))) {
			files.map(file -> file.getFileName().toString()).filter(name -> !name.equals("package-info.java")).forEach(name -> written.add(name.replace(".java", "")));
		}

		assertEquals(written, registered);
	}

	@Test
	void everyIconHasATexture() {
		for (Icon icon : Icon.values()) {
			String path = "/assets/ashlar/textures/gui/sprites/" + icon.sprite().getPath() + ".png";
			assertNotNull(MetadataTest.class.getResource(path), path);
		}
	}
}
