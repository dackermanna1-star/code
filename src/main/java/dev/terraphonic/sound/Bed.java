package dev.terraphonic.sound;

/** Keeps one head-relative layer alive exactly while it is audible. */
public final class Bed {
	private final Mixer mixer;
	private final SoundFamily family;
	private final float fadeSeconds;
	private BedVoice voice;

	public Bed(Mixer mixer, SoundFamily family, float fadeSeconds) {
		this.mixer = mixer;
		this.family = family;
		this.fadeSeconds = fadeSeconds;
	}

	public void set(float gain, float brightness, float pitch) {
		if (voice != null && !mixer.isPlaying(voice)) {
			voice = null;
		}
		if (gain < 0.012f) {
			release();
			return;
		}
		if (voice == null) {
			voice = (BedVoice) mixer.loop(family, 0, 0, 0);
			voice.fade(fadeSeconds);
		}
		voice.brightness(brightness).gain(gain).pitch(pitch);
	}

	public void release() {
		if (voice != null) {
			voice.release();
			voice = null;
		}
	}

	public float gain() {
		return voice == null ? 0 : voice.currentGain();
	}
}
