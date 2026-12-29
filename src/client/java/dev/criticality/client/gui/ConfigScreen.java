package dev.criticality.client.gui;

import com.mojang.serialization.Codec;
import dev.criticality.client.config.ClientConfig;
import dev.criticality.client.config.QualityPreset;
import java.util.List;
import java.util.Locale;
import java.util.function.Consumer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.OptionInstance;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.layouts.LinearLayout;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.options.OptionsSubScreen;
import net.minecraft.network.chat.CommonComponents;
import net.minecraft.network.chat.Component;

/** All client options, built from the same widgets as Minecraft's own option screens. Changes are visible immediately. */
public final class ConfigScreen extends OptionsSubScreen {
	private static final String PREFIX = "options.criticality.";
	private ClientConfig config = ClientConfig.get();

	public ConfigScreen(Screen parent) {
		super(parent, Minecraft.getInstance().options, Component.translatable(PREFIX + "title"));
	}

	@Override
	protected void addOptions() {
		header("quality");
		list.addBig(new OptionInstance<>(PREFIX + "quality", tooltip("quality"), (caption, v) -> Component.translatable(PREFIX + "quality." + v.name().toLowerCase(Locale.ROOT)),
				new OptionInstance.Enum<>(List.of(QualityPreset.Level.values()), Codec.STRING.xmap(QualityPreset.Level::valueOf, Enum::name)), config.quality, v -> config.quality = v));
		list.addSmall(
				toggle("adaptive", config.adaptiveQuality, v -> config.adaptiveQuality = v),
				integer("target_fps", config.targetFps, 20, 240, 1, "fps", v -> config.targetFps = v),
				percent("resolution", config.resolutionScale, 50, 200, v -> config.resolutionScale = v),
				integer("distance", config.renderDistance, 300, 12_000, 100, "blocks", v -> config.renderDistance = v));
		header("clouds");
		list.addSmall(
				toggle("mushroom_clouds", config.mushroomClouds, v -> config.mushroomClouds = v),
				percent("cloud_detail", config.cloudDetail, 0, 200, v -> config.cloudDetail = v),
				percent("smoke_density", config.smokeDensity, 25, 200, v -> config.smokeDensity = v),
				toggle("fire_smoke", config.fireSmoke, v -> config.fireSmoke = v));
		header("particles");
		list.addSmall(
				percent("particle_density", config.particleDensity, 0, 200, v -> config.particleDensity = v),
				toggle("debris", config.debris, v -> config.debris = v),
				toggle("ash", config.fallingAsh, v -> config.fallingAsh = v));
		header("effects");
		list.addSmall(
				percent("flash", config.flashIntensity, 0, 150, v -> config.flashIntensity = v),
				toggle("reduced_flashing", config.reducedFlashing, v -> config.reducedFlashing = v),
				percent("terrain_light", config.terrainLight, 0, 200, v -> config.terrainLight = v),
				percent("bloom", config.bloom, 0, 200, v -> config.bloom = v),
				percent("distortion", config.distortion, 0, 200, v -> config.distortion = v),
				percent("shake", config.cameraShake, 0, 200, v -> config.cameraShake = v));
		header("sound");
		list.addSmall(
				percent("volume_blast", config.volumeBlast, 0, 100, v -> config.volumeBlast = v),
				percent("volume_shock", config.volumeShock, 0, 100, v -> config.volumeShock = v),
				percent("volume_rumble", config.volumeRumble, 0, 100, v -> config.volumeRumble = v),
				percent("volume_debris", config.volumeDebris, 0, 100, v -> config.volumeDebris = v),
				percent("volume_ambience", config.volumeAmbience, 0, 100, v -> config.volumeAmbience = v),
				toggle("tinnitus", config.tinnitus, v -> config.tinnitus = v));
	}

	@Override
	protected void addFooter() {
		LinearLayout footer = layout.addToFooter(LinearLayout.horizontal().spacing(8));
		footer.addChild(Button.builder(Component.translatable(PREFIX + "reset"), b -> {
			config = ClientConfig.reset();
			// Rebuilt because the widgets hold copies of the old values.
			minecraft.setScreen(new ConfigScreen(lastScreen));
		}).build());
		footer.addChild(Button.builder(CommonComponents.GUI_DONE, b -> onClose()).build());
	}

	@Override
	public void removed() {
		config.save();
	}

	private void header(String key) {
		list.addHeader(Component.translatable(PREFIX + "section." + key));
	}

	private static <T> OptionInstance.TooltipSupplier<T> tooltip(String key) {
		return OptionInstance.cachedConstantTooltip(Component.translatable(PREFIX + key + ".tooltip"));
	}

	private static OptionInstance<Boolean> toggle(String key, boolean value, Consumer<Boolean> setter) {
		return OptionInstance.createBoolean(PREFIX + key, tooltip(key), value, setter);
	}

	private static OptionInstance<Integer> percent(String key, float value, int min, int max, Consumer<Float> setter) {
		return new OptionInstance<>(PREFIX + key, tooltip(key),
				(caption, v) -> v == 0 ? CommonComponents.optionStatus(caption, false) : Component.translatable("options.percent_value", caption, v),
				new OptionInstance.IntRange(min, max), Math.clamp(Math.round(value * 100.0F), min, max), v -> setter.accept(v / 100.0F));
	}

	private static OptionInstance<Integer> integer(String key, int value, int min, int max, int step, String unit, Consumer<Integer> setter) {
		return new OptionInstance<>(PREFIX + key, tooltip(key),
				(caption, v) -> Component.translatable("options.generic_value", caption, Component.translatable(PREFIX + "unit." + unit, v * step)),
				new OptionInstance.IntRange(min / step, max / step), Math.clamp(value / step, min / step, max / step), v -> setter.accept(v * step));
	}
}
