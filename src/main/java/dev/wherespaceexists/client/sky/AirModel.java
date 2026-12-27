package dev.wherespaceexists.client.sky;

import dev.wherespaceexists.PlanetGeometry;
import org.joml.Vector3f;
import org.lwjgl.system.MemoryUtil;

import java.nio.FloatBuffer;
import java.util.stream.IntStream;

/**
 * The parts of the atmosphere that never change, solved once at startup: how much sunlight survives to any altitude,
 * and how much light arrives after bouncing around the air more than once. Mirrors {@code atmosphere.glsl}.
 */
public final class AirModel {
	public static final int SUNLIGHT_WIDTH = 256;
	public static final int SUNLIGHT_HEIGHT = 64;
	public static final int BOUNCE_SIZE = 32;

	private static final double GROUND = PlanetGeometry.EARTH_RADIUS_KM;
	private static final double AIR_KM = 100.0;
	private static final double TOP = GROUND + AIR_KM;
	private static final double[] RAYLEIGH = {5.802e-3, 13.558e-3, 33.1e-3};
	private static final double MIE_SCATTER = 3.996e-3;
	private static final double MIE_EXTINCT = 4.40e-3;
	private static final double[] OZONE = {0.650e-3, 1.881e-3, 0.085e-3};

	private final float[] sunlight = new float[SUNLIGHT_WIDTH * SUNLIGHT_HEIGHT * 3];
	private final float[] bounce = new float[BOUNCE_SIZE * BOUNCE_SIZE * 3];

	public AirModel() {
		IntStream.range(0, SUNLIGHT_HEIGHT).parallel().forEach(y -> {
			double t = (double) y / (SUNLIGHT_HEIGHT - 1);
			for (int x = 0; x < SUNLIGHT_WIDTH; x++) {
				this.solveSunlight(t * t * AIR_KM, cosine(x, SUNLIGHT_WIDTH), (x + y * SUNLIGHT_WIDTH) * 3);
			}
		});
		IntStream.range(0, BOUNCE_SIZE).parallel().forEach(y -> {
			double t = (double) y / (BOUNCE_SIZE - 1);
			for (int x = 0; x < BOUNCE_SIZE; x++) {
				this.solveBounce(Math.max(t * t * AIR_KM, 0.01), cosine(x, BOUNCE_SIZE), (x + y * BOUNCE_SIZE) * 3);
			}
		});
	}

	private static double cosine(int x, int width) {
		double u = 2.0 * x / (width - 1) - 1.0;
		return Math.signum(u) * u * u;
	}

	private void solveSunlight(double km, double cosZenith, int out) {
		double r = GROUND + km;
		double distance = toTop(r, cosZenith);
		int steps = 48;
		double dt = distance / steps;
		double rayleigh = 0.0;
		double mie = 0.0;
		double ozone = 0.0;
		for (int i = 0; i < steps; i++) {
			double t = (i + 0.5) * dt;
			double altitude = Math.sqrt(r * r + t * t + 2.0 * r * t * cosZenith) - GROUND;
			rayleigh += Math.exp(-Math.max(altitude, 0.0) / 8.0) * dt;
			mie += Math.exp(-Math.max(altitude, 0.0) / 1.2) * dt;
			ozone += Math.max(0.0, 1.0 - Math.abs(altitude - 25.0) / 15.0) * dt;
		}
		// The sun is a disc, so it sets over a small range of angles rather than all at once.
		double horizon = -Math.sqrt(Math.max(0.0, 1.0 - GROUND / r * (GROUND / r)));
		double risen = Math.clamp((cosZenith - horizon + 0.008) / 0.016, 0.0, 1.0);
		for (int c = 0; c < 3; c++) {
			double depth = RAYLEIGH[c] * rayleigh + MIE_EXTINCT * mie + OZONE[c] * ozone;
			this.sunlight[out + c] = (float) (Math.exp(-depth) * risen * risen * (3.0 - 2.0 * risen));
		}
	}

