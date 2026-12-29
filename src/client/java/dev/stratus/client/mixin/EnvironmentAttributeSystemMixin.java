package dev.stratus.client.mixin;

import com.llamalad7.mixinextras.injector.ModifyExpressionValue;
import com.llamalad7.mixinextras.sugar.Local;
import dev.stratus.client.StratusClient;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.world.attribute.EnvironmentAttributeSystem;
import net.minecraft.world.attribute.WeatherAttributes;
import net.minecraft.world.level.Level;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

/**
 * Feeds the simulated, slowly changing rain level into the sky colour, skylight and fog colour attributes of the
 * client. Server levels keep their own system untouched, so mob spawning and other gameplay rules do not change.
 */
@Mixin(EnvironmentAttributeSystem.class)
abstract class EnvironmentAttributeSystemMixin {
	@ModifyExpressionValue(method = "addDefaultLayers", at = @At(value = "INVOKE",
			target = "Lnet/minecraft/world/attribute/WeatherAttributes$WeatherAccess;from(Lnet/minecraft/world/level/Level;)Lnet/minecraft/world/attribute/WeatherAttributes$WeatherAccess;"))
	private static WeatherAttributes.WeatherAccess stratus$useSimulatedWeather(WeatherAttributes.WeatherAccess original, @Local(argsOnly = true) Level level) {
		if (!(level instanceof ClientLevel clientLevel)) {
			return original;
		}

		return new WeatherAttributes.WeatherAccess() {
			@Override
			public float rainLevel() {
				StratusClient mod = StratusClient.get();
				return mod.isActive(clientLevel) ? mod.simulator().visualRain() : original.rainLevel();
			}

			@Override
			public float thunderLevel() {
				StratusClient mod = StratusClient.get();
				return mod.isActive(clientLevel) ? mod.simulator().visualThunder() : original.thunderLevel();
			}
		};
	}
}
