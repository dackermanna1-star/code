package dev.stratus.client.mixin;

import net.minecraft.world.level.Level;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

/** Raw weather state as sent by the server, without partial-tick interpolation or dimension checks. */
@Mixin(Level.class)
public interface LevelWeatherAccessor {
	@Accessor("rainLevel")
	float stratus$rainLevel();

	@Accessor("thunderLevel")
	float stratus$thunderLevel();
}
