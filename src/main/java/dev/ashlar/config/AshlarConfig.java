package dev.ashlar.config;

import java.io.IOException;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.List;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParseException;
import com.google.gson.JsonParser;

import dev.ashlar.Ashlar;
import dev.ashlar.config.Choices.Corners;
import dev.ashlar.config.Choices.CrosshairColor;
import dev.ashlar.config.Choices.CrosshairStyle;
import dev.ashlar.config.Choices.EquipmentDisplay;
import dev.ashlar.config.Choices.HudLayout;
import dev.ashlar.config.Choices.IdleBehaviour;
import dev.ashlar.config.Choices.Typeface;
import dev.ashlar.hud.HudPlacements;
import dev.ashlar.theme.Accent;
import dev.ashlar.theme.ThemePreset;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.network.chat.Component;

/** Every setting of the mod, grouped the way the settings screen shows them. */
public final class AshlarConfig {
	/** A page of the settings screen. */
	public record Page(String id, List<Section> sections) {
		public Component title() {
			return Component.translatable("ashlar.page." + this.id);
		}
	}

	/** A titled run of options inside a page. */
	public record Section(String id, List<Option<?>> options) {
		public Component title() {
			return Component.translatable("ashlar.section." + this.id);
		}
	}

	// Appearance
	public static final ChoiceOption<ThemePreset> THEME = new ChoiceOption<>("theme", ThemePreset.DEEPSLATE);
	public static final ChoiceOption<Accent> ACCENT = new ChoiceOption<>("accent", Accent.GRASS);
	public static final ColorOption CUSTOM_ACCENT = new ColorOption("custom_accent", 0x8FBF5A);
	public static final RangeOption SURFACE_OPACITY = RangeOption.percent("surface_opacity", 92, 40, 100, 1);
	public static final ChoiceOption<Corners> CORNERS = new ChoiceOption<>("corners", Corners.NOTCHED);
	public static final ChoiceOption<Typeface> TYPEFACE = new ChoiceOption<>("typeface", Typeface.MODERN);

	// Which parts of the game are restyled
	public static final ToggleOption STYLE_WIDGETS = new ToggleOption("style_widgets", true);
	public static final ToggleOption STYLE_CONTAINERS = new ToggleOption("style_containers", true);
	public static final ToggleOption STYLE_TITLE = new ToggleOption("style_title", true);
	public static final ToggleOption STYLE_PAUSE = new ToggleOption("style_pause", true);
	public static final ToggleOption STYLE_TOASTS = new ToggleOption("style_toasts", true);

	// Heads-up display
	public static final ToggleOption HUD = new ToggleOption("hud", true);
	public static final ChoiceOption<HudLayout> HUD_LAYOUT = new ChoiceOption<>("hud_layout", HudLayout.COMPACT);
	public static final RangeOption HUD_SCALE = RangeOption.percent("hud_scale", 100, 50, 200, 5);
	public static final RangeOption HUD_OPACITY = RangeOption.percent("hud_opacity", 62, 0, 100, 1);
	public static final ChoiceOption<IdleBehaviour> HUD_IDLE = new ChoiceOption<>("hud_idle", IdleBehaviour.DIM);
	public static final ToggleOption FOOD_PREVIEW = new ToggleOption("food_preview", true);
	public static final ToggleOption SATURATION = new ToggleOption("saturation", false);
	public static final ToggleOption EFFECT_TIMERS = new ToggleOption("effect_timers", true);
	public static final ChoiceOption<EquipmentDisplay> EQUIPMENT = new ChoiceOption<>("equipment", EquipmentDisplay.WHEN_WORN);
	public static final ToggleOption SCORE_NUMBERS = new ToggleOption("score_numbers", true);

	// Crosshair
	public static final ChoiceOption<CrosshairStyle> CROSSHAIR = new ChoiceOption<>("crosshair", CrosshairStyle.GAP);
	public static final ChoiceOption<CrosshairColor> CROSSHAIR_COLOR = new ChoiceOption<>("crosshair_color", CrosshairColor.WHITE);
	public static final RangeOption CROSSHAIR_SIZE = RangeOption.pixels("crosshair_size", 4, 1, 12);
	public static final RangeOption CROSSHAIR_GAP = RangeOption.pixels("crosshair_gap", 2, 0, 8);
	public static final RangeOption CROSSHAIR_THICKNESS = RangeOption.pixels("crosshair_thickness", 1, 1, 4);
	public static final ToggleOption CROSSHAIR_FEEDBACK = new ToggleOption("crosshair_feedback", true);

	// Inventory
	public static final ToggleOption CONTAINER_SEARCH = new ToggleOption("container_search", true);
	public static final ToggleOption INVENTORY_LABEL = new ToggleOption("inventory_label", false);
	public static final ToggleOption TOOLTIP_DETAILS = new ToggleOption("tooltip_details", true);
	public static final ToggleOption RARITY_EDGE = new ToggleOption("rarity_edge", true);

