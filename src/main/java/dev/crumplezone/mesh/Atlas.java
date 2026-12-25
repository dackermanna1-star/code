package dev.crumplezone.mesh;

/** Layout of textures/entity/car.png, in fractions of its 1024-pixel sides. */
public final class Atlas {
	public static final double[][] HEADLIGHT = new double[5][];
	public static final double[][] TAILLIGHT = new double[5][];
	public static final double[][] PLATE = new double[5][];
	public static final double[] HONEYCOMB = rect(0, 640, 256, 128);
	public static final double[] SLATS = rect(256, 640, 256, 128);
	public static final double[] TRUCK_GRILLE = rect(512, 640, 256, 128);
	public static final double[] TYRE = rect(768, 0, 64, 256);
	public static final double[] TYRE_OFFROAD = rect(832, 0, 64, 256);
	public static final double[] GAUGES = rect(0, 896, 256, 128);
	public static final double[] SCREEN = rect(256, 896, 256, 128);
	public static final double[] WHITE = rect(904, 8, 8, 8);
	public static final double[] CRACKS = rect(512, 768, 256, 256);

	static {
		for (int i = 0; i < 5; i++) {
			HEADLIGHT[i] = rect(0, i * 128, 256, 128);
			TAILLIGHT[i] = rect(256, i * 128, 256, 128);
			PLATE[i] = rect(512, i * 64, 256, 64);
		}
	}

	private Atlas() {
	}

	private static double[] rect(int x, int y, int w, int h) {
		// Half a texel in from the edge, so filtering never picks up the neighbouring picture.
		return new double[] {(x + 0.5) / 1024, (y + 0.5) / 1024, (x + w - 0.5) / 1024, (y + h - 0.5) / 1024};
	}
}
