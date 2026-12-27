package dev.wherespaceexists.mixin;

import com.llamalad7.mixinextras.injector.ModifyExpressionValue;
import com.llamalad7.mixinextras.injector.ModifyReturnValue;
import dev.wherespaceexists.PlanetGeometry;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;

/** Thin air: less drag, less lift, less weight. Nothing changes below the clouds. */
@Mixin(LivingEntity.class)
abstract class LivingEntityMixin extends Entity {
	private LivingEntityMixin(EntityType<?> type, Level level) {
		super(type, level);
	}

	@Shadow
	protected abstract double getEffectiveGravity();

	/** 1 in ordinary air, 0 in vacuum. */
	@Unique
	private float wherespaceexists$airGrip() {
		return this.level().dimension() == Level.OVERWORLD ? (float) PlanetGeometry.airGrip(this.getY()) : 1.0F;
	}

	@ModifyReturnValue(method = "getDefaultGravity", at = @At("RETURN"))
	private double wherespaceexists$weakenGravity(double gravity) {
		return this.level().dimension() == Level.OVERWORLD ? gravity * PlanetGeometry.gravityFactor(this.getY()) : gravity;
	}

	@ModifyExpressionValue(method = "travelInAir", at = {@At(value = "CONSTANT", args = "floatValue=0.91"), @At(value = "CONSTANT", args = "floatValue=0.98")})
	private float wherespaceexists$reduceDrag(float kept) {
		if ((Object) this instanceof Player player && player.getAbilities().flying) {
			return kept;
		}
		return Mth.lerp(this.wherespaceexists$airGrip(), 0.995F, kept);
	}

	/** Vanilla slows a client's fall where chunks are missing. Above the world there is nothing to wait for. */
	@ModifyExpressionValue(method = "travelInAir", at = @At(value = "INVOKE", target = "Lnet/minecraft/world/level/Level;hasChunkAt(Lnet/minecraft/core/BlockPos;)Z"))
	private boolean wherespaceexists$fallFreely(boolean loaded) {
		return loaded || this.getY() > this.level().getMaxY() + 16;
	}

	@ModifyReturnValue(method = "updateFallFlyingMovement", at = @At("RETURN"))
	private Vec3 wherespaceexists$coast(Vec3 gliding, Vec3 before) {
		float grip = this.wherespaceexists$airGrip();
		return grip >= 1.0F ? gliding : before.add(0.0, -this.getEffectiveGravity(), 0.0).lerp(gliding, grip);
	}
}
