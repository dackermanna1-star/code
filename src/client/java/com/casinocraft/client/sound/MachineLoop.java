package com.casinocraft.client.sound;

import com.casinocraft.block.entity.MachineBlockEntity;
import com.casinocraft.client.ClientConfig;
import net.minecraft.client.resources.sounds.AbstractTickableSoundInstance;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.phys.Vec3;

/** Looping sound that follows the state of a machine and fades out when the machine falls silent. */
final class MachineLoop extends AbstractTickableSoundInstance {
	private static final float FADE = 0.12F;

	/** What a loop should sound like right now. A volume of zero ends it. */
	record Level(float volume, float pitch) {
		static final Level SILENT = new Level(0, 1);
	}

	interface Source {
		Level level();
	}

	private final MachineBlockEntity machine;
	private final Source source;

	MachineLoop(MachineBlockEntity machine, SoundEvent sound, Source source) {
		super(sound, SoundSource.BLOCKS, SoundInstance.createUnseededRandom());
		this.machine = machine;
		this.source = source;
		this.looping = true;
		this.volume = 0.01F;
		this.pitch = source.level().pitch();
		Vec3 position = machine.center();
		this.x = position.x;
		this.y = position.y;
		this.z = position.z;
	}

	@Override
	public boolean canStartSilent() {
		return true;
	}

	@Override
	public void tick() {
		Level level = this.machine.isRemoved() ? Level.SILENT : this.source.level();
		float wanted = level.volume() * ClientConfig.get().ambienceVolume;
		this.volume += Math.clamp(wanted - this.volume, -FADE, FADE);
		if (level.volume() > 0) {
			this.pitch = level.pitch();
		} else if (this.volume < 0.01F) {
			this.stop();
		}
	}
}
