package dev.fullstop.client.mixin;

import dev.fullstop.client.vfx.Pause;
import net.minecraft.client.particle.ParticleEngine;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(ParticleEngine.class)
abstract class ParticleEngineMixin {
	/** Embers and raindrops hang in the air too. */
	@Inject(method = "tick", at = @At("HEAD"), cancellable = true)
	private void fullstop$hang(CallbackInfo ci) {
		if (Pause.aroundCamera()) ci.cancel();
	}
}
