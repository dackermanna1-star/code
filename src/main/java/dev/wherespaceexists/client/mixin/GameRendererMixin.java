package dev.wherespaceexists.client.mixin;

import com.llamalad7.mixinextras.injector.ModifyReturnValue;
import dev.wherespaceexists.client.planet.PlanetRenderer;
import net.minecraft.client.renderer.GameRenderer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

@Mixin(GameRenderer.class)
abstract class GameRendererMixin {
	/** At short render distances the far plane would slice off the ground before the planet has taken over from it. */
	@ModifyReturnValue(method = "getDepthFar", at = @At("RETURN"))
	private float wherespaceexists$reachTheGround(float far) {
		return PlanetRenderer.get().isDrawing() ? Math.max(far, 1536.0F) : far;
	}
}
