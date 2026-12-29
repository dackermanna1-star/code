package dev.hearthwild.landscape;

/**
 * A building lot. {@code x0..x1, z0..z1} are inclusive world coordinates, {@code y} is the first empty block above
 * the prepared ground, and {@code facing} is the side the entrance looks towards (0 = north, 1 = east, 2 = south, 3 = west).
 */
public record Plot(Use use, int x0, int z0, int x1, int z1, int y, int facing, long seed) {
	public enum Use {
		HOUSE, COTTAGE, INN, SMITHY, CHAPEL, SHOP, BARN, WINDMILL, FIELD, GARDEN, SQUARE, CAMPUS
	}

	public int width() {
		return this.x1 - this.x0 + 1;
	}

	public int depth() {
		return this.z1 - this.z0 + 1;
	}

	/** Extent along the frontage. */
	public int across() {
		return (this.facing & 1) == 0 ? this.width() : this.depth();
	}

	/** Extent from front to back. */
	public int deep() {
		return (this.facing & 1) == 0 ? this.depth() : this.width();
	}

	/** Chebyshev distance from the lot, 0 inside. */
	public double distance(double x, double z) {
		double dx = Math.max(Math.max(this.x0 - x, x - this.x1 - 1), 0);
		double dz = Math.max(Math.max(this.z0 - z, z - this.z1 - 1), 0);
		return Math.max(dx, dz);
	}

	boolean overlaps(int ax0, int az0, int ax1, int az1, int gap) {
		return ax0 - gap <= this.x1 && ax1 + gap >= this.x0 && az0 - gap <= this.z1 && az1 + gap >= this.z0;
	}
}
