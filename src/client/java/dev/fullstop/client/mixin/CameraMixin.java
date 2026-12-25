package dev.fullstop.client.mixin;

import dev.fullstop.client.vfx.CameraFx;
import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;
import org.joml.Quaternionf;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(Camera.class)
abstract class CameraMixin {
	@Shadow
	private float xRot;
	@Shadow
	private float yRot;
	@Shadow
	private boolean detached;
	@Shadow
	@Final
	private Quaternionf rotation;

	@Shadow
	protected abstract void setRotation(float yaw, float pitch);

	@Shadow
	protected abstract void setPosition(Vec3 pos);

	@Inject(method = "setup", at = @At("TAIL"))
	private void fullstop$direct(Level level, Entity entity, boolean detached, boolean mirrored, float partial, CallbackInfo ci) {
		if (entity == Minecraft.getInstance().player && CameraFx.cinematic(partial)) {
			CameraFx.Shot shot = CameraFx.shot(partial);
			this.detached = true;
			this.setPosition(shot.position());
			this.setRotation(shot.yaw(), shot.pitch());
		}
		float yaw = CameraFx.yaw(), pitch = CameraFx.pitch(), roll = CameraFx.roll();
		if (Math.abs(yaw) + Math.abs(pitch) + Math.abs(roll) > 0.001F) {
			this.setRotation(this.yRot + yaw, Mth.clamp(this.xRot + pitch, -90, 90));
			this.rotation.rotateZ(roll * Mth.DEG_TO_RAD);
		}
	}
}
