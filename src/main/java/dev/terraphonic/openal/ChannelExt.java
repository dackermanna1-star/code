package dev.terraphonic.openal;

/** Added to {@link com.mojang.blaze3d.audio.Channel} by mixin. Sound thread only. */
public interface ChannelExt {
	int terraphonic$source();

	/** Offsets every position the game sets, moving the source to where it is heard from. */
	void terraphonic$setShift(float x, float y, float z);

	/** Fraction (0..1) of the buffer to skip when playback starts, so equal loops do not run in phase. */
	void terraphonic$setStartFraction(float fraction);
}
