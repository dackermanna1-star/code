package dev.crumplezone.client.mixin;

import dev.crumplezone.client.CarCamera;
import dev.crumplezone.client.FrameStart;
import dev.crumplezone.entity.CarEntity;
import net.minecraft.client.Camera;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix3f;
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
	private Vector3f forwards;
	@Shadow
	@Final
	private Vector3f up;
	@Shadow
	@Final
	private Vector3f left;
	@Shadow
	@Final
	private Quaternionf rotation;

	@Shadow
	protected abstract void setRotation(float yaw, float pitch);

	@Shadow
	protected abstract void setPosition(Vec3 position);

	@Inject(method = "setup", at = @At("HEAD"))
	private void crumplezone$beginFrame(CallbackInfo info) {
		FrameStart.run();
	}

	@Inject(method = "setup", at = @At("TAIL"))
	private void crumplezone$rideAlong(Level level, Entity entity, boolean detached, boolean mirrored, float partial, CallbackInfo info) {
		if (!(entity.getVehicle() instanceof CarEntity car)) {
			return;
		}

		CarCamera.View view = CarCamera.view(car, entity, detached, mirrored, partial);

		if (view == null) {
			return;
		}

		Vector3f f = view.forward;
		// The angles are only approximate once the camera rolls, but some things read them.
		this.setRotation((float) Math.toDegrees(Math.atan2(-f.x, f.z)), (float) -Math.toDegrees(Math.asin(Mth.clamp(f.y, -1, 1))));
		this.forwards.set(f);
		this.up.set(view.up);
		view.up.cross(f, this.left).normalize();
		this.rotation.setFromNormalized(new Matrix3f(-this.left.x, -this.left.y, -this.left.z, view.up.x, view.up.y, view.up.z, -f.x, -f.y, -f.z));
		this.setPosition(view.position);
	}
}
