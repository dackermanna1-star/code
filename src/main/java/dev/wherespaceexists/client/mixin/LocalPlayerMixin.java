package dev.wherespaceexists.client.mixin;

import com.llamalad7.mixinextras.injector.ModifyExpressionValue;
import dev.wherespaceexists.PlanetGeometry;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.world.level.Level;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

@Mixin(LocalPlayer.class)
abstract class LocalPlayerMixin {
	/** Rising and sinking use their own speed, separate from {@code Player.getFlyingSpeed}. */
	@ModifyExpressionValue(method = "aiStep", at = @At(value = "INVOKE", target = "Lnet/minecraft/world/entity/player/Abilities;getFlyingSpeed()F"))
	private float wherespaceexists$climbFasterHigherUp(float speed) {
		LocalPlayer self = (LocalPlayer) (Object) this;
		return self.level().dimension() == Level.OVERWORLD ? speed * (float) PlanetGeometry.travelScale(self.getY()) : speed;
	}
}
