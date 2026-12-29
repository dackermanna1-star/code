package dev.hearthwild.landscape;

/**
 * World-shaping options. They are stored with the world, so changing the config later never causes seams in
 * terrain that already exists.
 */
public record Settings(double structureDensity, double vegetationDensity, double detailDensity, boolean roads) {
	public static final Settings DEFAULT = new Settings(1.0, 1.0, 1.0, true);
}
