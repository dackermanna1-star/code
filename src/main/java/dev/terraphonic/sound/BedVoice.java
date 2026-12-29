package dev.terraphonic.sound;

/** A stereo loop around the listener's head, for sound that has no direction: open wind, dense rain, cave air. */
public final class BedVoice extends LoopVoice implements HeadRelative {
	private float hf = 1;
	private float targetHf = 1;

	public BedVoice(SoundFamily family) {
		super(family, 0, 0, 0);
		this.relative = true;
		this.attenuation = Attenuation.NONE;
	}

	/** High-frequency transmission, 1 outside and towards 0 behind thick walls. */
	public BedVoice brightness(float hf) {
		targetHf = Math.clamp(hf, 0.01f, 1);
		return this;
	}

	@Override
	public void tick() {
		super.tick();
		hf += (targetHf - hf) * 0.1f;
	}

	@Override
	public float filterGain() {
		return 1;
	}

	@Override
	public float filterGainHf() {
		return hf;
	}
}
