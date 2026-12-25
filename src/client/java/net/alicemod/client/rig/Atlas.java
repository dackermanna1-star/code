package net.alicemod.client.rig;

/**
 * Pixel regions of {@code textures/entity/alice.png}. The painter in {@code tools/paint_textures.py}
 * uses the same numbers.
 */
public final class Atlas {
	public static final float SIZE = 512.0f;
	/** Texels per model unit for all box nets. */
	public static final float DENSITY = 8.0f;

	public static final Net HEAD = new Net(0, 0, 8, 8);
	public static final Net TORSO = new Net(0, 64, 8, 4);
	public static final Net ARM = new Net(192, 64, 3, 3);
	public static final Net LEG = new Net(288, 64, 4, 4);
	public static final Net SKIRT = new Net(256, 0, 8, 5);
	public static final Net BOOT = new Net(128, 240, 4, 4);
	public static final Net FOOT = new Net(128, 312, 4, 6);
	public static final Net SLEEVE = new Net(272, 240, 4, 4);
	public static final Net NECKERCHIEF = new Net(296, 304, 6, 4);
	public static final Net BELT = new Net(272, 344, 8, 5);
	public static final Net HAIR_CAP = new Net(128, 176, 4, 4);
	public static final Net SKIN = new Net(416, 64, 1, 1);
	public static final Net GLOVE = new Net(448, 64, 1, 1);
	public static final Net LEATHER = new Net(480, 64, 1, 1);
	public static final Net GOLD = new Net(416, 144, 1, 1);
	public static final Net GEM = new Net(448, 144, 1, 1);
	public static final Net RIBBON = new Net(480, 144, 1, 1);

	public static final Rect HAIR = new Rect(0, 176, 128, 192);
	public static final Rect IRIS = new Rect(416, 96, 32, 32);
	public static final Rect PUPIL = new Rect(448, 96, 16, 16);
	public static final Rect WHITE = new Rect(482, 98, 4, 4);
	public static final Rect DAISY = new Rect(464, 112, 16, 16);

	private Atlas() {
	}

	/** Unwrapped box: right side, front, left side, back, laid out left to right. Sizes in units. */
	public record Net(int x, int y, float width, float depth) {
	}

	public record Rect(int x, int y, int width, int height) {
		public float u(float t) {
			return (this.x + t * this.width) / SIZE;
		}

		public float v(float t) {
			return (this.y + t * this.height) / SIZE;
		}
	}
}
