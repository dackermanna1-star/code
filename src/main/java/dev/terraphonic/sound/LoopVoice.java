package dev.terraphonic.sound;

import dev.terraphonic.Terraphonic;
import net.minecraft.client.resources.sounds.AbstractTickableSoundInstance;
import net.minecraft.client.resources.sounds.SoundInstance;

/**
 * A seamless loop anchored in the world whose loudness, position and pitch glide towards whatever
 * the owning system asks for. It fades out and ends by itself when released.
 */
public class LoopVoice extends AbstractTickableSoundInstance {
	public final SoundFamily family;
	private float gain;
	private float targetGain;
	private float fadePerTick = 0.05f;
	private double targetX;
	private double targetY;
	private double targetZ;
	private double glide = 0.12;
	private float basePitch = 1;
	private float targetPitch = 1;
	private float wobble = 0.012f;
	private final float wobblePhase;
	private int age;
	private boolean released;

	public LoopVoice(SoundFamily family, double x, double y, double z) {
		super(family.event, family.category.source, SoundInstance.createUnseededRandom());
		this.family = family;
		this.looping = true;
		this.volume = 0;
		this.x = targetX = x;
		this.y = targetY = y;
		this.z = targetZ = z;
		this.wobblePhase = random.nextFloat() * 1000;
		// Neighbouring loops of the same family must not beat against each other.
		this.basePitch = 0.97f + random.nextFloat() * 0.06f;
	}

	public LoopVoice gain(float gain) {
		targetGain = Math.clamp(gain, 0, 1);
		return this;
	}

	/** Seconds for a full fade from silence to full scale. */
	public LoopVoice fade(float seconds) {
		fadePerTick = 1 / Math.max(1, seconds * 20);
		return this;
	}

	public LoopVoice at(double x, double y, double z) {
		targetX = x;
		targetY = y;
		targetZ = z;
		return this;
	}

	/** Fraction of the remaining distance covered per tick when the emitter moves. */
	public LoopVoice glide(double glide) {
		this.glide = glide;
		return this;
	}

	public LoopVoice pitch(float pitch) {
		targetPitch = pitch;
		return this;
	}

	public LoopVoice wobble(float wobble) {
		this.wobble = wobble;
		return this;
	}

	public void release() {
		released = true;
	}

	public boolean isReleased() {
		return released;
	}

	public float currentGain() {
		return gain;
	}

	@Override
	public void tick() {
		age++;
		float goal = released ? 0 : targetGain;
		// Ease in decibel-like steps: a constant fraction plus a small constant so it always arrives.
		float step = Math.max(fadePerTick * 0.25f, Math.abs(goal - gain) * fadePerTick * 2);
		gain = goal > gain ? Math.min(goal, gain + step) : Math.max(goal, gain - step);
		volume = gain * family.category.volume(Terraphonic.config());
		if (released && gain <= 0.002f) {
			stop();
			return;
		}
		x += (targetX - x) * glide;
		y += (targetY - y) * glide;
		z += (targetZ - z) * glide;
		float t = (age + wobblePhase) * 0.05f;
		float drift = (float) (Math.sin(t * 0.31) + Math.sin(t * 0.83 + 1.7) * 0.6 + Math.sin(t * 0.127 + 0.4));
		pitch = targetPitch * basePitch * (1 + wobble * drift * 0.4f);
	}

	@Override
	public boolean canStartSilent() {
		return true;
	}
}
