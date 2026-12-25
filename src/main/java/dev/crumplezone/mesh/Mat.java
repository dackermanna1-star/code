package dev.crumplezone.mesh;

/** Surface finishes. The ordinal is what the car shader switches on. */
public enum Mat {
	PAINT(0xffffff, false), GLASS(0x10161a, false), CHROME(0xd8dce0, false), TRIM(0x17181a, false), RUBBER(0x1a1a1b, true), ALLOY(0xa9adb3, false),
	HEADLIGHT(0xffffff, true), TAILLIGHT(0xffffff, true), INDICATOR(0xd07a18, false), REVERSE(0xe0e0e0, false), CLOTH(0x2a2b2f, false),
	GRILLE(0xffffff, true), PLATE(0xffffff, true), UNDERBODY(0x141415, false), METAL(0x6d7074, false), GAUGE(0xffffff, true), LEATHER(0x35281f, false),
	DISC(0x8b8d90, false), CALIPER(0xb01818, false), CARBON(0x222326, false);

	public static final Mat[] VALUES = values();

	/** Base colour as packed RGB; painted parts multiply it with the car's colour. */
	public final int rgb;
	/** Whether texture coordinates point into the car atlas; other finishes get coordinates in metres. */
	public final boolean textured;

	Mat(int rgb, boolean textured) {
		this.rgb = rgb;
		this.textured = textured;
	}
}
