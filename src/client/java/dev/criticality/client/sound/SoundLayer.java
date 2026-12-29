package dev.criticality.client.sound;

import dev.criticality.client.config.ClientConfig;

/** Volume categories in the options of the mod. They multiply with Minecraft's own sliders. */
public enum SoundLayer {
	BLAST,
	SHOCK,
	RUMBLE,
	DEBRIS,
	AMBIENCE;

	public float volume(ClientConfig config) {
		return switch (this) {
			case BLAST -> config.volumeBlast;
			case SHOCK -> config.volumeShock;
			case RUMBLE -> config.volumeRumble;
			case DEBRIS -> config.volumeDebris;
			case AMBIENCE -> config.volumeAmbience;
		};
	}
}
