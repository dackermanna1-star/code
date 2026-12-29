package dev.criticality.destruction;

/**
 * Terrain shielding. Columns are visited from the centre outwards, so remembering the steepest slope seen in each
 * direction is enough to know whether a column lies in the shadow of a hill. Constant time per column, instead of one
 * ray per block.
 */
final class ThermalHorizon {
	private static final int SECTORS = 720;
	private final float[] slopes = new float[SECTORS];

	ThermalHorizon() {
		java.util.Arrays.fill(slopes, Float.NEGATIVE_INFINITY);
	}

	/**
	 * Registers a column and returns how far below the horizon it sits: 0 in plain view of the burst, larger the deeper
	 * it is in shadow.
	 */
	float shadow(double dx, double dz, double distance, double heightAboveBurst) {
		if (distance < 2.0) {
			return 0.0F;
		}
		int sector = (int) ((Math.atan2(dz, dx) / (Math.PI * 2.0) + 0.5) * SECTORS) % SECTORS;
		float slope = (float) (heightAboveBurst / distance);
		float horizon = slopes[sector];
		if (slope >= horizon) {
			slopes[sector] = slope;
			return 0.0F;
		}
		return horizon - slope;
	}
}
