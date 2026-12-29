package dev.terraphonic.acoustics;

/**
 * Acoustic behaviour of a block, in two bands: "low" (around 250 Hz) and "high" (around 5 kHz, the
 * reference frequency of OpenAL's low-pass filters).
 *
 * <p>Absorption is the fraction of energy lost per reflection. Transmission loss is in dB per metre
 * of material crossed; the values are deliberately gentler than real masonry (a true metre of stone
 * would simply be silent) so that a sound one wall away stays faintly present, which is what the ear
 * expects in a world made of one-metre blocks.
 */
public enum Material {
	AIR(0.00f, 0.00f, 0.0f, 0.0f),
	FOLIAGE(0.12f, 0.45f, 0.5f, 1.8f),
	WOOD(0.12f, 0.14f, 7.0f, 17.0f),
	STONE(0.045f, 0.08f, 13.0f, 32.0f),
	SOIL(0.24f, 0.55f, 12.0f, 28.0f),
	SAND(0.20f, 0.50f, 11.0f, 27.0f),
	SNOW(0.45f, 0.85f, 4.0f, 14.0f),
	CLOTH(0.25f, 0.75f, 5.0f, 16.0f),
	METAL(0.04f, 0.05f, 11.0f, 27.0f),
	GLASS(0.10f, 0.04f, 6.0f, 12.0f),
	ICE(0.03f, 0.05f, 10.0f, 22.0f),
	WATER(0.02f, 0.03f, 6.0f, 22.0f),
	LAVA(0.10f, 0.20f, 9.0f, 26.0f);

	private static final Material[] VALUES = values();

	public final float absorptionLow;
	public final float absorptionHigh;
	public final float lossLow;
	public final float lossHigh;

	Material(float absorptionLow, float absorptionHigh, float lossLow, float lossHigh) {
		this.absorptionLow = absorptionLow;
		this.absorptionHigh = absorptionHigh;
		this.lossLow = lossLow;
		this.lossHigh = lossHigh;
	}

	public static Material byId(int id) {
		return VALUES[id];
	}

	/** Leaves and plants let sound (and air) through; everything else that fills its cell does not. */
	public boolean isPorous() {
		return this == AIR || this == FOLIAGE;
	}
}
