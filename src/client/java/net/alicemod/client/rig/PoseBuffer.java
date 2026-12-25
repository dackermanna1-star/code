package net.alicemod.client.rig;

import java.util.Arrays;

/** A flat set of {@link Channel} values that layers can be added to or blended over. */
public final class PoseBuffer {
	private final float[] values = new float[Channel.COUNT];

	public float get(Channel channel) {
		return this.values[channel.ordinal()];
	}

	public void set(Channel channel, float value) {
		this.values[channel.ordinal()] = value;
	}

	public void add(Channel channel, float value) {
		this.values[channel.ordinal()] += value;
	}

	/** Moves a channel towards {@code value} by {@code weight} (0 keeps it, 1 replaces it). */
	public void blend(Channel channel, float value, float weight) {
		int i = channel.ordinal();
		this.values[i] += (value - this.values[i]) * weight;
	}

	public void clear() {
		Arrays.fill(this.values, 0.0f);
	}

	public void copyFrom(PoseBuffer other) {
		System.arraycopy(other.values, 0, this.values, 0, this.values.length);
	}

	/** Frame-rate independent exponential smoothing towards {@code target}. */
	public void approach(PoseBuffer target, float dt, float responsiveness) {
		float k = 1.0f - (float) Math.exp(-responsiveness * dt);
		for (int i = 0; i < this.values.length; i++) {
			this.values[i] += (target.values[i] - this.values[i]) * k;
		}
	}
}
