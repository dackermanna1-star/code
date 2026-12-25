package com.casinocraft.client.mixin;

import com.casinocraft.client.MachineCamera;
import net.minecraft.client.Camera;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Moves the camera in front of the machine while its interface is open. */
@Mixin(Camera.class)
abstract class CameraMixin {
	@Shadow
	private boolean detached;
	@Shadow
	private float xRot;
	@Shadow
	private float yRot;
	@Shadow
	private Vec3 position;

	@Shadow
	protected abstract void setRotation(float yRot, float xRot);

	@Shadow
	protected abstract void setPosition(Vec3 position);

	@Inject(method = "setup", at = @At("TAIL"))
	private void casinocraft$frameMachine(Level level, Entity entity, boolean detached, boolean mirrored, float partialTick, CallbackInfo ci) {
		MachineCamera.Pose pose = MachineCamera.pose(this.position, this.yRot, this.xRot, partialTick);
		if (pose != null) {
			this.setRotation(pose.yRot(), pose.xRot());
			this.setPosition(pose.position());
			// The player's own body would block the view.
			this.detached = false;
		}
	}
}
