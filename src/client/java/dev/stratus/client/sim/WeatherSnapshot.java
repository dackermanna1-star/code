package dev.stratus.client.sim;

import net.minecraft.util.Mth;

/** A mutable set of {@link Signal} values. */
public final class WeatherSnapshot {
	private final float[] values = new float[Signal.COUNT];

	public float get(Signal signal) {
		return this.values[signal.ordinal()];
	}

	void set(Signal signal, float value) {
		this.values[signal.ordinal()] = value;
	}

	void copyFrom(WeatherSnapshot other) {
		System.arraycopy(other.values, 0, this.values, 0, this.values.length);
	}

	void interpolate(WeatherSnapshot from, WeatherSnapshot to, float delta) {
		for (int i = 0; i < this.values.length; i++) {
			this.values[i] = Mth.lerp(delta, from.values[i], to.values[i]);
		}
	}
}
