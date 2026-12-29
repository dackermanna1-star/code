package dev.terraphonic.sound;

/** A wide, non-directional layer that carries its own muffling instead of being traced through the world. */
public interface HeadRelative {
	float filterGain();

	float filterGainHf();
}
