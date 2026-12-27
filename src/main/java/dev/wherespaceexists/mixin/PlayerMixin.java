package dev.wherespaceexists.mixin;

import com.llamalad7.mixinextras.injector.ModifyReturnValue;
import dev.wherespaceexists.PlanetGeometry;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.Level;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

@Mixin(Player.class)
abstract class PlayerMixin {
	@ModifyReturnValue(method = "getFlyingSpeed", at = @At("RETURN"))
	private float wherespaceexists$flyFasterHigherUp(float speed) {
		Player self = (Player) (Object) this;
		return self.getAbilities().flying && self.level().dimension() == Level.OVERWORLD ? speed * (float) PlanetGeometry.travelScale(self.getY()) : speed;
	}
}
