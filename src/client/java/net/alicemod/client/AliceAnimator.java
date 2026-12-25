package net.alicemod.client;

import net.alicemod.character.Emotion;
import net.alicemod.character.Gesture;
import net.alicemod.character.Posture;
import net.alicemod.client.body.BodyController;
import net.alicemod.client.body.HairPhysics;
import net.alicemod.client.face.FaceController;
import net.alicemod.client.render.AliceRenderState;
import net.alicemod.client.rig.Channel;
import net.alicemod.client.rig.PoseBuffer;
import net.alicemod.client.speech.SpeechPlayback;
import net.alicemod.entity.AliceEntity;
import net.alicemod.speech.SpeechScript;
import net.minecraft.client.Minecraft;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/**
 * Client-side performer for one {@link AliceEntity}. The server only says what she feels, does and
 * looks at; this turns it into continuous motion once per rendered frame. Time is game time, so
 * she freezes with the pause screen.
 */
public final class AliceAnimator implements SpeechPlayback.CueListener {
	private final FaceController face;
	private final BodyController body;
	private final HairPhysics hair = new HairPhysics();
	private float lastTime = Float.NaN;
	private Vec3 lastPosition = Vec3.ZERO;
	private Vec3 velocity = Vec3.ZERO;
	private float lastHeadYaw;
	private float turnRate;
	private int gestureSignal;
	private @Nullable SpeechPlayback speech;
	private @Nullable Emotion speechEmotion;
	private float clock;

	private AliceAnimator(AliceEntity entity) {
		RandomSource random = RandomSource.create(entity.getUUID().getLeastSignificantBits() ^ System.nanoTime());
		this.face = new FaceController(random);
		this.body = new BodyController(random);
		this.gestureSignal = entity.getGestureSignal();
	}

	public static AliceAnimator of(AliceEntity entity) {
		if (entity.clientData instanceof AliceAnimator existing) {
			return existing;
		}
		AliceAnimator created = new AliceAnimator(entity);
		entity.clientData = created;
		return created;
	}

	public void say(SpeechScript script, boolean ambient) {
		this.speech = new SpeechPlayback(script, ambient);
		this.speechEmotion = null;
	}

	public void stopSpeaking() {
		this.speech = null;
		this.speechEmotion = null;
	}

	public @Nullable SpeechPlayback speech() {
		return this.speech;
	}

