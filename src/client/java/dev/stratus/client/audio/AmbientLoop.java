package dev.stratus.client.audio;

import dev.stratus.Stratus;
import net.minecraft.client.resources.sounds.AbstractSoundInstance;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.client.resources.sounds.TickableSoundInstance;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.Mth;

/** A looping background layer that follows the listener and glides towards the volume it is given. */
final class AmbientLoop extends AbstractSoundInstance implements TickableSoundInstance {
	/** Volume change per tick; a full fade takes about two seconds. */
	private static final float FADE = 0.025F;
	private static final float SILENT = 0.003F;

	private float target;
	private float targetPitch = 1.0F;
	private int silentTicks;
	private boolean stopped;

	AmbientLoop(String name, SoundSource source) {
		super(Stratus.id(name), source, SoundInstance.createUnseededRandom());
		this.looping = true;
		this.relative = true;
		this.attenuation = SoundInstance.Attenuation.NONE;
		this.volume = 0.0F;
	}

	void setTarget(float volume, float pitch) {
		this.target = Mth.clamp(volume, 0.0F, 1.0F);
		this.targetPitch = pitch;
	}

	@Override
	public void tick() {
		this.volume = Mth.clamp(this.target, this.volume - FADE, this.volume + FADE);
		this.pitch += (this.targetPitch - this.pitch) * 0.05F;
		this.silentTicks = this.volume < SILENT ? this.silentTicks + 1 : 0;
		// Release the audio channel once the layer has been inaudible for a while.
		if (this.silentTicks > 60) {
			this.stopped = true;
		}
	}

	@Override
	public boolean canStartSilent() {
		return true;
	}

	@Override
	public boolean isStopped() {
		return this.stopped;
	}
}
