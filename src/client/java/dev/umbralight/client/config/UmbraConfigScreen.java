package dev.umbralight.client.config;

import java.util.Arrays;
import java.util.Locale;
import java.util.function.Consumer;

import com.mojang.serialization.Codec;
import net.minecraft.client.Minecraft;
import net.minecraft.client.OptionInstance;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.Tooltip;
import net.minecraft.client.gui.layouts.LinearLayout;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.options.OptionsSubScreen;
import net.minecraft.client.gui.screens.options.VideoSettingsScreen;
import net.minecraft.network.chat.CommonComponents;
import net.minecraft.network.chat.Component;
import org.jspecify.annotations.Nullable;

import dev.umbralight.client.engine.LightingEngine;

/** Settings screen. Changes apply immediately, so their effect can be seen behind the screen, and are saved on closing. */
public final class UmbraConfigScreen extends OptionsSubScreen {
	private static final String PREFIX = "config.umbralight.";

	private final UmbraConfig config = UmbraConfig.get();

	public UmbraConfigScreen(@Nullable Screen parent) {
		super(parent, Minecraft.getInstance().options, Component.translatable(PREFIX + "title"));
	}

	@Override
	protected void addOptions() {
		UmbraConfig c = this.config;
		this.list.addHeader(Component.translatable(PREFIX + "header.performance"));
		this.list.addSmall(
			toggle("enabled", c.enabled, v -> c.enabled = v),
			this.quality(),
			toggle("adaptive_quality", c.adaptiveQuality, v -> c.adaptiveQuality = v),
			number("target_fps", 6, 48, c.targetFps / 5, v -> Component.literal(Integer.toString(v * 5)), v -> c.targetFps = v * 5),
			toggle("sky_shadows", c.skyShadows, v -> c.skyShadows = v),
			toggle("dynamic_lights", c.dynamicLights, v -> c.dynamicLights = v)
		);
		this.list.addHeader(Component.translatable(PREFIX + "header.look"));
		this.list.addSmall(
			percent("moonlight", 0, 400, c.moonlight, v -> c.moonlight = v),
			percent("minimum_light", 0, 1000, c.minimumLight, v -> c.minimumLight = v),
			percent("block_light", 50, 200, c.blockLight, v -> c.blockLight = v),
			percent("exposure", 50, 200, c.exposure, v -> c.exposure = v),
			percent("flicker", 0, 200, c.flicker, v -> c.flicker = v),
			toggle("eye_adaptation", c.eyeAdaptation, v -> c.eyeAdaptation = v),
			percent("night_color_loss", 0, 100, c.nightColorLoss, v -> c.nightColorLoss = v),
			percent("beam_haze", 0, 200, c.beamHaze, v -> c.beamHaze = v),
			number("sun_path_tilt", 0, 45, Math.round(c.sunPathTilt), v -> Component.literal(v + "\u00B0"), v -> c.sunPathTilt = v),
			toggle("flashlight_hud", c.flashlightHud, v -> c.flashlightHud = v)
		);
	}

	@Override
	protected void addTitle() {
		super.addTitle();
		if (LightingEngine.get().hasFailed()) {
			this.layout.setHeaderHeight(44);
			this.layout.addToHeader(
				new net.minecraft.client.gui.components.StringWidget(Component.translatable(PREFIX + "failed").withColor(0xFF7060), this.font),
				settings -> settings.alignVerticallyBottom().paddingBottom(4)
			);
		}
	}

	@Override
	protected void addFooter() {
		LinearLayout buttons = this.layout.addToFooter(LinearLayout.horizontal().spacing(8));
		// Render distance and the frame rate limit matter most for speed and heat but belong to vanilla's screen.
		buttons.addChild(Button.builder(
			Component.translatable(PREFIX + "video_settings"),
			button -> this.minecraft.setScreen(new VideoSettingsScreen(this, this.minecraft, this.options))
		).build());
		buttons.addChild(Button.builder(CommonComponents.GUI_DONE, button -> this.onClose()).build());
	}

	@Override
	public void removed() {
		super.removed();
		this.config.save();
	}

	private OptionInstance<Quality> quality() {
		return new OptionInstance<>(
			PREFIX + "quality",
			value -> Tooltip.create(Component.translatable(PREFIX + "quality." + name(value) + ".tooltip")),
			(caption, value) -> Component.translatable(PREFIX + "quality." + name(value)),
			new OptionInstance.Enum<>(Arrays.asList(Quality.values()), Codec.INT.xmap(i -> Quality.values()[i], Quality::ordinal)),
			this.config.quality,
			value -> this.config.quality = value
		);
	}

	private static String name(Quality quality) {
		return quality.name().toLowerCase(Locale.ROOT);
	}

	private static OptionInstance<Boolean> toggle(String name, boolean value, Consumer<Boolean> setter) {
		return OptionInstance.createBoolean(PREFIX + name, tooltip(name), value, setter);
	}

	private static OptionInstance<Integer> percent(String name, int min, int max, float value, Consumer<Float> setter) {
		return number(name, min / 5, max / 5, Math.round(value * 20.0F), v -> Component.literal(v * 5 + "%"), v -> setter.accept(v / 20.0F));
	}

	private static OptionInstance<Integer> number(String name, int min, int max, int value, java.util.function.IntFunction<Component> text, Consumer<Integer> setter) {
		return new OptionInstance<>(
			PREFIX + name, tooltip(name),
			(caption, v) -> Component.translatable("options.generic_value", caption, text.apply(v)),
			new OptionInstance.IntRange(min, max), Math.clamp(value, min, max), setter
		);
	}

	private static <T> OptionInstance.TooltipSupplier<T> tooltip(String name) {
		return OptionInstance.cachedConstantTooltip(Component.translatable(PREFIX + name + ".tooltip"));
	}
}
