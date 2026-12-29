package dev.umbralight.client.mixin.sodium;

import java.util.function.Function;

import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import dev.umbralight.client.engine.LightingEngine;
import dev.umbralight.client.gl.ReservedBindings;

@Pseudo
@Mixin(targets = "net.caffeinemc.mods.sodium.client.gl.shader.GlProgram", remap = false)
abstract class GlProgramMixin {
	@Inject(method = "<init>", at = @At("TAIL"))
	private void umbralight$attach(int program, Function<?, ?> interfaceFactory, CallbackInfo ci) {
		if (ReservedBindings.attach(program)) {
			LightingEngine.get().prepareBindings();
		}
	}
}
