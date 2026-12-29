package dev.terraphonic.sound;

import dev.terraphonic.config.TerraphonicConfig;
import net.minecraft.sounds.SoundSource;

import java.util.function.ToDoubleFunction;

/** User-facing volume groups, each riding on one of Minecraft's own sliders. */
public enum Category {
	WIND(SoundSource.WEATHER, c -> c.windVolume),
	RAIN(SoundSource.WEATHER, c -> c.rainVolume),
	THUNDER(SoundSource.WEATHER, c -> c.thunderVolume),
	WATER(SoundSource.BLOCKS, c -> c.waterVolume),
	FIRE(SoundSource.BLOCKS, c -> c.fireVolume),
	WILDLIFE(SoundSource.AMBIENT, c -> c.wildlifeVolume),
	INSECTS(SoundSource.AMBIENT, c -> c.insectVolume),
	CAVE(SoundSource.AMBIENT, c -> c.caveVolume),
	STRUCTURE(SoundSource.AMBIENT, c -> c.structureVolume),
	FOOTSTEPS(SoundSource.PLAYERS, c -> c.footstepVolume),
	BLOCKS(SoundSource.BLOCKS, c -> c.blockVolume),
	GEAR(SoundSource.PLAYERS, c -> c.gearVolume);

	public final SoundSource source;
	private final ToDoubleFunction<TerraphonicConfig> volume;

	Category(SoundSource source, ToDoubleFunction<TerraphonicConfig> volume) {
		this.source = source;
		this.volume = volume;
	}

	public float volume(TerraphonicConfig config) {
		return config.enabled ? (float) volume.applyAsDouble(config) : 0;
	}
}
