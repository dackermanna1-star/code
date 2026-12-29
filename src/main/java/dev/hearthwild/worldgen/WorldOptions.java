package dev.hearthwild.worldgen;

import dev.hearthwild.HearthwildConfig;
import dev.hearthwild.landscape.Settings;

/** Settings that a newly created world records; existing worlds keep the ones they were created with. */
final class WorldOptions {
	private WorldOptions() {
	}

	static Settings current() {
		HearthwildConfig c = HearthwildConfig.get();
		return new Settings(c.structureDensity, c.vegetationDensity, c.detailDensity, c.roads);
	}
}
