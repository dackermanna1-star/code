package dev.fullstop.test.mixin;

import dev.fullstop.test.Orbit;
import net.minecraft.client.Camera;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Lets the gallery photograph the player from any side. */
@Mixin(value = Camera.class, priority = 2000)
abstract class CameraMixin {
	@Shadow
	private boolean detached;

	@Shadow
	protected abstract void setRotation(float yaw, float pitch);

	@Shadow
	protected abstract void setPosition(Vec3 pos);

	@Inject(method = "setup", at = @At("TAIL"))
	private void orbit(Level level, Entity e, boolean detached, boolean mirrored, float partial, CallbackInfo ci) {
		if (Orbit.distance <= 0) return;
		this.detached = true;
		float yaw = e.getViewYRot(partial) + Orbit.yaw;
		Vec3 back = Vec3.directionFromRotation(Orbit.pitch, yaw).scale(-Orbit.distance);
		this.setPosition(e.getPosition(partial).add(0, Orbit.height, 0).add(back));
		this.setRotation(yaw, Orbit.pitch);
	}
}
