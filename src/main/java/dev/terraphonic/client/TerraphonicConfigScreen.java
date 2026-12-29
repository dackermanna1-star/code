package dev.terraphonic.client;

import com.mojang.serialization.Codec;
import dev.terraphonic.Terraphonic;
import dev.terraphonic.config.TerraphonicConfig;
import dev.terraphonic.config.TerraphonicConfig.Detail;
import dev.terraphonic.config.TerraphonicConfig.Occlusion;
import dev.terraphonic.config.TerraphonicConfig.Reverb;
import net.minecraft.client.OptionInstance;
import net.minecraft.client.Options;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.options.OptionsSubScreen;
import net.minecraft.network.chat.Component;

import java.util.List;
import java.util.Locale;
import java.util.function.Consumer;

/** Every setting, in Minecraft's own options style. Changes are audible immediately. */
public final class TerraphonicConfigScreen extends OptionsSubScreen {
	private final TerraphonicConfig config = Terraphonic.config();
	private final Reverb initialReverb = config.reverbQuality;

	public TerraphonicConfigScreen(Screen parent, Options options) {
		super(parent, options, Component.translatable("terraphonic.title"));
	}

	@Override
	protected void addOptions() {
		list.addBig(toggle("enabled", config.enabled, v -> config.enabled = v));

		list.addHeader(Component.translatable("terraphonic.section.acoustics"));
		list.addSmall(
				choice("occlusionQuality", Occlusion.values(), config.occlusionQuality, v -> config.occlusionQuality = v),
				toggle("propagation", config.propagation, v -> config.propagation = v),
				choice("reverbQuality", Reverb.values(), config.reverbQuality, v -> config.reverbQuality = v),
				percent("reverbStrength", config.reverbStrength, 150, v -> config.reverbStrength = v));
		list.addBig(options.directionalAudio());

		list.addHeader(Component.translatable("terraphonic.section.environment"));
		list.addSmall(
				choice("environmentalDetail", Detail.values(), config.environmentalDetail, v -> config.environmentalDetail = v),
				percent("soundDensity", config.soundDensity, 200, v -> config.soundDensity = v),
				percent("windVolume", config.windVolume, 150, v -> config.windVolume = v),
				percent("rainVolume", config.rainVolume, 150, v -> config.rainVolume = v),
				percent("thunderVolume", config.thunderVolume, 150, v -> config.thunderVolume = v),
				percent("waterVolume", config.waterVolume, 150, v -> config.waterVolume = v),
				percent("fireVolume", config.fireVolume, 150, v -> config.fireVolume = v),
				percent("wildlifeVolume", config.wildlifeVolume, 150, v -> config.wildlifeVolume = v),
				percent("insectVolume", config.insectVolume, 150, v -> config.insectVolume = v),
				percent("caveVolume", config.caveVolume, 150, v -> config.caveVolume = v),
				percent("structureVolume", config.structureVolume, 150, v -> config.structureVolume = v));

		list.addHeader(Component.translatable("terraphonic.section.interaction"));
		list.addSmall(
				percent("footstepVolume", config.footstepVolume, 150, v -> config.footstepVolume = v),
				percent("blockVolume", config.blockVolume, 150, v -> config.blockVolume = v),
				percent("gearVolume", config.gearVolume, 150, v -> config.gearVolume = v));

		list.addHeader(Component.translatable("terraphonic.section.behaviour"));
		list.addSmall(
				delay(),
				toggle("wildlifeReacts", config.wildlifeReacts, v -> config.wildlifeReacts = v),
				toggle("blastDeafening", config.blastDeafening, v -> config.blastDeafening = v),
				toggle("vanillaCaveSounds", config.vanillaCaveSounds, v -> config.vanillaCaveSounds = v),
				toggle("debugOverlay", config.debugOverlay, v -> config.debugOverlay = v));
	}

	@Override
	public void removed() {
		super.removed();
		config.save();
		if (config.reverbQuality != initialReverb) {
			minecraft.getSoundManager().reload(); // effect slots are allocated with the device
		}
	}

	private static OptionInstance<Boolean> toggle(String key, boolean value, Consumer<Boolean> set) {
		return OptionInstance.createBoolean(name(key), tooltip(key), value, set);
	}

	private static OptionInstance<Integer> percent(String key, float value, int max, Consumer<Float> set) {
		return new OptionInstance<>(name(key), tooltip(key),
				(caption, v) -> v == 0 ? Component.translatable("options.generic_value", caption, Component.translatable("options.off")) : Component.translatable("options.percent_value", caption, v),
				new OptionInstance.IntRange(0, max), Math.clamp(Math.round(value * 100), 0, max), v -> set.accept(v / 100f));
	}

	private OptionInstance<Integer> delay() {
		return new OptionInstance<>(name("soundDelay"), tooltip("soundDelay"),
				(caption, v) -> Component.translatable("options.generic_value", caption, Component.translatable("terraphonic.delay", String.format(Locale.ROOT, "%.1f", v / 10f))),
				new OptionInstance.IntRange(0, 60), Math.round(config.soundDelay * 10), v -> config.soundDelay = v / 10f);
	}

	private static <E extends Enum<E>> OptionInstance<E> choice(String key, E[] values, E value, Consumer<E> set) {
		Codec<E> codec = Codec.INT.xmap(i -> values[i], Enum::ordinal); // required by the widget, never used for storage
		return new OptionInstance<>(name(key), tooltip(key), (caption, v) -> Component.translatable("terraphonic.level." + v.name().toLowerCase(Locale.ROOT)),
				new OptionInstance.Enum<>(List.of(values), codec), value, set);
	}

	private static String name(String key) {
		return "terraphonic.option." + key;
	}

	private static <T> OptionInstance.TooltipSupplier<T> tooltip(String key) {
		return OptionInstance.cachedConstantTooltip(Component.translatable("terraphonic.option." + key + ".tooltip"));
	}
}
