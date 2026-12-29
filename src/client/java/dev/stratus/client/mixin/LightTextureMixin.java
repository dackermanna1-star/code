package dev.stratus.client.mixin;

import dev.stratus.client.StratusClient;
import net.minecraft.client.renderer.LightTexture;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyArg;

@Mixin(LightTexture.class)
abstract class LightTextureMixin {
	/** The second value of the light map uniforms is the skylight strength. Lightning raises it for a few frames. */
	@ModifyArg(method = "updateLightTexture", at = @At(value = "INVOKE", ordinal = 1,
			target = "Lcom/mojang/blaze3d/buffers/Std140Builder;putFloat(F)Lcom/mojang/blaze3d/buffers/Std140Builder;"))
	private float stratus$addLightning(float skyLight) {
		return Math.min(skyLight + StratusClient.get().skyFlash(), Math.max(skyLight, 1.0F));
	}
}
