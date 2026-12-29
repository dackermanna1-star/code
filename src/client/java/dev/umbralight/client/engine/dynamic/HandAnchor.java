package dev.umbralight.client.engine.dynamic;

import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.HumanoidArm;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

/** Finds where in the world something held by an entity is, matching how the item is drawn. */
final class HandAnchor {
	private HandAnchor() {
	}

	/** True if the entity is the one whose eyes the player looks through, so its hands are drawn as an overlay. */
	static boolean isFirstPerson(LivingEntity holder, Camera camera) {
		return holder == camera.entity() && !camera.isDetached() && holder == Minecraft.getInstance().player;
	}

	static Vec3 firstPerson(Camera camera, LivingEntity holder, HumanoidArm arm, float side, float down, float forward) {
		float right = arm == HumanoidArm.RIGHT ? side : -side;
		var f = camera.forwardVector();
		var u = camera.upVector();
		var l = camera.leftVector();
		Vec3 eye = camera.position();
		Vec3 hand = eye.add(
			f.x() * forward - u.x() * down - l.x() * right, f.y() * forward - u.y() * down - l.y() * right, f.z() * forward - u.z() * down - l.z() * right
		);
		return outsideWalls(holder.level(), holder, eye, hand);
	}

	/** @param reach distance from the shoulder along the outstretched arm */
	static Vec3 thirdPerson(LivingEntity holder, HumanoidArm arm, float partialTick, Vec3 along, float reach) {
		float scale = holder.getScale();
		float yaw = Mth.rotLerp(partialTick, holder.yBodyRotO, holder.yBodyRot) * Mth.DEG_TO_RAD;
		float side = (arm == HumanoidArm.RIGHT ? 0.34F : -0.34F) * scale;
		double height = holder.getEyeHeight() - 0.24 * scale;
		Vec3 base = holder.getPosition(partialTick);
		Vec3 shoulder = base.add(-Mth.cos(yaw) * side, height, -Mth.sin(yaw) * side);
		return outsideWalls(holder.level(), holder, base.add(0.0, height, 0.0), shoulder.add(along.scale(reach * scale)));
	}

	/** Pulls a point back towards the body if the hand is stuck through a wall, or its light would start behind the wall. */
	private static Vec3 outsideWalls(Level level, LivingEntity holder, Vec3 body, Vec3 hand) {
		BlockHitResult hit = level.clip(new ClipContext(body, hand, ClipContext.Block.VISUAL, ClipContext.Fluid.NONE, holder));
		return hit.getType() == HitResult.Type.MISS ? hand : body.lerp(hit.getLocation(), 0.8);
	}
}
