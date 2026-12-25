package net.alicemod.client.face;

/** One complete facial configuration. */
public final class FacePose {
	private final float[] values = new float[FaceChannel.COUNT];

	public FacePose() {
		this.reset();
	}

	/** The relaxed face every expression is written relative to. */
	public FacePose reset() {
		java.util.Arrays.fill(this.values, 0.0f);
		this.set(FaceChannel.LID_R, 1.0f);
		this.set(FaceChannel.LID_L, 1.0f);
		this.set(FaceChannel.PUPIL, 1.0f);
		this.set(FaceChannel.MOUTH_WIDTH, 1.0f);
		return this;
	}

	public float get(FaceChannel channel) {
		return this.values[channel.ordinal()];
	}

	public void set(FaceChannel channel, float value) {
		this.values[channel.ordinal()] = value;
	}

	public void add(FaceChannel channel, float value) {
		this.values[channel.ordinal()] += value;
	}

	public void multiply(FaceChannel channel, float value) {
		this.values[channel.ordinal()] *= value;
	}

	public void copyFrom(FacePose other) {
		System.arraycopy(other.values, 0, this.values, 0, this.values.length);
	}

	public void lerp(FacePose from, FacePose to, float t) {
		for (int i = 0; i < this.values.length; i++) {
			this.values[i] = from.values[i] + (to.values[i] - from.values[i]) * t;
		}
	}

	float raw(int index) {
		return this.values[index];
	}

	void raw(int index, float value) {
		this.values[index] = value;
	}
}
