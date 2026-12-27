package dev.wherespaceexists.mixin;

import com.llamalad7.mixinextras.injector.ModifyExpressionValue;
import dev.wherespaceexists.PlanetGeometry;
import net.minecraft.world.entity.projectile.FireworkRocketEntity;
import net.minecraft.world.level.Level;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

/** With no air in the way, the same rocket pushes an elytra much faster. */
@Mixin(FireworkRocketEntity.class)
abstract class FireworkRocketEntityMixin {
	@ModifyExpressionValue(method = "tick", at = @At(value = "CONSTANT", args = "doubleValue=1.5"))
	private double wherespaceexists$thrust(double speed) {
		FireworkRocketEntity self = (FireworkRocketEntity) (Object) this;
		return self.level().dimension() == Level.OVERWORLD ? speed * Math.min(PlanetGeometry.travelScale(self.getY()), 6.0) : speed;
	}
}