	// Accessibility
	public static final ToggleOption REDUCED_MOTION = new ToggleOption("reduced_motion", false);
	public static final RangeOption ANIMATION_SPEED = RangeOption.percent("animation_speed", 100, 50, 200, 10);
	public static final ToggleOption HIGH_CONTRAST = new ToggleOption("high_contrast", false);
	public static final ToggleOption HUD_NUMBERS = new ToggleOption("hud_numbers", false);
	public static final ToggleOption TEXT_SHADOW = new ToggleOption("text_shadow", false);

	public static final List<Page> PAGES = List.of(
			new Page("appearance", List.of(
					new Section("look", List.of(THEME, ACCENT, CUSTOM_ACCENT, SURFACE_OPACITY, CORNERS, TYPEFACE)),
					new Section("coverage", List.of(STYLE_WIDGETS, STYLE_CONTAINERS, STYLE_TITLE, STYLE_PAUSE, STYLE_TOASTS)))),
			new Page("hud", List.of(
					new Section("hud_layout", List.of(HUD, HUD_LAYOUT, HUD_SCALE, HUD_OPACITY, HUD_IDLE)),
					new Section("hud_details", List.of(FOOD_PREVIEW, SATURATION, EFFECT_TIMERS, EQUIPMENT, SCORE_NUMBERS)))),
			new Page("crosshair", List.of(
					new Section("crosshair", List.of(CROSSHAIR, CROSSHAIR_COLOR, CROSSHAIR_SIZE, CROSSHAIR_GAP, CROSSHAIR_THICKNESS, CROSSHAIR_FEEDBACK)))),
			new Page("inventory", List.of(
					new Section("inventory", List.of(CONTAINER_SEARCH, INVENTORY_LABEL, TOOLTIP_DETAILS, RARITY_EDGE)))),
			new Page("accessibility", List.of(
					new Section("motion", List.of(REDUCED_MOTION, ANIMATION_SPEED)),
					new Section("readability", List.of(HIGH_CONTRAST, HUD_NUMBERS, TEXT_SHADOW)))));

	private static final int FORMAT_VERSION = 1;
	private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
	private static final List<Runnable> LISTENERS = new ArrayList<>();
	private static boolean loading;
	private static boolean dirty;

	private AshlarConfig() {
	}

	/** Runs {@code listener} after any option changes, and once after loading. */
	public static void listen(Runnable listener) {
		LISTENERS.add(listener);
	}

	static void onChanged() {
		dirty = true;

		if (!loading) {
			LISTENERS.forEach(Runnable::run);
		}
	}

	public static void markDirty() {
		dirty = true;
	}

	public static void load() {
		Path file = file();
		loading = true;

		try {
			if (Files.exists(file)) {
				try (Reader reader = Files.newBufferedReader(file, StandardCharsets.UTF_8)) {
					read(JsonParser.parseReader(reader).getAsJsonObject());
				}
			}
		} catch (IOException | JsonParseException | IllegalStateException e) {
			Ashlar.LOGGER.warn("Could not read {}; continuing with defaults. The file is kept as {}.bak", file, file.getFileName(), e);
			backUp(file);
		} finally {
			loading = false;
			dirty = false;
		}

		LISTENERS.forEach(Runnable::run);
	}

	/** Writes the file if anything changed. The write is atomic, so a crash cannot truncate the settings. */
	public static void save() {
		if (!dirty) {
			return;
		}

		Path file = file();

		try {
			Files.createDirectories(file.getParent());
			Path temp = file.resolveSibling(file.getFileName() + ".tmp");
			Files.writeString(temp, GSON.toJson(write()), StandardCharsets.UTF_8);
			Files.move(temp, file, StandardCopyOption.REPLACE_EXISTING);
			dirty = false;
		} catch (IOException e) {
			Ashlar.LOGGER.error("Could not save {}", file, e);
		}
	}

	private static Path file() {
		return FabricLoader.getInstance().getConfigDir().resolve(Ashlar.ID + ".json");
	}

	private static void backUp(Path file) {
		try {
			Files.copy(file, file.resolveSibling(file.getFileName() + ".bak"), StandardCopyOption.REPLACE_EXISTING);
		} catch (IOException e) {
			Ashlar.LOGGER.debug("Could not back up {}", file, e);
		}
	}

	static void read(JsonObject root) {
		for (Page page : PAGES) {
			if (root.get(page.id()) instanceof JsonObject values) {
				for (Section section : page.sections()) {
					for (Option<?> option : section.options()) {
						JsonElement value = values.get(option.id());

						if (value != null) {
							option.fromJson(value);
						}
					}
				}
			}
		}

		if (root.get("hud_placement") instanceof JsonObject placements) {
			HudPlacements.read(placements);
		}
	}

	static JsonObject write() {
		JsonObject root = new JsonObject();
		root.addProperty("version", FORMAT_VERSION);

		for (Page page : PAGES) {
			JsonObject values = new JsonObject();

			for (Section section : page.sections()) {
				for (Option<?> option : section.options()) {
					values.add(option.id(), option.toJson());
				}
			}

			root.add(page.id(), values);
		}

		root.add("hud_placement", HudPlacements.write());
		return root;
	}
}