	private void solveBounce(double km, double cosSun, int out) {
		double r = GROUND + km;
		double sinSun = Math.sqrt(1.0 - cosSun * cosSun);
		double[] arriving = new double[3];
		double[] kept = new double[3];
		int directions = 64;
		int steps = 20;
		double[] sun = new double[3];
		for (int i = 0; i < directions; i++) {
			// Evenly spread directions over a sphere.
			double y = 1.0 - (i + 0.5) * 2.0 / directions;
			double ring = Math.sqrt(1.0 - y * y);
			double angle = i * Math.PI * (3.0 - Math.sqrt(5.0));
			double x = ring * Math.cos(angle);
			double toGround = toGround(r, y);
			boolean ground = toGround > 0.0;
			double distance = ground ? toGround : toTop(r, y);
			double dt = distance / steps;
			double[] through = {1.0, 1.0, 1.0};
			for (int s = 0; s <= steps; s++) {
				boolean surface = s == steps;
				if (surface && !ground) {
					break;
				}
				double t = surface ? distance : (s + 0.5) * dt;
				double px = x * t;
				double py = r + y * t;
				double pr = Math.sqrt(r * r + t * t + 2.0 * r * t * y);
				double altitude = Math.max(pr - GROUND, 0.0);
				double sunZenith = (px * sinSun + py * cosSun) / pr;
				this.sunlightAt(altitude, sunZenith, sun);
				if (surface) {
					for (int c = 0; c < 3; c++) {
						arriving[c] += through[c] * sun[c] * Math.max(sunZenith, 0.0) * 0.3 / Math.PI;
					}
					break;
				}
				double rayleigh = Math.exp(-altitude / 8.0);
				double mie = Math.exp(-altitude / 1.2);
				double ozone = Math.max(0.0, 1.0 - Math.abs(altitude - 25.0) / 15.0);
				for (int c = 0; c < 3; c++) {
					double scatter = RAYLEIGH[c] * rayleigh + MIE_SCATTER * mie;
					double extinct = Math.max(RAYLEIGH[c] * rayleigh + MIE_EXTINCT * mie + OZONE[c] * ozone, 1e-9);
					double stepThrough = Math.exp(-extinct * dt);
					double gathered = through[c] * scatter * (1.0 - stepThrough) / extinct;
					arriving[c] += gathered * sun[c] / (4.0 * Math.PI);
					kept[c] += gathered;
					through[c] *= stepThrough;
				}
			}
		}
		for (int c = 0; c < 3; c++) {
			// Each further bounce keeps the same fraction, so the endless series has a simple sum.
			this.bounce[out + c] = (float) (arriving[c] / directions / (1.0 - kept[c] / directions));
		}
	}

	private static double toTop(double r, double cosZenith) {
		return -r * cosZenith + Math.sqrt(Math.max(0.0, r * r * (cosZenith * cosZenith - 1.0) + TOP * TOP));
	}

	private static double toGround(double r, double cosZenith) {
		double d = r * r * (cosZenith * cosZenith - 1.0) + GROUND * GROUND;
		return cosZenith < 0.0 && d >= 0.0 ? -r * cosZenith - Math.sqrt(d) : -1.0;
	}

	private void sunlightAt(double km, double cosZenith, double[] out) {
		lookup(this.sunlight, SUNLIGHT_WIDTH, SUNLIGHT_HEIGHT, km, cosZenith, out);
	}

	private static void lookup(float[] table, int width, int height, double km, double cosZenith, double[] out) {
		double u = (0.5 + 0.5 * Math.signum(cosZenith) * Math.sqrt(Math.abs(cosZenith))) * (width - 1);
		double v = Math.sqrt(Math.clamp(km / AIR_KM, 0.0, 1.0)) * (height - 1);
		int x = Math.clamp((int) u, 0, width - 2);
		int y = Math.clamp((int) v, 0, height - 2);
		double fx = Math.clamp(u - x, 0.0, 1.0);
		double fy = v - y;
		for (int c = 0; c < 3; c++) {
			double a = table[(x + y * width) * 3 + c] * (1.0 - fx) + table[(x + 1 + y * width) * 3 + c] * fx;
			double b = table[(x + (y + 1) * width) * 3 + c] * (1.0 - fx) + table[(x + 1 + (y + 1) * width) * 3 + c] * fx;
			out[c] = a * (1.0 - fy) + b * fy;
		}
	}

