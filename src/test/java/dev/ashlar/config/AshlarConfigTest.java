package dev.ashlar.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import dev.ashlar.config.Choices.Corners;
import dev.ashlar.hud.HudPart;
import dev.ashlar.hud.HudPlacements;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

class AshlarConfigTest {
	private static List<Option<?>> options() {
		return AshlarConfig.PAGES.stream().flatMap(page -> page.sections().stream()).<Option<?>>flatMap(section -> section.options().stream()).toList();
	}

	@AfterEach
	void restoreDefaults() {
		options().forEach(Option::reset);
		HudPlacements.resetAll();
	}

	@Test
	void survivesSavingAndLoading() {
		AshlarConfig.CORNERS.set(Corners.ROUNDED);
		AshlarConfig.HUD_SCALE.set(125);
		AshlarConfig.CUSTOM_ACCENT.set(0x123456);
		AshlarConfig.REDUCED_MOTION.set(true);
		HudPlacements.setVisible(HudPart.EFFECTS, false);
		JsonObject saved = AshlarConfig.write();

		options().forEach(Option::reset);
		HudPlacements.resetAll();
		assertTrue(options().stream().allMatch(Option::isDefault));

		AshlarConfig.read(JsonParser.parseString(saved.toString()).getAsJsonObject());
		assertEquals(Corners.ROUNDED, AshlarConfig.CORNERS.get());
		assertEquals(125, AshlarConfig.HUD_SCALE.get());
		assertEquals(0x123456, AshlarConfig.CUSTOM_ACCENT.get());
		assertTrue(AshlarConfig.REDUCED_MOTION.on());
		assertFalse(HudPlacements.get(HudPart.EFFECTS).visible());
		assertEquals(saved, AshlarConfig.write());
	}

	/** Version 1.0.0 saved its only interface typeface as "modern", whether or not it was chosen. */
	@Test
	void theFormerDefaultTypefaceBecomesTheNewOne() {
		AshlarConfig.read(JsonParser.parseString("{\"appearance\": {\"typeface\": \"modern\", \"corners\": \"square\"}}").getAsJsonObject());
		assertTrue(AshlarConfig.TYPEFACE.isDefault());
		assertEquals(Corners.SQUARE, AshlarConfig.CORNERS.get());
	}

	@Test
	void wrongValuesAreIgnoredOneByOne() {
		AshlarConfig.read(JsonParser.parseString("""
				{"appearance": {"theme": "does_not_exist", "accent": 12, "surface_opacity": "loud", "custom_accent": "#zzzzzz", "corners": "square"},
				 "hud": [], "crosshair": null, "accessibility": {"high_contrast": "yes", "animation_speed": 100000},
				 "hud_placement": {"effects": {"anchor": "nowhere", "x": "left", "scale": 900}}}""").getAsJsonObject());
		assertTrue(AshlarConfig.THEME.isDefault());
		assertTrue(AshlarConfig.ACCENT.isDefault());
		assertTrue(AshlarConfig.SURFACE_OPACITY.isDefault());
		assertTrue(AshlarConfig.CUSTOM_ACCENT.isDefault());
		assertEquals(Corners.SQUARE, AshlarConfig.CORNERS.get(), "a valid value next to broken ones is still read");
		assertFalse(AshlarConfig.HIGH_CONTRAST.on());
		assertEquals(AshlarConfig.ANIMATION_SPEED.max(), AshlarConfig.ANIMATION_SPEED.get());
		assertEquals(HudPlacements.MAX_SCALE, HudPlacements.get(HudPart.EFFECTS).scale());
	}

	@Test
	void rangesSnapToTheirSteps() {
		RangeOption option = RangeOption.percent("test", 100, 50, 200, 5);
		option.set(103);
		assertEquals(105, option.get());
		option.set(1);
		assertEquals(50, option.get());
		option.set(999);
		assertEquals(200, option.get());
	}

	@Test
	void colorsAreParsedStrictly() {
		assertEquals(0x8FBF5A, ColorOption.parse("#8FBF5A"));
		assertEquals(0x8FBF5A, ColorOption.parse("8fbf5a"));
		assertEquals(null, ColorOption.parse("#8FBF5"));
		assertEquals(null, ColorOption.parse("-8FBF5"));
		assertEquals(null, ColorOption.parse("grass!"));
	}

	@Test
	void everythingInTheSettingsScreenHasText() throws IOException {
		JsonObject language;

		try (InputStream stream = AshlarConfig.class.getResourceAsStream("/assets/ashlar/lang/en_us.json")) {
			language = JsonParser.parseReader(new InputStreamReader(stream, StandardCharsets.UTF_8)).getAsJsonObject();
		}

		Set<String> missing = new HashSet<>();

		for (Option<?> option : options()) {
			require(language, "ashlar.option." + option.id(), missing);
			require(language, "ashlar.option." + option.id() + ".description", missing);

			if (option instanceof ChoiceOption<?> choice) {
				requireChoices(language, choice, missing);
			}
		}

		for (HudPart part : HudPart.values()) {
			require(language, part.label(), missing);
		}

		AshlarConfig.PAGES.forEach(page -> {
			require(language, page.title(), missing);
			page.sections().forEach(section -> require(language, section.title(), missing));
		});
		assertEquals(Set.of(), missing);
		assertEquals(options().size(), new HashSet<>(options().stream().map(Option::id).toList()).size(), "ids must be unique");
	}

	private static <E extends Enum<E>> void requireChoices(JsonObject language, ChoiceOption<E> option, Set<String> missing) {
		option.choices().forEach(choice -> require(language, option.choiceText(choice), missing));
	}

	private static void require(JsonObject language, net.minecraft.network.chat.Component text, Set<String> missing) {
		require(language, ((net.minecraft.network.chat.contents.TranslatableContents) text.getContents()).getKey(), missing);
	}

	private static void require(JsonObject language, String key, Set<String> missing) {
		if (!language.has(key)) {
			missing.add(key);
		}
	}
}
