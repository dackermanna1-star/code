package dev.stratus.client.mixin;

import dev.stratus.client.StratusClient;
import net.minecraft.client.Camera;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.WeatherEffectRenderer;
import net.minecraft.client.renderer.state.WeatherRenderState;
import net.minecraft.server.level.ParticleStatus;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Turns off the textured rain sheets, their per-frame block queries, the splash particles and the rain sound. */
@Mixin(WeatherEffectRenderer.class)
abstract class WeatherEffectRendererMixin {
	@Inject(method = "extractRenderState", at = @At("HEAD"), cancellable = true)
	private void stratus$skipRainSheets(Level level, int ticks, float partialTick, Vec3 camera, WeatherRenderState state, CallbackInfo ci) {
		if (level instanceof ClientLevel clientLevel && StratusClient.get().isActive(clientLevel)) {
			state.intensity = 0.0F;
			ci.cancel();
		}
	}

	@Inject(method = "tickRainParticles", at = @At("HEAD"), cancellable = true)
	private void stratus$skipRainParticles(ClientLevel level, Camera camera, int ticks, ParticleStatus status, int radius, CallbackInfo ci) {
		if (StratusClient.get().isActive(level)) {
			ci.cancel();
		}
	}
}
