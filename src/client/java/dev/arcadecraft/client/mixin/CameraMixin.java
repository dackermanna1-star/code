package dev.arcadecraft.client.mixin;

import dev.arcadecraft.client.camera.FocusCamera;
import net.minecraft.client.Camera;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Moves the camera in front of the machine being played. */
@Mixin(Camera.class)
abstract class CameraMixin {
	@Shadow
	private boolean detached;

	@Shadow
	protected abstract void setPosition(Vec3 position);

	@Shadow
	protected abstract void setRotation(float yRot, float xRot);

	@Inject(method = "setup", at = @At("TAIL"))
	private void arcadecraft$focus(Level level, Entity entity, boolean thirdPerson, boolean mirrored, float partialTick, CallbackInfo info) {
		Camera camera = (Camera) (Object) this;
		FocusCamera.Pose pose = FocusCamera.update(camera.position(), camera.yRot(), camera.xRot());
		if (pose != null) {
			setPosition(pose.position());
			setRotation(pose.yaw(), pose.pitch());
			// Otherwise the player's own body would stand between the camera and the machine.
			detached = false;
		}
	}
}
