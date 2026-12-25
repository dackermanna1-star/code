package net.alicemod.client.body;

import net.alicemod.character.Emotion;
import net.alicemod.character.Posture;
import net.alicemod.client.face.ExpressionLibrary;
import net.alicemod.client.rig.Channel;
import net.alicemod.client.rig.PoseBuffer;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;

/**
 * Everything below the face. Layers, bottom to top: relaxed stance with breathing and slow weight
 * shifts, walking or running, sitting, the posture of the current emotion, and one-shot gestures.
 */
public final class BodyController {
	private final RandomSource random;
	private final GesturePlayer gestures = new GesturePlayer();
	private final PoseBuffer posture = new PoseBuffer();
	private final PoseBuffer postureTarget = new PoseBuffer();
	private final PoseBuffer output = new PoseBuffer();
	private float time;
	private float stride;
	private float walk;
	private float run;
	private float sit;
	private float doze;
	private float cautious;
	private float listen;
	private float speech;
	private float headYaw;
	private float headPitch;
	private float stance;
	private float stanceTarget;
	private float untilStance = 3.0f;
	private boolean initialised;

	public BodyController(RandomSource random) {
		this.random = random;
		this.time = random.nextFloat() * 60.0f;
	}

	public PoseBuffer update(float dt, Input in) {
		this.time += dt;
		if (!this.initialised) {
			this.headYaw = in.headYaw;
			this.headPitch = in.headPitch;
			this.initialised = true;
		}
		this.walk = approach(this.walk, Mth.clamp(Math.abs(in.speed) / 2.2f, 0.0f, 1.0f), dt, 9.0f);
		this.run = approach(this.run, Mth.clamp((Math.abs(in.speed) - 4.0f) / 1.6f, 0.0f, 1.0f), dt, 6.0f);
		this.sit = approach(this.sit, in.posture.isSeated() ? 1.0f : 0.0f, dt, 4.5f);
		this.doze = approach(this.doze, in.posture == Posture.DOZING ? 1.0f : 0.0f, dt, 1.6f);
		this.cautious = approach(this.cautious, in.posture == Posture.CAUTIOUS ? 1.0f : 0.0f, dt, 3.0f);
		this.listen = approach(this.listen, in.posture == Posture.LISTENING && !in.speaking ? 1.0f : 0.0f, dt, 2.5f);
		this.speech = approach(this.speech, in.speaking ? 1.0f : 0.0f, dt, 5.0f);
		// The head has weight: it eases towards the server's heading rather than copying it.
		this.headYaw = approach(this.headYaw, Mth.clamp(in.headYaw, -78.0f, 78.0f), dt, 11.0f);
		this.headPitch = approach(this.headPitch, Mth.clamp(in.headPitch, -55.0f, 50.0f), dt, 11.0f);

		// Phase follows distance actually covered, so feet do not skate.
		float strideLength = Mth.lerp(this.run, 1.7f, 2.9f);
		this.stride = Mth.positiveModulo(this.stride + in.speed * dt / strideLength * Mth.TWO_PI, Mth.TWO_PI);

		PoseBuffer p = this.output;
		p.clear();
		this.stance(p, dt);
		this.locomotion(p);
		this.seated(p);
		this.emotion(p, dt, in.emotion, in.intensity);
		this.head(p);
		this.gestures.update(dt);
		this.gestures.apply(p);
		return p;
	}

