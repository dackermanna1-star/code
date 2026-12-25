package net.alicemod.speech;

import java.util.Arrays;

/**
 * When each character of a line is "said". The text reveal, the mouth and the server's idea of
 * whether she is still talking all come from this one schedule, so they cannot drift apart.
 */
public final class SpeechTimeline {
	private static final float SECONDS_PER_CHARACTER = 1.0f / 34.0f;

	/** times[i] is when character i becomes visible; the last entry is the end of the line. */
	private final float[] times;

	public SpeechTimeline(SpeechScript script) {
		String text = script.text();
		this.times = new float[text.length() + 1];
		float t = 0.0f;
		for (int i = 0; i < text.length(); i++) {
			for (SpeechScript.Cue cue : script.cues()) {
				if (cue.index() == i && cue.type() == SpeechScript.CueType.PAUSE) {
					t += cue.value() * 0.1f;
				}
			}
			this.times[i] = t;
			char c = text.charAt(i);
			char next = i + 1 < text.length() ? text.charAt(i + 1) : ' ';
			t += SECONDS_PER_CHARACTER;
			if (next == ' ' || next == '"') {
				t += switch (c) {
					case ',', ';', ':' -> 0.13f;
					case '.', '!', '?' -> 0.3f;
					case '…' -> 0.38f;
					case '—' -> 0.18f;
					default -> 0.0f;
				};
			}
		}
		this.times[text.length()] = t;
	}

	public float duration() {
		return this.times[this.times.length - 1];
	}

	public float timeOf(int index) {
		return this.times[Math.clamp(index, 0, this.times.length - 1)];
	}

	/** Number of characters visible at {@code seconds}. */
	public int charactersAt(float seconds) {
		if (seconds >= this.duration()) {
			return this.times.length - 1;
		}
		int i = Arrays.binarySearch(this.times, seconds);
		int visible = i >= 0 ? i + 1 : -i - 1;
		return Math.clamp(visible, 0, this.times.length - 1);
	}
}
