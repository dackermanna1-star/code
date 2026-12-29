package dev.stratus.client.config;

import dev.stratus.client.StratusClient;
import com.mojang.serialization.Codec;
import net.minecraft.client.Minecraft;
import net.minecraft.client.OptionInstance;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.Tooltip;
import net.minecraft.client.gui.layouts.LinearLayout;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.options.OptionsSubScreen;
import net.minecraft.network.chat.CommonComponents;
import net.minecraft.network.chat.Component;
import org.jspecify.annotations.Nullable;

import java.util.Arrays;
import java.util.function.Function;
import java.util.function.IntFunction;

/** Settings screen built from the vanilla option widgets, so keyboard navigation and narration work out of the box. */
public final class StratusOptionsScreen extends OptionsSubScreen {
	private static final Component TITLE = Component.translatable("stratus.options.title");

	public StratusOptionsScreen(@Nullable Screen parent) {
		super(parent, Minecraft.getInstance().options, TITLE);
	}

	@Override
	protected void addOptions() {
		StratusConfig c = StratusConfig.get();
		if (!StratusClient.get().ownsTerrainShader()) {
			this.header("terrainOff");
		}

		this.list.addSmall(
				toggle("enabled", c.enabled, value -> c.enabled = value),
				choice("preset", QualityPreset.values(), c.preset, QualityPreset::translationKey, value -> {
					if (value != c.preset) {
						c.applyPreset(value);
						this.refresh();
					}
				}));

		this.header("weather");
		this.list.addSmall(
				percent("precipitationDensity", 200, c.precipitationDensity, value -> this.custom(() -> c.precipitationDensity = value)),
				toggle("splashes", c.splashes, value -> this.custom(() -> c.splashes = value)),
				percent("windStrength", 200, c.windStrength, value -> c.windStrength = value),
				range("transitionSeconds", 5, 300, c.transitionSeconds, value -> Component.translatable("stratus.options.seconds", value), value -> c.transitionSeconds = value),
				toggle("localizedWeather", c.localizedWeather, value -> c.localizedWeather = value));

		this.header("atmosphere");
		this.list.addSmall(
				choice("fogQuality", StratusConfig.FogQuality.values(), c.fogQuality, StratusConfig.FogQuality::translationKey, value -> this.custom(() -> c.fogQuality = value)),
				percent("fogDensity", 200, c.fogDensity, value -> c.fogDensity = value),
				choice("clouds", StratusConfig.CloudMode.values(), c.clouds, StratusConfig.CloudMode::translationKey, value -> this.custom(() -> c.clouds = value)),
				toggle("lightShafts", c.lightShafts, value -> this.custom(() -> c.lightShafts = value)));

		this.header("vegetation");
		this.list.addSmall(
				percent("vegetationMotion", 200, c.vegetationMotion, value -> c.vegetationMotion = value),
				range("vegetationDistance", 1, 16, c.vegetationDistance / 16, value -> Component.translatable("options.chunks", value),
						value -> this.custom(() -> c.vegetationDistance = value * 16)),
				toggle("waterMotion", c.waterMotion, value -> c.waterMotion = value));

		this.header("surfaces");
		this.list.addSmall(
				toggle("wetSurfaces", c.wetSurfaces, value -> c.wetSurfaces = value),
				percent("puddleAmount", 150, c.puddleAmount, value -> c.puddleAmount = value),
				choice("reflections", StratusConfig.ReflectionMode.values(), c.reflections, StratusConfig.ReflectionMode::translationKey,
						value -> this.custom(() -> c.reflections = value)),
				toggle("snowDusting", c.snowDusting, value -> c.snowDusting = value),
				range("effectDistance", 2, 7, c.effectDistance / 16, value -> Component.translatable("options.chunks", value),
						value -> this.custom(() -> c.effectDistance = value * 16)));

		this.header("details");
		this.list.addSmall(
				percent("detailDensity", 200, c.detailDensity, value -> this.custom(() -> c.detailDensity = value)),
				toggle("windParticles", c.windParticles, value -> c.windParticles = value),
				toggle("drips", c.drips, value -> c.drips = value),
				toggle("footprints", c.footprints, value -> c.footprints = value));

		this.header("lightning");
		this.list.addSmall(
				toggle("lightning", c.lightning, value -> c.lightning = value),
				percent("lightningFlash", 100, c.lightningFlash, value -> c.lightningFlash = value),
				toggle("delayedThunder", c.delayedThunder, value -> c.delayedThunder = value),
				percent("soundscapeVolume", 100, c.soundscapeVolume, value -> c.soundscapeVolume = value));

		this.header("performance");
		this.list.addSmall(
				toggle("adaptiveQuality", c.adaptiveQuality, value -> c.adaptiveQuality = value),
				range("targetFps", 3, 24, c.targetFps / 10, value -> Component.translatable("options.framerate", value * 10), value -> c.targetFps = value * 10));
	}

