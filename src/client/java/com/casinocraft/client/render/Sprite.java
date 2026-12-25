package com.casinocraft.client.render;

/** Rectangle of a texture in normalised coordinates, {@code (s0, t0)} being its top left corner. */
public record Sprite(float s0, float t0, float s1, float t1) {
	public static final Sprite FULL = new Sprite(0, 0, 1, 1);

	/** @param size edge length of the square texture in pixels */
	static Sprite of(int x, int y, int width, int height, int size) {
		return new Sprite((float) x / size, (float) y / size, (float) (x + width) / size, (float) (y + height) / size);
	}

	float s(double fraction) {
		return (float) (this.s0 + (this.s1 - this.s0) * fraction);
	}

	float t(double fraction) {
		return (float) (this.t0 + (this.t1 - this.t0) * fraction);
	}

	Sprite part(double left, double top, double right, double bottom) {
		return new Sprite(this.s(left), this.t(top), this.s(right), this.t(bottom));
	}
}
