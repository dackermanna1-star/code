package net.alicemod.client.face;

import net.alicemod.character.Emotion;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/**
 * Owns Alice's face. Each channel is a damped spring chasing the current expression, so any change
 * of feeling flows through natural in-between shapes; blinking, gaze and speech are layered on top.
 */
public final class FaceController {
	private static final float FREQUENCY = 2.6f;
	private static final float DAMPING = 0.82f;

	private final RandomSource random;
	private final BlinkController blink;
	private final GazeController gaze;
	private final MouthController mouth = new MouthController();
	private final FacePose current = new FacePose();
	private final float[] velocity = new float[FaceChannel.COUNT];
	private final FacePose output = new FacePose();
	private Emotion emotion = Emotion.NEUTRAL;
	private float drift;

	public FaceController(RandomSource random) {
		this.random = random;
		this.blink = new BlinkController(random);
		this.gaze = new GazeController(random, this.blink);
		this.drift = random.nextFloat() * 100.0f;
	}

	public void update(float dt, Input in) {
		if (in.emotion != this.emotion) {
			// A startled or changed face usually comes with a blink.
			if (in.emotion.distanceTo(this.emotion) > 0.7f && this.random.nextFloat() < 0.6f) {
				this.blink.nudge();
			}
			this.emotion = in.emotion;
		}
		this.drift += dt;

		FacePose target = ExpressionLibrary.INSTANCE.get(in.emotion).face();
		FacePose neutral = ExpressionLibrary.INSTANCE.get(Emotion.NEUTRAL).face();
		// Strong, sudden feelings hit the face faster than quiet ones.
		float omega = (FREQUENCY + Math.max(0.0f, in.emotion.arousal()) * 1.1f) * Mth.TWO_PI;
		int steps = Math.max(1, Mth.ceil(dt / 0.02f));
		float h = dt / steps;
		for (int i = 0; i < FaceChannel.COUNT; i++) {
			float goal = neutral.raw(i) + (target.raw(i) - neutral.raw(i)) * in.intensity;
			float value = this.current.raw(i);
			float v = this.velocity[i];
			for (int s = 0; s < steps; s++) {
				v += (omega * omega * (goal - value) - 2.0f * DAMPING * omega * v) * h;
				value += v * h;
			}
			this.velocity[i] = v;
			this.current.raw(i, value);
		}

		this.gaze.update(dt, in.eye, in.gazeTarget, in.facingYaw, in.facingPitch, in.emotion, in.inConversation, this.mouth.activity() > 0.5f);
		this.mouth.update(dt, in.character);
		float lids = this.blink.update(dt, in.emotion);

		this.output.copyFrom(this.current);
		this.output.add(FaceChannel.BROW_IN_R, this.wobble(0.31f, 0.0f) * 0.05f);
		this.output.add(FaceChannel.BROW_IN_L, this.wobble(0.27f, 4.0f) * 0.05f);
		this.output.add(FaceChannel.BROW_OUT_R, this.wobble(0.23f, 9.0f) * 0.05f);
		this.output.add(FaceChannel.BROW_OUT_L, this.wobble(0.25f, 13.0f) * 0.05f);
		this.output.add(FaceChannel.SMILE_R, this.wobble(0.19f, 17.0f) * 0.04f);
		this.output.add(FaceChannel.SMILE_L, this.wobble(0.21f, 21.0f) * 0.04f);
		// Brows punctuate speech.
		float emphasis = this.mouth.activity() * Math.max(0.0f, this.wobble(0.9f, 30.0f) - 0.25f);
		this.output.add(FaceChannel.BROW_IN_R, emphasis * 0.28f);
		this.output.add(FaceChannel.BROW_IN_L, emphasis * 0.28f);
		this.output.add(FaceChannel.BROW_ARCH, emphasis * 0.18f);
		this.mouth.apply(this.output);

		float x = this.gaze.x() + this.output.get(FaceChannel.GAZE_X);
		float y = this.gaze.y() + this.output.get(FaceChannel.GAZE_Y);
		this.output.set(FaceChannel.GAZE_X, Mth.clamp(x, -1.0f, 1.0f));
		this.output.set(FaceChannel.GAZE_Y, Mth.clamp(y, -1.0f, 1.0f));
		// Lids ride along with vertical eye movement.
		float follow = 1.0f + Mth.clamp(y, -1.0f, 0.6f) * 0.16f;
		this.output.set(FaceChannel.LID_R, Math.max(0.0f, this.output.get(FaceChannel.LID_R)) * lids * follow);
		this.output.set(FaceChannel.LID_L, Math.max(0.0f, this.output.get(FaceChannel.LID_L)) * lids * follow);
		// Darkness and strong feeling open the pupils; bright light narrows them.
		float dilation = 1.18f - 0.42f * in.brightness + 0.12f * Math.max(0.0f, in.emotion.arousal());
		this.output.multiply(FaceChannel.PUPIL, dilation);
	}

	/** Shuts the eyes for sleep, with the faintest flutter. */
	public void closeEyes() {
		float lid = Math.max(0.0f, this.wobble(0.13f, 50.0f) - 0.85f) * 0.6f;
		this.output.set(FaceChannel.LID_R, lid);
		this.output.set(FaceChannel.LID_L, lid);
	}

	/** Smooth pseudo-random signal in about -1..1. */
	private float wobble(float hertz, float offset) {
		float t = (this.drift + offset) * hertz * Mth.TWO_PI;
		return (Mth.sin(t) + Mth.sin(t * 1.73f + offset) * 0.7f + Mth.sin(t * 0.61f + offset * 2.0f) * 0.5f) / 2.2f;
	}

	public FacePose pose() {
		return this.output;
	}

	public BlinkController blink() {
		return this.blink;
	}

	public GazeController gaze() {
		return this.gaze;
	}

	public MouthController mouth() {
		return this.mouth;
	}

	/** Everything the face needs to know about this frame. */
	public record Input(
		Emotion emotion,
		float intensity,
		Vec3 eye,
		@Nullable Vec3 gazeTarget,
		float facingYaw,
		float facingPitch,
		boolean inConversation,
		@Nullable Character character,
		float brightness
	) {
	}
}
