package dev.stratus.client.mixin;

import com.llamalad7.mixinextras.injector.ModifyExpressionValue;
import com.llamalad7.mixinextras.injector.ModifyReturnValue;
import com.llamalad7.mixinextras.sugar.Local;
import dev.stratus.client.StratusClient;
import dev.stratus.client.config.StratusConfig;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.fog.environment.AtmosphericFogEnvironment;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

@Mixin(AtmosphericFogEnvironment.class)
abstract class AtmosphericFogEnvironmentMixin {
	@ModifyExpressionValue(method = "getBaseColor", at = @At(value = "INVOKE", target = "Lnet/minecraft/client/multiplayer/ClientLevel;getRainLevel(F)F"))
	private float stratus$smoothRain(float original, @Local(argsOnly = true) ClientLevel level) {
		StratusClient mod = StratusClient.get();
		return mod.isActive(level) ? mod.simulator().visualRain() : original;
	}

	@ModifyExpressionValue(method = "getBaseColor", at = @At(value = "INVOKE", target = "Lnet/minecraft/client/multiplayer/ClientLevel;getThunderLevel(F)F"))
	private float stratus$smoothThunder(float original, @Local(argsOnly = true) ClientLevel level) {
		StratusClient mod = StratusClient.get();
		return mod.isActive(level) ? mod.simulator().visualThunder() : original;
	}

	@ModifyReturnValue(method = "getBaseColor", at = @At("RETURN"))
	private int stratus$greyOvercast(int original, @Local(argsOnly = true) ClientLevel level) {
		StratusClient mod = StratusClient.get();
		return mod.isActive(level) ? mod.simulator().overcastTone(original) : original;
	}

	/** The ray-marched rain curtains replace the distance fog that vanilla pulls in while it rains. */
	@ModifyExpressionValue(method = "updateRainFogState", at = @At(value = "INVOKE", target = "Lnet/minecraft/client/multiplayer/ClientLevel;getRainLevel(F)F"))
	private float stratus$replaceRainFog(float original, @Local(argsOnly = true) ClientLevel level) {
		return StratusClient.get().isActive(level) && StratusConfig.get().fogQuality != StratusConfig.FogQuality.OFF ? 0.0F : original;
	}
}
