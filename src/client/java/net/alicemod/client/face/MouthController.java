package net.alicemod.client.face;

import org.jspecify.annotations.Nullable;

/** Turns the characters of the line being shown into mouth shapes, smoothed into speech movement. */
public final class MouthController {
	private float open;
	private float round;
	private float wide;
	private float press;
	private float teeth;
	private float activity;

	public void update(float dt, @Nullable Character character) {
		float open = 0.0f;
		float round = 0.0f;
		float wide = 0.0f;
		float press = 0.0f;
		float teeth = 0.0f;
		boolean speaking = character != null;
		if (speaking) {
			switch (Character.toLowerCase(character)) {
				case 'a', 'á', 'h' -> {
					open = 0.85f;
					wide = 0.05f;
					teeth = 0.5f;
				}
				case 'e', 'é' -> {
					open = 0.5f;
					wide = 0.18f;
					teeth = 0.8f;
				}
				case 'i', 'y' -> {
					open = 0.34f;
					wide = 0.24f;
					teeth = 0.9f;
				}
				case 'o', 'ö' -> {
					open = 0.75f;
					round = 0.85f;
				}
				case 'u', 'w', 'q' -> {
					open = 0.38f;
					round = 1.0f;
				}
				case 'm', 'b', 'p' -> press = 0.9f;
				case 'f', 'v' -> {
					open = 0.14f;
					press = 0.3f;
					teeth = 1.0f;
				}
				case 'l', 'n', 'd', 't', 'r' -> {
					open = 0.3f;
					teeth = 0.6f;
				}
				case 's', 'z', 'c', 'x', 'j', 'g', 'k' -> {
					open = 0.22f;
					wide = 0.12f;
					teeth = 1.0f;
				}
				case ' ' -> open = 0.12f;
				default -> open = 0.04f;
			}
		}
		// Slightly slower than the letters arrive, so shapes run into one another like real speech.
		float k = 1.0f - (float) Math.exp(-dt * (speaking ? 17.0f : 13.0f));
		this.open += (open - this.open) * k;
		this.round += (round - this.round) * k;
		this.wide += (wide - this.wide) * k;
		this.press += (press - this.press) * k;
		this.teeth += (teeth - this.teeth) * k;
		this.activity += ((speaking ? 1.0f : 0.0f) - this.activity) * (1.0f - (float) Math.exp(-dt * 9.0f));
	}

	/** Layers speech over the expression: a smile stays a smile while its lips move. */
	public void apply(FacePose pose) {
		float a = this.activity;
		if (a < 0.01f) {
			return;
		}
		float base = pose.get(FaceChannel.MOUTH_OPEN);
		pose.set(FaceChannel.MOUTH_OPEN, base * (1.0f - 0.75f * a) + this.open * 0.62f);
		pose.set(FaceChannel.MOUTH_ROUND, pose.get(FaceChannel.MOUTH_ROUND) * (1.0f - a) + this.round * a);
		pose.add(FaceChannel.MOUTH_WIDTH, this.wide * 0.55f);
		pose.set(FaceChannel.LIP_PRESS, pose.get(FaceChannel.LIP_PRESS) * (1.0f - a) + this.press * a);
		pose.set(FaceChannel.TEETH, pose.get(FaceChannel.TEETH) * (1.0f - a) + Math.max(this.teeth, pose.get(FaceChannel.TEETH) * 0.6f) * a);
		pose.multiply(FaceChannel.MOUTH_WAVE, 1.0f - 0.6f * a);
		// Rounded vowels pull the corners in; damp the smile a touch so it does not look fixed.
		float keep = 1.0f - 0.35f * this.round * a;
		pose.multiply(FaceChannel.SMILE_L, keep);
		pose.multiply(FaceChannel.SMILE_R, keep);
	}

	public float activity() {
		return this.activity;
	}

	public float openness() {
		return this.open;
	}
}
