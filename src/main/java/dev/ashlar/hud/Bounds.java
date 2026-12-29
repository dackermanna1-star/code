package dev.ashlar.hud;

/** Where a HUD part ends up on screen. One reusable instance exists per part, so layout allocates nothing. */
public final class Bounds {
	public float x;
	public float y;
	/** Size before scaling. */
	public float width;
	public float height;
	public float scale = 1.0F;

	Bounds set(float x, float y, float width, float height, float scale) {
		this.x = x;
		this.y = y;
		this.width = width;
		this.height = height;
		this.scale = scale;
		return this;
	}

	public float right() {
		return this.x + this.width * this.scale;
	}

	public float bottom() {
		return this.y + this.height * this.scale;
	}

	public float centerX() {
		return this.x + this.width * this.scale / 2.0F;
	}

	public float centerY() {
		return this.y + this.height * this.scale / 2.0F;
	}

	public boolean contains(double px, double py) {
		return px >= this.x && px < this.right() && py >= this.y && py < this.bottom();
	}
}