	private void stance(PoseBuffer p, float dt) {
		float still = (1.0f - this.walk) * (1.0f - this.sit);
		this.untilStance -= dt * (still > 0.7f ? 1.0f : 0.0f);
		if (this.untilStance <= 0.0f) {
			this.untilStance = 5.0f + this.random.nextFloat() * 9.0f;
			float roll = this.random.nextFloat();
			this.stanceTarget = roll < 0.4f ? 1.0f : roll < 0.75f ? -1.0f : 0.0f;
		}
		this.stance = approach(this.stance, this.stanceTarget, dt, 1.6f);

		float breath = Mth.sin(this.time * Mth.lerp(this.doze, 1.75f, 1.1f));
		p.set(Channel.BREATH, breath * 0.5f + 0.5f);
		both(p, Channel.SHRUG_R, Channel.SHRUG_L, breath * 0.09f);
		both(p, Channel.ARM_R_OUT, Channel.ARM_L_OUT, 7.0f + breath * 0.8f);
		both(p, Channel.ARM_R_TWIST, Channel.ARM_L_TWIST, 12.0f);
		both(p, Channel.ELBOW_R, Channel.ELBOW_L, 14.0f);
		both(p, Channel.FINGERS_R, Channel.FINGERS_L, 0.34f);
		both(p, Channel.INDEX_R, Channel.INDEX_L, 0.22f);
		p.add(Channel.ELBOW_R, wave(0.13f, 0) * 3.0f);
		p.add(Channel.ELBOW_L, wave(0.11f, 5) * 3.0f);
		p.add(Channel.ARM_R_SWING, wave(0.09f, 11) * 2.5f);
		p.add(Channel.ARM_L_SWING, wave(0.1f, 17) * 2.5f);
		p.add(Channel.FINGERS_R, wave(0.17f, 23) * 0.08f);
		p.add(Channel.FINGERS_L, wave(0.15f, 29) * 0.08f);

		// Weight on one leg, hips and shoulders tilting against each other. Positive is her right leg.
		float s = this.stance * still;
		float relaxed = Math.abs(s);
		p.add(Channel.ROOT_X, -s * 0.65f);
		p.add(Channel.HIP_ROLL, -s * 3.6f);
		p.add(Channel.SPINE_ROLL, s * 4.6f);
		p.add(Channel.HEAD_ROLL, -s * 1.6f);
		p.add(Channel.HIP_YAW, s * 3.0f);
		p.add(Channel.ROOT_Y, -relaxed * 0.12f);
		p.add(Channel.LEG_R_OUT, 2.0f + s * 4.0f);
		p.add(Channel.LEG_L_OUT, 2.0f - s * 4.0f);
		both(p, Channel.LEG_R_TWIST, Channel.LEG_L_TWIST, 5.0f);
		Channel freeKnee = s > 0.0f ? Channel.KNEE_L : Channel.KNEE_R;
		Channel freeHip = s > 0.0f ? Channel.LEG_L_SWING : Channel.LEG_R_SWING;
		Channel freeFoot = s > 0.0f ? Channel.FOOT_L : Channel.FOOT_R;
		p.add(freeKnee, relaxed * 15.0f);
		p.add(freeHip, relaxed * 9.0f);
		p.add(freeFoot, relaxed * 6.0f);
		p.add(Channel.SPINE_YAW, wave(0.05f, 31) * 2.0f * still);

		// Wary: knees soft, arms drawn up, leaning into the dark.
		float c = this.cautious * (1.0f - this.sit);
		both(p, Channel.KNEE_R, Channel.KNEE_L, c * 16.0f);
		both(p, Channel.LEG_R_SWING, Channel.LEG_L_SWING, c * 9.0f);
		p.add(Channel.ROOT_Y, -c * 0.3f);
		p.add(Channel.SPINE_PITCH, c * 6.0f);
		p.add(Channel.HEAD_PITCH, -c * 3.0f);
		both(p, Channel.ELBOW_R, Channel.ELBOW_L, c * 34.0f);
		both(p, Channel.ARM_R_SWING, Channel.ARM_L_SWING, c * 10.0f);
	}

