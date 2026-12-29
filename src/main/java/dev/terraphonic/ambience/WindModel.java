package dev.terraphonic.ambience;

import net.minecraft.util.Mth;

/**
 * One coherent wind for the whole soundscape. Gust fronts travel across the landscape at wind
 * speed, so a gust is heard arriving through the far trees, passing overhead and moving on.
 */
public final class WindModel {
	private float base = 0.2f;
	private float direction;
	private double time;

	/** @param strength target mean strength, 0 calm to 1 storm */
	public void tick(float strength) {
		time += 0.05;
		// Slow weather-scale breathing: minutes-long lulls and freshenings.
		float breathing = 0.72f + 0.45f * noise(time / 47, 3) + 0.2f * noise(time / 13, 5);
		base += (strength * breathing - base) * 0.01f;
		direction += (noise(time / 90, 7)) * 0.004f;
	}

	/** Mean strength without gusts. */
	public float mean() {
		return Mth.clamp(base, 0, 1);
	}

	/** Momentary strength at a place, 0..about 1.2. */
	public float at(double x, double z) {
		double along = x * Mth.cos(direction) + z * Mth.sin(direction);
		double travel = time - along / (4 + base * 14);
		float gust = 0.6f * noise(travel / 6.5, 11) + 0.35f * noise(travel / 2.3, 13) + 0.15f * noise(travel / 0.9 + z * 0.05, 17);
		return Math.max(0, base * (1 + 0.75f * gust));
	}

	public float directionX() {
		return Mth.cos(direction);
	}

	public float directionZ() {
		return Mth.sin(direction);
	}

	/** Smooth value noise in -1..1. */
	static float noise(double t, int seed) {
		int i = Mth.floor(t);
		float f = (float) (t - i);
		f = f * f * (3 - 2 * f);
		return Mth.lerp(f, hash(i, seed), hash(i + 1, seed));
	}

	private static float hash(int i, int seed) {
		int h = i * 374761393 + seed * 668265263;
		h = (h ^ h >>> 13) * 1274126177;
		return ((h ^ h >>> 16) & 0xFFFF) / 32767.5f - 1;
	}
}
