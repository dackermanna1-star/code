package dev.crumplezone.client.mixin;

import com.llamalad7.mixinextras.injector.ModifyReturnValue;
import dev.crumplezone.client.CarCamera;
import net.minecraft.client.Camera;
import net.minecraft.client.renderer.GameRenderer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

@Mixin(GameRenderer.class)
abstract class GameRendererMixin {
	@ModifyReturnValue(method = "getFov", at = @At("RETURN"))
	private float crumplezone$speed(float fov, Camera camera, float partial, boolean world) {
		return world ? fov * CarCamera.zoom() : fov;
	}
}