	private void locomotion(PoseBuffer p) {
		float w = this.walk * (1.0f - this.sit);
		if (w < 0.01f) {
			return;
		}
		float r = this.run;
		this.leg(p, this.stride, w, r, Channel.LEG_R_SWING, Channel.KNEE_R, Channel.FOOT_R);
		this.leg(p, this.stride + Mth.PI, w, r, Channel.LEG_L_SWING, Channel.KNEE_L, Channel.FOOT_L);
		float s = Mth.sin(this.stride);
		float armSwing = Mth.lerp(r, 24.0f, 44.0f) * w;
		p.add(Channel.ARM_R_SWING, -s * armSwing + r * w * 8.0f);
		p.add(Channel.ARM_L_SWING, s * armSwing + r * w * 8.0f);
		p.add(Channel.ELBOW_R, w * (Mth.lerp(r, 10.0f, 66.0f) - s * 9.0f));
		p.add(Channel.ELBOW_L, w * (Mth.lerp(r, 10.0f, 66.0f) + s * 9.0f));
		both(p, Channel.FINGERS_R, Channel.FINGERS_L, r * w * 0.4f);
		p.add(Channel.HIP_YAW, -s * 6.0f * w);
		p.add(Channel.SPINE_YAW, s * 11.0f * w);
		p.add(Channel.HEAD_YAW, -s * 4.5f * w);
		float c = Mth.cos(this.stride);
		p.add(Channel.HIP_ROLL, c * 3.0f * w * (1.0f - 0.4f * r));
		p.add(Channel.SPINE_ROLL, -c * 3.4f * w);
		p.add(Channel.ROOT_X, c * 0.35f * w * (1.0f - r));
		// Two bobs per stride: low when the feet are apart, high as they pass.
		float bob = Mth.cos(this.stride * 2.0f);
		p.add(Channel.ROOT_Y, w * (Mth.lerp(r, -0.35f, -0.5f) + bob * Mth.lerp(r, 0.35f, 0.95f)));
		p.add(Channel.SPINE_PITCH, w * Mth.lerp(r, 2.5f, 11.0f));
		p.add(Channel.HEAD_PITCH, w * Mth.lerp(r, -2.0f, -8.0f) - bob * 1.1f * w);
	}

	private void leg(PoseBuffer p, float phase, float w, float r, Channel hip, Channel knee, Channel foot) {
		float s = Mth.sin(phase);
		float c = Mth.cos(phase);
		float lift = Math.max(0.0f, c);
		p.add(hip, w * (s * Mth.lerp(r, 27.0f, 42.0f) + Mth.lerp(r, 4.0f, 12.0f) + lift * r * 10.0f));
		p.add(knee, w * (Mth.lerp(r, 5.0f, 14.0f) + lift * lift * Mth.lerp(r, 46.0f, 82.0f)));
		p.add(foot, w * (Math.max(0.0f, s) * 12.0f - Math.max(0.0f, -s) * 20.0f - lift * 10.0f));
	}

	private void seated(PoseBuffer p) {
		float w = (float) Mth.smoothstep(this.sit);
		if (w < 0.01f) {
			return;
		}
		// On the ground with knees up and arms resting around them.
		p.blend(Channel.ROOT_Y, -9.75f, w);
		p.blend(Channel.ROOT_X, 0.0f, w);
		p.blend(Channel.ROOT_Z, -2.0f, w);
		p.blend(Channel.HIP_PITCH, -10.0f, w);
		p.blend(Channel.HIP_ROLL, 0.0f, w);
		p.blend(Channel.HIP_YAW, 0.0f, w);
		p.blend(Channel.SPINE_ROLL, wave(0.04f, 37) * 1.5f, w);
		p.blend(Channel.SPINE_PITCH, 19.0f + p.get(Channel.BREATH) * 1.2f, w);
		p.blend(Channel.LEG_R_SWING, 112.0f, w);
		p.blend(Channel.LEG_L_SWING, 107.0f, w);
		p.blend(Channel.KNEE_R, 101.0f, w);
		p.blend(Channel.KNEE_L, 92.0f, w);
		p.blend(Channel.LEG_R_OUT, 3.0f, w);
		p.blend(Channel.LEG_L_OUT, 5.0f, w);
		p.blend(Channel.FOOT_R, -20.0f, w);
		p.blend(Channel.FOOT_L, -24.0f, w);
		p.blend(Channel.ARM_R_SWING, 42.0f, w);
		p.blend(Channel.ARM_L_SWING, 38.0f, w);
		p.blend(Channel.ARM_R_OUT, -15.0f, w);
		p.blend(Channel.ARM_L_OUT, -13.0f, w);
		p.blend(Channel.ARM_R_TWIST, 34.0f, w);
		p.blend(Channel.ARM_L_TWIST, 36.0f, w);
		p.blend(Channel.ELBOW_R, 24.0f, w);
		p.blend(Channel.ELBOW_L, 30.0f, w);
		p.add(Channel.SPINE_PITCH, this.doze * 7.0f);
		p.add(Channel.HEAD_PITCH, this.doze * (24.0f + wave(0.05f, 41) * 2.0f) - w * 8.0f);
		p.add(Channel.HEAD_ROLL, this.doze * 11.0f);
	}

