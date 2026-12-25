package dev.arcadecraft.client.camera;

import dev.arcadecraft.block.entity.BasketballBlockEntity;
import dev.arcadecraft.block.entity.ClawMachineBlockEntity;
import dev.arcadecraft.block.entity.GameMachineBlockEntity;
import dev.arcadecraft.block.entity.WhackBlockEntity;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;

/**
 * Where the camera sits while playing: eye and target in machine space pixels plus a vertical field of view.
 */
public record Viewpoint(Vec3 eye, Vec3 target, float fov) {
	private static final Viewpoint CABINET = new Viewpoint(new Vec3(8, 25, 28.5), new Vec3(8, 18.3, 12.4), 50);
	private static final Viewpoint CLAW = new Viewpoint(new Vec3(8, 27, 41), new Vec3(8, 18.6, 9), 52);
	private static final Viewpoint WHACK = new Viewpoint(new Vec3(16, 36, 40), new Vec3(16, 15.5, 8), 56);
	private static final Viewpoint HOOPS = new Viewpoint(new Vec3(8, 27, 64), new Vec3(8, 27.5, 8), 52);

	/**
	 * @param lookX horizontal mouse position from -1 to 1; the claw machine lets players lean around the glass
	 * @param lookY vertical mouse position from -1 to 1
	 */
	public static Viewpoint of(GameMachineBlockEntity machine, float lookX, float lookY) {
		if (machine instanceof ClawMachineBlockEntity) {
			// Leaning is the only way to judge depth, exactly like walking around a real machine.
			double angle = lookX * 0.75;
			double distance = CLAW.eye.z - CLAW.target.z;
			return new Viewpoint(new Vec3(CLAW.target.x + Math.sin(angle) * distance, CLAW.eye.y - lookY * 7, CLAW.target.z + Math.cos(angle) * distance),
					CLAW.target, CLAW.fov);
		}
		if (machine instanceof WhackBlockEntity) {
			return WHACK;
		}
		if (machine instanceof BasketballBlockEntity) {
			return HOOPS;
		}
		return CABINET;
	}

	/**
	 * Intersects the ray through a screen point with a horizontal plane.
	 *
	 * @param x horizontal screen position from -1 (left) to 1 (right)
	 * @param y vertical screen position from -1 (bottom) to 1 (top)
	 * @return x and z in machine space, or null when the ray misses the plane
	 */
	public float[] pickPlane(float x, float y, float aspect, float planeY) {
		Vec3 forward = target.subtract(eye).normalize();
		Vec3 right = forward.cross(new Vec3(0, 1, 0)).normalize();
		Vec3 up = right.cross(forward);
		double scale = Math.tan(fov * Mth.DEG_TO_RAD / 2);
		Vec3 ray = forward.add(right.scale(x * scale * aspect)).add(up.scale(y * scale));
		if (ray.y > -1.0E-3) {
			return null;
		}
		double distance = (planeY - eye.y) / ray.y;
		return new float[] {(float) (eye.x + ray.x * distance), (float) (eye.z + ray.z * distance)};
	}
}