	private void header(String name) {
		this.list.addHeader(Component.translatable("stratus.options.header." + name));
	}

	@Override
	protected void addFooter() {
		LinearLayout footer = this.layout.addToFooter(LinearLayout.horizontal().spacing(8));
		footer.addChild(Button.builder(Component.translatable("stratus.options.reset"), button -> {
			StratusConfig.resetToDefaults();
			this.refresh();
		}).tooltip(Tooltip.create(Component.translatable("stratus.options.reset.tooltip"))).width(150).build());
		footer.addChild(Button.builder(CommonComponents.GUI_DONE, button -> this.onClose()).width(150).build());
	}

	/** Applies a change to a setting that is covered by the presets. */
	private void custom(Runnable change) {
		change.run();
		StratusConfig.get().preset = QualityPreset.CUSTOM;
	}

	/** Rebuilds the widgets so they show values that were changed by a preset or a reset. */
	private void refresh() {
		double scroll = this.list == null ? 0.0 : this.list.scrollAmount();
		this.rebuildWidgets();
		if (this.list != null) {
			this.list.setScrollAmount(scroll);
		}
	}

	@Override
	public void removed() {
		StratusConfig.get().save();
	}

	private static String key(String name) {
		return "stratus.options." + name;
	}

	private static <T> OptionInstance.TooltipSupplier<T> tooltip(String name) {
		return OptionInstance.cachedConstantTooltip(Component.translatable(key(name) + ".tooltip"));
	}

	private static OptionInstance<Boolean> toggle(String name, boolean value, java.util.function.Consumer<Boolean> setter) {
		return OptionInstance.createBoolean(key(name), tooltip(name), value, setter);
	}

	private static OptionInstance<Integer> range(String name, int min, int max, int value, IntFunction<Component> format, java.util.function.IntConsumer setter) {
		return new OptionInstance<>(key(name), tooltip(name), (caption, v) -> net.minecraft.client.Options.genericValueLabel(caption, format.apply(v)),
				new OptionInstance.IntRange(min, max), Math.clamp(value, min, max), setter::accept);
	}

	private static OptionInstance<Integer> percent(String name, int max, float value, FloatSetter setter) {
		return range(name, 0, max, Math.round(value * 100.0F), v -> v == 0 ? CommonComponents.OPTION_OFF : Component.literal(v + "%"), v -> setter.set(v / 100.0F));
	}

	private static <E extends Enum<E>> OptionInstance<E> choice(String name, E[] values, E value, Function<E, String> label, java.util.function.Consumer<E> setter) {
		Codec<E> codec = Codec.INT.xmap(index -> values[index], Enum::ordinal);
		return new OptionInstance<>(key(name), tooltip(name), (caption, v) -> Component.translatable(label.apply(v)), new OptionInstance.Enum<>(Arrays.asList(values), codec),
				value, setter);
	}

	@FunctionalInterface
	private interface FloatSetter {
		void set(float value);
	}
}
