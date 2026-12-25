package dev.arcadecraft.client.camera;

import dev.arcadecraft.block.entity.GameMachineBlockEntity;
import net.minecraft.client.Minecraft;
import net.minecraft.util.Mth;
import net.minecraft.util.Util;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/** Glides the camera from the player's eyes to a machine and back. Purely visual; the player never moves. */
public final class FocusCamera {
	private static final float GLIDE_SECONDS = 0.45F;

	private static @Nullable GameMachineBlockEntity machine;
	private static boolean engaged;
	private static float progress;
	private static float lookX;
	private static float lookY;
	private static float smoothX;
	private static float smoothY;
	private static long lastUpdate;
	private static @Nullable Pose goal;
	private static float goalFov = 70;

	public record Pose(Vec3 position, float yaw, float pitch) {
	}

	private FocusCamera() {
	}

	public static void engage(GameMachineBlockEntity target) {
		machine = target;
		engaged = true;
		lookX = lookY = smoothX = smoothY = 0;
		lastUpdate = Util.getMillis();
	}

	public static void release() {
		engaged = false;
	}

	/** Drops the focus at once, for disconnects and dimension changes. */
	public static void reset() {
		machine = null;
		engaged = false;
		progress = 0;
		goal = null;
	}

	/** True from the moment the glide starts until the camera is back at the player's eyes. */
	public static boolean active() {
		return machine != null;
	}

	/** Mouse position from -1 to 1 on both axes, used to lean around the claw machine. */
	public static void look(float x, float y) {
		lookX = x;
		lookY = y;
	}

	public static float blendFov(float playerFov) {
		return Mth.lerp(eased(), playerFov, goalFov);
	}

	private static float eased() {
		return progress * progress * (3 - 2 * progress);
	}

	/**
	 * Advances the glide.
	 *
	 * @return the camera pose to use, or null when the player's own view applies
	 */
	public static @Nullable Pose update(Vec3 eye, float yaw, float pitch) {
		if (machine == null) {
			return null;
		}
		long now = Util.getMillis();
		float seconds = Math.min(0.1F, (now - lastUpdate) / 1000F);
		lastUpdate = now;
		progress = Mth.clamp(progress + (engaged ? seconds : -seconds) / GLIDE_SECONDS, 0, 1);
		if (!engaged && progress == 0 || machine.isRemoved()) {
			reset();
			return null;
		}
		float follow = 1 - (float) Math.exp(-seconds * 9);
		smoothX += (lookX - smoothX) * follow;
		smoothY += (lookY - smoothY) * follow;
		if (engaged || goal == null) {
			Viewpoint view = Viewpoint.of(machine, smoothX, smoothY);
			goal = pose(machine, view);
			goalFov = view.fov();
		}
		float t = eased();
		return new Pose(eye.lerp(goal.position, t), yaw + Mth.wrapDegrees(goal.yaw - yaw) * t, Mth.lerp(t, pitch, goal.pitch));
	}

	private static Pose pose(GameMachineBlockEntity machine, Viewpoint view) {
		Vec3 target = machine.toWorld(view.target().x, view.target().y, view.target().z);
		Vec3 position = machine.toWorld(view.eye().x, view.eye().y, view.eye().z);
		Vec3 direction = target.subtract(position).normalize();
		float yaw = (float) (Mth.atan2(direction.z, direction.x) * Mth.RAD_TO_DEG) - 90;
		float pitch = (float) -(Math.asin(direction.y) * Mth.RAD_TO_DEG);
		// Keep the camera out of a wall standing right behind the player.
		Vec3 front = machine.toWorld(machine.layout().width() * 8, view.eye().y, machine.layout().depth() * 16 + 3);
		Minecraft minecraft = Minecraft.getInstance();
		if (minecraft.level != null && minecraft.player != null) {
			BlockHitResult hit = minecraft.level.clip(new ClipContext(front, position, ClipContext.Block.VISUAL, ClipContext.Fluid.NONE, minecraft.player));
			if (hit.getType() != HitResult.Type.MISS) {
				position = hit.getLocation().add(front.subtract(position).normalize().scale(0.15));
			}
		}
		return new Pose(position, yaw, pitch);
	}
}
