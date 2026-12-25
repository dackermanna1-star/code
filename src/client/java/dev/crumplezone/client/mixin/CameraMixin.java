package dev.crumplezone.client.mixin;

import dev.crumplezone.client.CarCamera;
import net.minecraft.client.Camera;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;
import org.joml.Quaternionf;
import org.joml.Vector3f;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(Camera.class)
abstract class CameraMixin {
	@Shadow
	@Final
	private Quaternionf rotation;
	@Shadow
	@Final
	private Vector3f forwards;
	@Shadow
	@Final
	private Vector3f up;
	@Shadow
	@Final
	private Vector3f left;
	@Shadow
	private float xRot;
	@Shadow
	private float yRot;

	@Shadow
	protected abstract void setPosition(Vec3 at);

	@Inject(method = "setup", at = @At("HEAD"))
	private void crumplezone$frame(Level level, Entity entity, boolean detached, boolean mirrored, float partial, CallbackInfo ci) {
		CarCamera.frame(entity);
	}

	@Inject(method = "setup", at = @At("TAIL"))
	private void crumplezone$ride(Level level, Entity entity, boolean detached, boolean mirrored, float partial, CallbackInfo ci) {
		CarCamera.View v = CarCamera.view(level, entity, detached, mirrored, partial);
		if (v == null) {
			return;
		}
		rotation.set(v.rotation());
		forwards.set(0, 0, -1).rotate(rotation);
		up.set(0, 1, 0).rotate(rotation);
		left.set(-1, 0, 0).rotate(rotation);
		yRot = (float) Math.toDegrees(Math.atan2(-forwards.x, forwards.z));
		xRot = (float) -Math.toDegrees(Math.asin(Math.max(-1, Math.min(1, forwards.y))));
		setPosition(v.position());
	}
}
