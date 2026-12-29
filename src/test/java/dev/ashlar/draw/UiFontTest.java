package dev.ashlar.draw;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Map;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import org.junit.jupiter.api.Test;

class UiFontTest {
	@Test
	void glyphsMatchTheScreenPixels() {
		assertEquals(1, UiFont.bestScale(0.4F));
		assertEquals(3, UiFont.bestScale(3.0F));
		assertEquals(10, UiFont.bestScale(10.0F));
		assertEquals(7, UiFont.bestScale(14.0F), "an even fraction stays sharp");
		assertEquals(10, UiFont.bestScale(13.0F));
	}

	@Test
	void everySizeExists() {
		for (UiFont.Role role : UiFont.Role.values()) {
			for (int scale = 1; scale <= 10; scale++) {
				for (String typeface : new String[] {"block", "smooth"}) {
					String path = path(typeface, role, scale);
					assertNotNull(UiFontTest.class.getResource(path), path);
				}
			}
		}
	}

	/** The em of each cut in font pixels; a size that is not a multiple of it would blur the letters. */
	@Test
	void blockLettersCoverWholeScreenPixels() throws IOException {
		Map<String, Integer> emPixels = Map.of("jersey_10", 19, "jersey_15", 27, "jersey_20", 34, "jersey_25", 41);

		for (UiFont.Role role : UiFont.Role.values()) {
			for (int scale = 1; scale <= 10; scale++) {
				String path = path("block", role, scale);

				for (JsonElement element : read(path).getAsJsonArray("providers")) {
					JsonObject provider = element.getAsJsonObject();

					if (!provider.get("type").getAsString().equals("ttf")) {
						continue;
					}

					assertEquals(scale, provider.get("oversample").getAsFloat(), path);
					String file = provider.get("file").getAsString().replaceAll(".*/|\\.ttf", "");
					float screenPixels = provider.get("size").getAsFloat() * scale / emPixels.get(file);
					assertEquals(Math.round(screenPixels), screenPixels, 0.001F, path);
				}
			}
		}
	}

	private static String path(String typeface, UiFont.Role role, int scale) {
		return "/assets/ashlar/font/" + typeface + "/" + role.name().toLowerCase(Locale.ROOT) + "_" + scale + ".json";
	}

	private static JsonObject read(String path) throws IOException {
		try (InputStream file = UiFontTest.class.getResourceAsStream(path)) {
			return JsonParser.parseReader(new InputStreamReader(file, StandardCharsets.UTF_8)).getAsJsonObject();
		}
	}
}
