package dev.umbralight.client.mixin.sodium;

import com.llamalad7.mixinextras.injector.ModifyReturnValue;
import net.minecraft.resources.Identifier;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;

import dev.umbralight.client.shader.ShaderHooks;

@Pseudo
@Mixin(targets = "net.caffeinemc.mods.sodium.client.gl.shader.ShaderLoader", remap = false)
abstract class ShaderLoaderMixin {
	@ModifyReturnValue(method = "getShaderSource", at = @At("RETURN"))
	private static String umbralight$patch(String source, Identifier id) {
		return ShaderHooks.patchSodium(id, source);
	}
}
