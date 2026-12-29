package dev.terraphonic.mixin;

import net.minecraft.client.resources.sounds.AbstractSoundInstance;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

/** The public getters multiply in values of the resolved sound file and crash before there is one. */
@Mixin(AbstractSoundInstance.class)
public interface AbstractSoundInstanceAccessor {
	@Accessor("volume")
	float terraphonic$volume();

	@Accessor("pitch")
	float terraphonic$pitch();
}
