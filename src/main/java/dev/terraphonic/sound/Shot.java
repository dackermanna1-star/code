package dev.terraphonic.sound;

import net.minecraft.client.resources.sounds.AbstractSoundInstance;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.client.sounds.SoundManager;
import net.minecraft.client.sounds.WeighedSoundEvents;
import net.minecraft.sounds.SoundSource;

/** A single positioned sound. */
public final class Shot extends AbstractSoundInstance {
	public final SoundFamily family;
	private final String caption;

	/** @param caption subtitle key replacing the family's own, or null */
	public Shot(SoundFamily family, SoundSource source, double x, double y, double z, float volume, float pitch, String caption) {
		super(family.event, source, SoundInstance.createUnseededRandom());
		this.family = family;
		this.x = x;
		this.y = y;
		this.z = z;
		this.volume = volume;
		this.pitch = pitch;
		this.caption = caption;
	}

	@Override
	public WeighedSoundEvents resolve(SoundManager manager) {
		WeighedSoundEvents events = super.resolve(manager);
		// From here on the engine only reads the subtitle from what we return.
		return events == null || caption == null ? events : new WeighedSoundEvents(identifier, caption);
	}
}
