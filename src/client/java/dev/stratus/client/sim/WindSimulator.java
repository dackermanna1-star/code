package dev.stratus.client.sim;

import dev.stratus.client.config.StratusConfig;
import net.minecraft.util.Mth;

/**
 * Wind at the player's location.
 *
 * <p>The mean wind follows slow noise driven by the shared game time, so its direction is the same for everybody on a
 * server. Gust fronts are a spatial noise pattern that drifts downwind at roughly the wind speed; the vegetation
 * shader, the particles and the audio all sample that same pattern, which is what makes a gust visibly run through a
 * forest instead of every tree moving in sync.
 */
public final class WindSimulator {
	/** World coordinates are handed to shaders modulo this size; all noise scales divide it evenly. */
	public static final double WRAP = 4096.0;
	/** Edge length in blocks of one repetition of the gust pattern. */
	public static final double GUST_TILE = 256.0;

	private float speed;
	private float gustiness;
	private float dirX = 1.0F;
	private float dirZ;
	private double gustOffsetX;
	private double gustOffsetZ;
	private double prevGustOffsetX;
	private double prevGustOffsetZ;
	private double cloudOffsetX;
	private double cloudOffsetZ;
	private double prevCloudOffsetX;
	private double prevCloudOffsetZ;

	void reset(long gameTime) {
		// Start from a position derived from the shared clock so that all clients see roughly the same cells.
		this.cloudOffsetX = this.prevCloudOffsetX = wrap(gameTime * 0.15);
		this.cloudOffsetZ = this.prevCloudOffsetZ = wrap(gameTime * 0.06);
		this.gustOffsetX = this.prevGustOffsetX = 0.0;
		this.gustOffsetZ = this.prevGustOffsetZ = 0.0;
		this.update(gameTime, 0.0F, 0.0F, 0.0F, 64.0, true);
	}

	void tick(long gameTime, float build, float front, float storm, double altitude) {
		this.update(gameTime, build, front, storm, altitude, false);
		this.prevGustOffsetX = this.gustOffsetX;
		this.prevGustOffsetZ = this.gustOffsetZ;
		this.prevCloudOffsetX = this.cloudOffsetX;
		this.prevCloudOffsetZ = this.cloudOffsetZ;
		// Gust fronts travel a little slower than the wind inside them; clouds ride the stronger wind aloft.
		double gustStep = (1.5 + this.speed * 0.8) * 0.05;
		double cloudStep = (2.0 + this.speed * 0.9) * 0.05;
		this.gustOffsetX += this.dirX * gustStep;
		this.gustOffsetZ += this.dirZ * gustStep;
		this.cloudOffsetX += this.dirX * cloudStep;
		this.cloudOffsetZ += this.dirZ * cloudStep;
	}

	private void update(long gameTime, float build, float front, float storm, double altitude, boolean snap) {
		double seconds = gameTime * 0.05;
		float calmToBreezy = NoiseField.broad(seconds / 5200.0, 0.137);
		float base = 1.2F + 3.6F * calmToBreezy + 2.2F * build + 2.8F * front + 6.0F * storm;
		// Squalls: minute-scale surges that only matter in bad weather.
		float squall = NoiseField.broad(seconds / 640.0, 0.611);
		base *= 1.0F + (squall - 0.4F) * 0.7F * Math.max(front, storm);
		base *= 1.0F + 0.7F * Mth.clamp((float) (altitude - 70.0) / 130.0F, 0.0F, 1.0F);
		float target = base * StratusConfig.get().windStrength;

		double angle = 2.2 * Math.PI * NoiseField.broad(seconds / 24000.0, 0.371)
				+ 0.9 * (NoiseField.broad(seconds / 1500.0, 0.823) - 0.5) * (1.0 + storm);
		float targetX = (float) Math.cos(angle);
		float targetZ = (float) Math.sin(angle);
		float targetGust = Mth.clamp(0.45F + 0.2F * front + 0.35F * storm, 0.0F, 1.0F);

		float rate = snap ? 1.0F : 0.02F;
		this.speed = Mth.lerp(rate, this.speed, target);
		this.gustiness = Mth.lerp(rate, this.gustiness, targetGust);
		float x = Mth.lerp(rate, this.dirX, targetX);
		float z = Mth.lerp(rate, this.dirZ, targetZ);
		float length = Mth.sqrt(x * x + z * z);
		if (length > 1.0E-3F) {
			this.dirX = x / length;
			this.dirZ = z / length;
		}
	}

	/** Wind speed in blocks per second at a world position, including the gust currently passing over it. */
	public float speedAt(double x, double z) {
		float gust = NoiseField.broad((x - this.gustOffsetX) / GUST_TILE, (z - this.gustOffsetZ) / GUST_TILE);
		// Keep in sync with stratus_wind_speed() in wind.glsl.
		return this.speed * Mth.lerp(this.gustiness, 1.0F, 0.35F + 1.5F * gust);
	}

	public float speed() {
		return this.speed;
	}

	public float gustiness() {
		return this.gustiness;
	}

	public float dirX() {
		return this.dirX;
	}

	public float dirZ() {
		return this.dirZ;
	}

	double cloudOffsetX() {
		return this.cloudOffsetX;
	}

	double cloudOffsetZ() {
		return this.cloudOffsetZ;
	}

	public float gustOffsetX(float partialTick) {
		return (float) wrap(Mth.lerp(partialTick, this.prevGustOffsetX, this.gustOffsetX));
	}

	public float gustOffsetZ(float partialTick) {
		return (float) wrap(Mth.lerp(partialTick, this.prevGustOffsetZ, this.gustOffsetZ));
	}

	public float cloudOffsetX(float partialTick) {
		return (float) wrap(Mth.lerp(partialTick, this.prevCloudOffsetX, this.cloudOffsetX));
	}

	public float cloudOffsetZ(float partialTick) {
		return (float) wrap(Mth.lerp(partialTick, this.prevCloudOffsetZ, this.cloudOffsetZ));
	}

	public static double wrap(double value) {
		return value - Math.floor(value / WRAP) * WRAP;
	}
}
