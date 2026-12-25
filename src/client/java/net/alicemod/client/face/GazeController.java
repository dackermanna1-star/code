package net.alicemod.client.face;

import net.alicemod.character.Emotion;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/**
 * Aims the eyes, independently of the head. Eyes jump between fixations in quick saccades, reach a
 * target before the head has finished turning, and never sit perfectly still.
 */
public final class GazeController {
	private static final float MAX_YAW = 32.0f;
	private static final float MAX_PITCH = 24.0f;

	private final RandomSource random;
	private final BlinkController blink;
	private float x;
	private float y;
	private float goalX;
	private float goalY;
	private float wanderX;
	private float wanderY;
	private float jitterX;
	private float jitterY;
	private float untilJitter;
	private float untilWander;
	private float awayTime;
	private float awayX;
	private float awayY;
	private float untilAway = 4.0f;

	public GazeController(RandomSource random, BlinkController blink) {
		this.random = random;
		this.blink = blink;
	}

	/**
	 * @param eye world position of her eyes
	 * @param target what she is looking at, or null for an idle wandering gaze
	 * @param facingYaw world yaw of the rendered head, degrees
	 * @param facingPitch pitch of the rendered head, degrees
	 */
	public void update(float dt, Vec3 eye, @Nullable Vec3 target, float facingYaw, float facingPitch, Emotion emotion, boolean inConversation, boolean speaking) {
		float wantX;
		float wantY;
		boolean tracking = false;
		if (target != null) {
			Vec3 d = target.subtract(eye);
			double flat = Math.sqrt(d.x * d.x + d.z * d.z);
			float yaw = (float) (Mth.atan2(d.z, d.x) * Mth.RAD_TO_DEG) - 90.0f;
			float pitch = (float) -(Mth.atan2(d.y, flat) * Mth.RAD_TO_DEG);
			float dy = Mth.wrapDegrees(yaw - facingYaw);
			tracking = Math.abs(dy) < 95.0f;
			wantX = Mth.clamp(-dy / MAX_YAW, -1.0f, 1.0f);
			wantY = Mth.clamp((facingPitch - pitch) / MAX_PITCH, -1.0f, 1.0f);
		} else {
			wantX = 0.0f;
			wantY = 0.0f;
		}
		if (!tracking) {
			this.untilWander -= dt;
			if (this.untilWander <= 0.0f) {
				this.untilWander = 0.7f + this.random.nextFloat() * 2.6f;
				boolean center = this.random.nextFloat() < 0.35f;
				this.wanderX = center ? 0.0f : (this.random.nextFloat() * 2.0f - 1.0f) * 0.85f;
				this.wanderY = center ? 0.0f : (this.random.nextFloat() * 1.5f - 0.85f) * 0.6f;
			}
			wantX = this.wanderX;
			wantY = this.wanderY;
		}

		this.updateAversion(dt, emotion, inConversation && tracking, speaking);
		if (this.awayTime > 0.0f) {
			wantX = this.awayX;
			wantY = this.awayY;
		}

		this.untilJitter -= dt;
		if (this.untilJitter <= 0.0f) {
			this.untilJitter = 0.25f + this.random.nextFloat() * 0.9f;
			// Over a conversation the eyes flick between the other person's eyes and mouth.
			this.jitterX = (this.random.nextFloat() - 0.5f) * (tracking ? 0.1f : 0.06f);
			this.jitterY = (this.random.nextFloat() - 0.6f) * (tracking ? 0.09f : 0.05f);
		}

		if (Math.abs(wantX - this.goalX) + Math.abs(wantY - this.goalY) > 0.7f && this.random.nextFloat() < 0.4f) {
			this.blink.nudge();
		}
		this.goalX = wantX;
		this.goalY = wantY;
		float k = 1.0f - (float) Math.exp(-dt * 26.0f);
		this.x += (Mth.clamp(this.goalX + this.jitterX, -1.0f, 1.0f) - this.x) * k;
		this.y += (Mth.clamp(this.goalY + this.jitterY, -1.0f, 1.0f) - this.y) * k;
	}

	/** People break eye contact, more so while thinking of what to say or when flustered. */
	private void updateAversion(float dt, Emotion emotion, boolean eligible, boolean speaking) {
		if (this.awayTime > 0.0f) {
			this.awayTime -= dt;
			return;
		}
		if (!eligible) {
			return;
		}
		this.untilAway -= dt;
		if (this.untilAway > 0.0f) {
			return;
		}
		float side = this.random.nextBoolean() ? 1.0f : -1.0f;
		switch (emotion) {
			case THINKING, CONFUSED -> {
				this.lookAway(side * 0.7f, 0.65f, 0.9f + this.random.nextFloat() * 0.9f);
				this.untilAway = 1.4f + this.random.nextFloat() * 1.6f;
			}
			case EMBARRASSED, SHY -> {
				this.lookAway(side * 0.75f, -0.55f, 0.8f + this.random.nextFloat() * 1.1f);
				this.untilAway = 1.2f + this.random.nextFloat() * 1.8f;
			}
			case SAD, DISAPPOINTED, NERVOUS, WORRIED -> {
				this.lookAway(side * 0.45f, -0.7f, 0.7f + this.random.nextFloat());
				this.untilAway = 2.0f + this.random.nextFloat() * 2.5f;
			}
			default -> {
				this.lookAway(side * (0.4f + this.random.nextFloat() * 0.4f), this.random.nextFloat() * 0.6f - 0.2f, 0.35f + this.random.nextFloat() * 0.5f);
				this.untilAway = (speaking ? 2.5f : 4.5f) + this.random.nextFloat() * 4.0f;
			}
		}
	}

	public void lookAway(float x, float y, float seconds) {
		this.awayX = x;
		this.awayY = y;
		this.awayTime = seconds;
	}

	public float x() {
		return this.x;
	}

	public float y() {
		return this.y;
	}

	/** While she looks away her head follows a little; -1..1 on each axis. */
	public float averted() {
		return this.awayTime > 0.0f ? 1.0f : 0.0f;
	}
}