	/**
	 * Colour of the air just above the horizon in one direction. Real chunks fade towards this, which is how vanilla's
	 * fog and the planet's haze come to agree.
	 */
	public Vector3f horizonColor(double km, double sunHeight, double cosAzimuth, double exposure, double night) {
		double r = GROUND + Math.max(km, 0.002);
		double cosView = -Math.sqrt(1.0 - GROUND / r * (GROUND / r)) + 0.03;
		double sinView = Math.sqrt(1.0 - cosView * cosView);
		double sinSun = Math.sqrt(Math.max(0.0, 1.0 - sunHeight * sunHeight));
		double cosSun = cosView * sunHeight + sinView * sinSun * cosAzimuth;
		double rayleighPhase = 3.0 / (16.0 * Math.PI) * (1.0 + cosSun * cosSun);
		double g = 0.8;
		double miePhase = 3.0 / (8.0 * Math.PI) * ((1.0 - g * g) * (1.0 + cosSun * cosSun))
				/ ((2.0 + g * g) * Math.pow(1.0 + g * g - 2.0 * g * cosSun, 1.5));
		double distance = toTop(r, cosView);
		double[] through = {1.0, 1.0, 1.0};
		double[] light = new double[3];
		double[] sun = new double[3];
		double[] bounced = new double[3];
		double[] glow = {0.30, 0.45, 1.0};
		double previous = 0.0;
		int steps = 24;
		for (int i = 1; i <= steps; i++) {
			double f = (double) i / steps;
			double next = f * f;
			double t = distance * (previous + next) * 0.5;
			double dt = distance * (next - previous);
			previous = next;
			double pr = Math.sqrt(r * r + t * t + 2.0 * r * t * cosView);
			double altitude = pr - GROUND;
			double sunZenith = (sinView * cosAzimuth * t * sinSun + (r + cosView * t) * sunHeight) / pr;
			this.sunlightAt(altitude, sunZenith, sun);
			lookup(this.bounce, BOUNCE_SIZE, BOUNCE_SIZE, altitude, sunZenith, bounced);
			double rayleigh = Math.exp(-altitude / 8.0);
			double mie = Math.exp(-altitude / 1.2);
			double ozone = Math.max(0.0, 1.0 - Math.abs(altitude - 25.0) / 15.0);
			for (int c = 0; c < 3; c++) {
				double source = sun[c] * (RAYLEIGH[c] * rayleigh * rayleighPhase + MIE_SCATTER * mie * miePhase)
						+ bounced[c] * (RAYLEIGH[c] * rayleigh + MIE_SCATTER * mie)
						+ night * glow[c] * (rayleigh * 1.6e-5 + mie * 4e-6);
				double extinct = Math.max(RAYLEIGH[c] * rayleigh + MIE_EXTINCT * mie + OZONE[c] * ozone, 1e-9);
				double stepThrough = Math.exp(-extinct * dt);
				light[c] += through[c] * source * (1.0 - stepThrough) / extinct;
				through[c] *= stepThrough;
			}
		}
		double grey = light[0] * 0.30 + light[1] * 0.55 + light[2] * 0.15;
		double t = Math.clamp(Math.abs(sunHeight + 0.05) / 0.35, 0.0, 1.0);
		double saturation = 1.0 + 0.7 * (1.0 - t * t * (3.0 - 2.0 * t));
		for (int c = 0; c < 3; c++) {
			light[c] = grey + (light[c] - grey) * saturation;
		}
		return new Vector3f(display(light[0] * exposure), display(light[1] * exposure), display(light[2] * exposure));
	}

	/** Same curve as {@code toDisplay} in {@code frame.glsl}. */
	private static float display(double c) {
		double knee = 0.72;
		if (c > knee) {
			c = knee + (1.0 - knee) * (1.0 - Math.exp(-(c - knee) / (1.0 - knee)));
		}
		return (float) Math.pow(Math.max(c, 0.0), 1.0 / 2.2);
	}

	/** Caller frees the result. */
	public FloatBuffer sunlightPixels() {
		return pixels(this.sunlight);
	}

	/** Caller frees the result. */
	public FloatBuffer bouncePixels() {
		return pixels(this.bounce);
	}

	private static FloatBuffer pixels(float[] rgb) {
		FloatBuffer buffer = MemoryUtil.memAllocFloat(rgb.length / 3 * 4);
		for (int i = 0; i < rgb.length; i += 3) {
			buffer.put(rgb[i]).put(rgb[i + 1]).put(rgb[i + 2]).put(1.0F);
		}
		return buffer.flip();
	}
}
