package dev.terraphonic.ambience;

/** One phenomenon of the living world. Ticked on the client thread while in a level. */
public interface SoundscapeSystem {
	void tick(Surroundings world);

	/** Drop all state: the level changed, the engine restarted or the mod was switched off. */
	void reset();
}
