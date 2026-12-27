package dev.wherespaceexists.client.mixin;

import dev.wherespaceexists.client.planet.PlanetRenderer;
import net.minecraft.client.renderer.WeatherEffectRenderer;
import net.minecraft.client.renderer.state.WeatherRenderState;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Rain falls from the clouds, so there is none above them. */
@Mixin(WeatherEffectRenderer.class)
abstract class WeatherEffectRendererMixin {
	@Inject(method = "extractRenderState", at = @At("HEAD"), cancellable = true)
	private void wherespaceexists$leaveRainBelow(Level level, int ticks, float partialTick, Vec3 camera, WeatherRenderState state, CallbackInfo ci) {
		if (PlanetRenderer.get().isDrawing() && camera.y > 230.0) {
			state.intensity = 0.0F;
			ci.cancel();
		}
	}
}
