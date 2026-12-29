package dev.criticality.client.sound;

import dev.criticality.entity.NuclearDeviceEntity;
import dev.criticality.registry.ModSounds;
import net.minecraft.client.resources.sounds.AbstractTickableSoundInstance;
import net.minecraft.sounds.SoundSource;

/** Whistle of an air-dropped device. Follows the entity and rises in volume as it picks up speed. */
public final class FallingDeviceSound extends AbstractTickableSoundInstance {
	private final NuclearDeviceEntity device;

	public FallingDeviceSound(NuclearDeviceEntity device) {
		super(ModSounds.DEVICE_FALL, SoundSource.BLOCKS, device.getRandom());
		this.device = device;
		this.volume = 5.0F;
		this.pitch = 1.1F;
		follow();
	}

	private void follow() {
		x = device.getX();
		y = device.getY();
		z = device.getZ();
	}

	@Override
	public void tick() {
		if (device.isRemoved()) {
			stop();
			return;
		}
		follow();
		pitch = Math.max(pitch - 0.0012F, 0.7F);
	}
}
