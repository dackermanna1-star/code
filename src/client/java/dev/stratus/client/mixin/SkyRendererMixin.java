package dev.stratus.client.mixin;

import com.llamalad7.mixinextras.injector.ModifyExpressionValue;
import com.llamalad7.mixinextras.sugar.Local;
import dev.stratus.client.StratusClient;
import net.minecraft.client.Camera;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.SkyRenderer;
import net.minecraft.client.renderer.state.SkyRenderState;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(SkyRenderer.class)
abstract class SkyRendererMixin {
	/** Sun, moon and stars fade behind the thickening clouds instead of switching off with the first drop. */
	@ModifyExpressionValue(method = "extractRenderState", at = @At(value = "INVOKE", target = "Lnet/minecraft/client/multiplayer/ClientLevel;getRainLevel(F)F"))
	private float stratus$smoothRain(float original, @Local(argsOnly = true) ClientLevel level) {
		StratusClient mod = StratusClient.get();
		return mod.isActive(level) ? mod.simulator().visualRain() : original;
	}

	@Inject(method = "extractRenderState", at = @At("RETURN"))
	private void stratus$greyOvercast(ClientLevel level, float partialTick, Camera camera, SkyRenderState state, CallbackInfo ci) {
		StratusClient mod = StratusClient.get();
		if (mod.isActive(level)) {
			state.skyColor = mod.simulator().overcastTone(state.skyColor);
		}
	}
}
