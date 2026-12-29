package dev.stratus.client.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import dev.stratus.client.StratusClient;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.entity.LightningBolt;
import net.minecraft.world.level.Level;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;

/** Hands strikes over to the lightning director, which adds the flicker, the lit landscape and distance-delayed thunder. */
@Mixin(LightningBolt.class)
abstract class LightningBoltMixin {
	@Shadow
	public long seed;

	@WrapOperation(method = "tick", at = @At(value = "INVOKE",
			target = "Lnet/minecraft/world/level/Level;playLocalSound(DDDLnet/minecraft/sounds/SoundEvent;Lnet/minecraft/sounds/SoundSource;FFZ)V"))
	private void stratus$replaceThunder(Level level, double x, double y, double z, SoundEvent sound, SoundSource source, float volume, float pitch,
			boolean distanceDelay, Operation<Void> original) {
		if (level instanceof ClientLevel clientLevel && StratusClient.get().replacesLightning(clientLevel)) {
			if (sound == SoundEvents.LIGHTNING_BOLT_THUNDER) {
				StratusClient.get().onLightning(x, y, z, this.seed);
			}
		} else {
			original.call(level, x, y, z, sound, source, volume, pitch, distanceDelay);
		}
	}

	@WrapOperation(method = "tick", at = @At(value = "INVOKE", target = "Lnet/minecraft/world/level/Level;setSkyFlashTime(I)V"))
	private void stratus$replaceFlash(Level level, int ticks, Operation<Void> original) {
		if (!(level instanceof ClientLevel clientLevel) || !StratusClient.get().replacesLightning(clientLevel)) {
			original.call(level, ticks);
		}
	}
}
