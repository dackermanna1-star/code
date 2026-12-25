package net.alicemod.brain;

import java.util.ArrayList;
import java.util.List;
import net.alicemod.character.Emotion;
import net.alicemod.entity.AliceEntity;
import net.alicemod.world.AliceSavedData;
import net.minecraft.util.RandomSource;
import org.jspecify.annotations.Nullable;

/**
 * What she feels. Two layers: a slow mood on the pleasant/activated plane that drifts with the time
 * of day, the weather and how things have been going, and short impulses set off by events and by
 * her own words. The strongest current impulse shows on her face; otherwise the mood does.
 */
public final class EmotionEngine {
	/** An emotion stays at least this long, so her face never flickers. */
	private static final int MINIMUM_HOLD = 24;
	/** Beyond this distance on the plane, she passes through a calmer face first. */
	private static final float CONTRADICTION = 1.45f;

	private record Impulse(Emotion emotion, float intensity, int priority, int until, int since) {
	}

	private final AliceEntity body;
	private final RandomSource random;
	private final List<Impulse> impulses = new ArrayList<>();
	private float valence;
	private float arousal;
	private Emotion shown = Emotion.NEUTRAL;
	private int shownSince;
	private int nextFlicker = 200;

	public EmotionEngine(AliceEntity body, AliceSavedData data) {
		this.body = body;
		this.random = body.getRandom();
		this.valence = data.valence();
		this.arousal = data.arousal();
	}

	/** @param priority 0 for passing thoughts, 1 for ordinary reactions, 2 for strong ones, 3 for danger */
	public void feel(Emotion emotion, float intensity, int ticks, int priority) {
		int now = this.body.tickCount;
		this.impulses.removeIf(i -> i.emotion == emotion);
		this.impulses.add(new Impulse(emotion, Math.clamp(intensity, 0.1f, 1.0f), priority, now + ticks, now));
		float pull = 0.06f * intensity * (1 + priority);
		this.valence += (emotion.valence() - this.valence) * pull;
		this.arousal += (emotion.arousal() - this.arousal) * pull;
	}

	/** Something good or bad happened to her that colours the next while. */
	public void nudge(float valence, float arousal) {
		this.valence = Math.clamp(this.valence + valence, -1.0f, 1.0f);
		this.arousal = Math.clamp(this.arousal + arousal, -1.0f, 1.0f);
	}

	public void calmDown() {
		this.impulses.clear();
	}

	public void tick(Surroundings around, int bondLevel, boolean resting) {
		int now = this.body.tickCount;
		this.impulses.removeIf(i -> i.until <= now);
		this.drift(around, bondLevel);

		Emotion emotion;
		float intensity;
		int priority;
		Impulse impulse = this.strongest();
		if (impulse != null) {
			emotion = impulse.emotion;
			// Feelings fade out over their last second and a half instead of being switched off.
			intensity = impulse.intensity * Math.clamp((impulse.until - now) / 30.0f + 0.25f, 0.25f, 1.0f);
			priority = impulse.priority;
		} else {
			emotion = this.moodFace(around, resting);
			intensity = this.moodIntensity(emotion);
			priority = 0;
			this.idleThoughts(now, around, resting);
		}

		int held = now - this.shownSince;
		if (emotion != this.shown) {
			boolean urgent = priority >= 2;
			if (!urgent && held < MINIMUM_HOLD) {
				return;
			}
			if (!urgent && emotion.distanceTo(this.shown) > CONTRADICTION && this.shown != Emotion.NEUTRAL) {
				emotion = Emotion.NEUTRAL;
				intensity = 0.8f;
			}
			this.shown = emotion;
			this.shownSince = now;
		}
		this.body.setEmotion(emotion, intensity);
	}

	private @Nullable Impulse strongest() {
		Impulse best = null;
		for (Impulse impulse : this.impulses) {
			if (best == null || impulse.priority > best.priority || impulse.priority == best.priority && impulse.since >= best.since) {
				best = impulse;
			}
		}
		return best;
	}

	private void drift(Surroundings around, int bondLevel) {
		float targetValence = 0.22f + bondLevel * 0.05f;
		float targetArousal = switch (around.phase()) {
			case "dawn" -> -0.15f;
			case "morning" -> 0.15f;
			case "evening" -> -0.15f;
			case "night" -> -0.4f;
			case "midnight" -> -0.75f;
			default -> 0.05f;
		};
		if (around.raining()) {
			targetValence -= around.thundering() ? 0.18f : 0.04f;
		}
		if (around.danger()) {
			targetValence -= 0.6f;
			targetArousal = 0.75f;
		} else if (around.underground()) {
			targetValence -= 0.12f;
			targetArousal = Math.max(targetArousal, 0.15f);
		}
		if (this.body.getHealth() < this.body.getMaxHealth() * 0.5f) {
			targetValence -= 0.3f;
		}
		float pace = around.danger() ? 0.02f : 0.0016f;
		this.valence += (targetValence - this.valence) * pace;
		this.arousal += (targetArousal - this.arousal) * pace * 1.5f;
	}

	private Emotion moodFace(Surroundings around, boolean resting) {
		if (around.danger()) {
			return around.nearestHostileDistance() < 6.0 ? Emotion.SCARED : Emotion.WORRIED;
		}
		if (this.arousal < -0.6f && (resting || this.body.getNavigation().isDone())) {
			return Emotion.SLEEPY;
		}
		if (this.arousal < -0.42f) {
			return Emotion.TIRED;
		}
		if (this.valence > 0.42f) {
			return Emotion.HAPPY;
		}
		if (this.valence < -0.45f) {
			return Emotion.SAD;
		}
		return this.valence < -0.2f ? Emotion.WORRIED : Emotion.NEUTRAL;
	}

	private float moodIntensity(Emotion emotion) {
		return switch (emotion) {
			case HAPPY -> Math.clamp(0.3f + (this.valence - 0.42f), 0.3f, 0.75f);
			case SLEEPY, TIRED -> Math.clamp(-this.arousal, 0.35f, 0.8f);
			case SAD -> Math.clamp(-this.valence, 0.4f, 0.8f);
			case SCARED -> 0.75f;
			case WORRIED -> 0.55f;
			default -> 0.8f;
		};
	}

	/** Small passing thoughts, so her face is not a mask while nothing happens. */
	private void idleThoughts(int now, Surroundings around, boolean resting) {
		if (now < this.nextFlicker || around.danger() || resting && this.arousal < -0.5f) {
			return;
		}
		this.nextFlicker = now + 160 + this.random.nextInt(360);
		float roll = this.random.nextFloat();
		if (roll < 0.35f) {
			this.feel(Emotion.CURIOUS, 0.4f, 40 + this.random.nextInt(50), 0);
		} else if (roll < 0.6f) {
			this.feel(Emotion.THINKING, 0.45f, 50 + this.random.nextInt(50), 0);
		} else if (roll < 0.85f && this.valence > 0.0f) {
			this.feel(Emotion.HAPPY, 0.45f, 50 + this.random.nextInt(60), 0);
		}
	}

	public Emotion shown() {
		return this.shown;
	}

	public float valence() {
		return this.valence;
	}

	public float arousal() {
		return this.arousal;
	}

	/** One word for the dialogue scripts. */
	public String mood() {
		return this.valence > 0.38f ? "good" : this.valence < -0.12f ? "low" : "fine";
	}
}