	private void emotion(PoseBuffer p, float dt, Emotion emotion, float intensity) {
		PoseBuffer body = ExpressionLibrary.INSTANCE.get(emotion).body();
		for (Channel channel : Channel.values()) {
			this.postureTarget.set(channel, body.get(channel) * intensity);
		}
		this.posture.approach(this.postureTarget, dt, 5.0f + Math.max(0.0f, emotion.arousal()) * 7.0f);
		float limbs = (1.0f - 0.65f * this.walk) * (1.0f - this.sit);
		for (Channel channel : Channel.values()) {
			float weight = switch (channel) {
				case SPINE_PITCH, SPINE_ROLL, HEAD_PITCH, HEAD_YAW, HEAD_ROLL, SHRUG_R, SHRUG_L -> 1.0f - 0.5f * this.sit;
				default -> limbs;
			};
			p.add(channel, this.posture.get(channel) * weight);
		}
	}

	private void head(PoseBuffer p) {
		// The upper back shares large turns with the neck.
		p.add(Channel.SPINE_YAW, this.headYaw * 0.24f);
		p.add(Channel.HEAD_YAW, this.headYaw * 0.76f + wave(0.07f, 43) * 1.6f);
		p.add(Channel.HEAD_PITCH, this.headPitch * 0.9f - p.get(Channel.SPINE_PITCH) * 0.35f + wave(0.09f, 47) * 1.1f);
		p.add(Channel.HEAD_ROLL, wave(0.06f, 53) * 1.4f);
		// Listening tilt that slowly changes side, with the odd small acknowledging dip.
		p.add(Channel.HEAD_ROLL, this.listen * (wave(0.045f, 59) > 0.0f ? 1.0f : -1.0f) * 5.0f * Mth.clamp(Math.abs(wave(0.045f, 59)) * 2.5f, 0.0f, 1.0f));
		p.add(Channel.SPINE_PITCH, this.listen * 2.5f);
		float dip = Math.max(0.0f, wave(0.21f, 61) - 0.72f) * 14.0f;
		p.add(Channel.HEAD_PITCH, this.listen * dip);
		// Heads bob and turn with the rhythm of speech.
		p.add(Channel.HEAD_PITCH, this.speech * wave(0.85f, 67) * 2.4f);
		p.add(Channel.HEAD_YAW, this.speech * wave(0.45f, 71) * 3.4f);
		p.add(Channel.HEAD_ROLL, this.speech * wave(0.38f, 73) * 2.6f);
		p.add(Channel.ELBOW_R, this.speech * (1.0f - this.walk) * Math.max(0.0f, wave(0.33f, 79)) * 16.0f);
		p.add(Channel.ELBOW_L, this.speech * (1.0f - this.walk) * Math.max(0.0f, wave(0.29f, 83)) * 14.0f);
	}

	private float wave(float hertz, float offset) {
		float t = (this.time + offset * 3.1f) * hertz * Mth.TWO_PI;
		return (Mth.sin(t) + 0.6f * Mth.sin(t * 1.618f + offset)) / 1.5f;
	}

	private static void both(PoseBuffer p, Channel right, Channel left, float value) {
		p.add(right, value);
		p.add(left, value);
	}

	private static float approach(float value, float target, float dt, float rate) {
		return value + (target - value) * (1.0f - (float) Math.exp(-rate * dt));
	}

	public GesturePlayer gestures() {
		return this.gestures;
	}

	public PoseBuffer pose() {
		return this.output;
	}

	/** Footstep phase, for things that bounce along. */
	public float stridePhase() {
		return this.stride;
	}

	public float walkAmount() {
		return this.walk;
	}

	/**
	 * @param speed signed ground speed along her facing, blocks per second
	 * @param headYaw head heading relative to the body, degrees, positive to her right
	 */
	public record Input(float speed, float headYaw, float headPitch, Emotion emotion, float intensity, Posture posture, boolean speaking) {
	}
}