	public void update(AliceEntity entity, float partialTick) {
		float now = entity.tickCount + partialTick;
		Vec3 position = entity.getPosition(partialTick);
		if (Float.isNaN(this.lastTime) || now < this.lastTime - 1.0f) {
			this.lastTime = now;
			this.lastPosition = position;
		}
		float dt = Mth.clamp((now - this.lastTime) / 20.0f, 0.0f, 0.25f);
		if (dt <= 0.0f) {
			return;
		}
		this.lastTime = now;
		this.clock += dt;

		int signal = entity.getGestureSignal();
		if (signal != this.gestureSignal) {
			this.gestureSignal = signal;
			this.onGesture(Gesture.byIndex(signal & 0xFF));
		}
		if (this.speech != null) {
			this.speech.advance(dt, this);
			// Hold the last look for a moment, then hand the face back to her mood.
			if (this.speech.secondsSinceEnd() > 1.6f) {
				this.speechEmotion = null;
			}
			if (this.speech.isAmbient() && this.speech.secondsSinceEnd() > 6.0f) {
				this.speech = null;
			}
		}
		Emotion emotion = this.speechEmotion != null ? this.speechEmotion : entity.getEmotion();
		float intensity = this.speechEmotion != null ? 1.0f : entity.getEmotionIntensity();
		boolean speaking = this.speech != null && !this.speech.isFinished();

		Vec3 moved = position.subtract(this.lastPosition);
		this.lastPosition = position;
		if (moved.lengthSqr() < 4.0) {
			float k = 1.0f - (float) Math.exp(-14.0f * dt);
			this.velocity = this.velocity.lerp(moved.scale(1.0 / dt), k);
		}
		float bodyYaw = Mth.rotLerp(partialTick, entity.yBodyRotO, entity.yBodyRot);
		float headYaw = Mth.rotLerp(partialTick, entity.yHeadRotO, entity.yHeadRot);
		float relativeHead = Mth.wrapDegrees(headYaw - bodyYaw);
		float sin = Mth.sin(bodyYaw * Mth.DEG_TO_RAD);
		float cos = Mth.cos(bodyYaw * Mth.DEG_TO_RAD);
		boolean grounded = !entity.isPassenger();
		float forward = grounded ? (float) (-sin * this.velocity.x + cos * this.velocity.z) : 0.0f;
		float sideways = grounded ? (float) (cos * this.velocity.x + sin * this.velocity.z) : 0.0f;
		float flat = (float) Math.sqrt(forward * forward + sideways * sideways);
		float speed = flat < 0.12f ? 0.0f : forward < -0.3f && Math.abs(forward) > Math.abs(sideways) ? -flat : flat;

		Posture posture = entity.isPassenger() ? Posture.SITTING : entity.getPosture();
		PoseBuffer pose = this.body.update(dt, new BodyController.Input(speed, relativeHead, entity.getXRot(partialTick), emotion, intensity, posture, speaking));

		float totalYaw = pose.get(Channel.HEAD_YAW) + pose.get(Channel.SPINE_YAW) + pose.get(Channel.HIP_YAW);
		float totalPitch = pose.get(Channel.HEAD_PITCH) + pose.get(Channel.SPINE_PITCH) + pose.get(Channel.HIP_PITCH);
		float rate = Mth.clamp(Mth.wrapDegrees(bodyYaw + totalYaw - this.lastHeadYaw) / dt, -700.0f, 700.0f);
		this.lastHeadYaw = bodyYaw + totalYaw;
		this.turnRate += (rate - this.turnRate) * (1.0f - (float) Math.exp(-12.0f * dt));

		int light = Math.max(entity.level().getBrightness(LightLayer.BLOCK, entity.blockPosition()), Math.round(entity.level().getBrightness(LightLayer.SKY, entity.blockPosition()) * (entity.level().isDarkOutside() ? 0.3f : 1.0f)));
		Vec3 eye = entity.getEyePosition(partialTick);
		this.face.update(dt, new FaceController.Input(
			posture == Posture.DOZING ? Emotion.SLEEPY : emotion, intensity, eye, this.gazeTarget(entity, partialTick), bodyYaw + totalYaw, totalPitch,
			posture == Posture.LISTENING || speaking, speaking && this.speech != null ? this.speech.currentCharacter() : null, light / 15.0f
		));
		if (posture == Posture.DOZING) {
			this.face.closeEyes();
		}

		float bounce = Mth.sin(this.body.stridePhase() * 2.0f) * this.body.walkAmount() * 1.6f;
		this.hair.update(dt, forward, sideways, this.turnRate, bounce);
	}

	private @Nullable Vec3 gazeTarget(AliceEntity entity, float partialTick) {
		int id = entity.getGazeEntityId();
		if (id >= 0) {
			Minecraft minecraft = Minecraft.getInstance();
			Entity target = entity.level().getEntity(id);
			if (target != null && target == minecraft.getCameraEntity() && minecraft.options.getCameraType().isFirstPerson()) {
				// Meet the lens itself, so eye contact is exact.
				return minecraft.gameRenderer.getMainCamera().position();
			}
			if (target instanceof LivingEntity living) {
				return living.getEyePosition(partialTick);
			}
			if (target != null) {
				return target.getPosition(partialTick).add(0.0, target.getBbHeight() * 0.5, 0.0);
			}
		}
		return entity.getGazePosition().map(Vec3::atCenterOf).orElse(null);
	}

	/** Copies this frame's performance into a render state. */
	public void extract(AliceRenderState state) {
		state.face.copyFrom(this.face.pose());
		state.rig.copyFrom(this.body.pose());
		this.hair.write(state.sway);
		state.sway.time = this.clock;
		state.skirtX = this.hair.skirtX();
		state.skirtZ = this.hair.skirtZ();
	}

	@Override
	public void onEmotion(Emotion emotion) {
		this.speechEmotion = emotion;
	}

	@Override
	public void onGesture(Gesture gesture) {
		this.body.gestures().play(gesture);
	}

	public FaceController face() {
		return this.face;
	}

	public BodyController body() {
		return this.body;
	}

	/** What her face is showing right now, for the status dot in the interface. */
	public Emotion displayedEmotion(AliceEntity entity) {
		return this.speechEmotion != null ? this.speechEmotion : entity.getEmotion();
	}
}
