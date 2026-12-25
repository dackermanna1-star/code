package net.alicemod.client.speech;

import net.alicemod.character.Emotion;
import net.alicemod.character.Gesture;
import net.alicemod.speech.SpeechScript;
import net.alicemod.speech.SpeechTimeline;
import org.jspecify.annotations.Nullable;

/** A line being said right now on this client. Advanced by the animator, read by the interface. */
public final class SpeechPlayback {
	private final SpeechScript script;
	private final SpeechTimeline timeline;
	private final boolean ambient;
	private float elapsed;
	private int nextCue;

	public SpeechPlayback(SpeechScript script, boolean ambient) {
		this.script = script;
		this.timeline = new SpeechTimeline(script);
		this.ambient = ambient;
	}

	public void advance(float dt, CueListener listener) {
		this.elapsed += dt;
		int visible = this.timeline.charactersAt(this.elapsed);
		while (this.nextCue < this.script.cues().size()) {
			SpeechScript.Cue cue = this.script.cues().get(this.nextCue);
			if (cue.index() > visible) {
				break;
			}
			switch (cue.type()) {
				case EMOTION -> listener.onEmotion(Emotion.byIndex(cue.value()));
				case GESTURE -> listener.onGesture(Gesture.byIndex(cue.value()));
				case PAUSE -> {
				}
			}
			this.nextCue++;
		}
	}

	/** Reveals the rest at once, when the player is a faster reader than she is a talker. */
	public void skip() {
		this.elapsed = Math.max(this.elapsed, this.timeline.duration());
	}

	public boolean isFinished() {
		return this.elapsed >= this.timeline.duration();
	}

	public float secondsSinceEnd() {
		return this.elapsed - this.timeline.duration();
	}

	public float elapsed() {
		return this.elapsed;
	}

	public int visibleCharacters() {
		return this.timeline.charactersAt(this.elapsed);
	}

	/** Seconds since character {@code index} appeared; negative if it has not yet. */
	public float ageOf(int index) {
		return this.elapsed - this.timeline.timeOf(index);
	}

	public String text() {
		return this.script.text();
	}

	public boolean isAmbient() {
		return this.ambient;
	}

	/** The character being pronounced, or null between sentences and after the end. */
	public @Nullable Character currentCharacter() {
		if (this.isFinished()) {
			return null;
		}
		int index = this.visibleCharacters() - 1;
		if (index < 0 || this.ageOf(index) > 0.12f) {
			return null;
		}
		return this.script.text().charAt(index);
	}

	public interface CueListener {
		void onEmotion(Emotion emotion);

		void onGesture(Gesture gesture);
	}
}
