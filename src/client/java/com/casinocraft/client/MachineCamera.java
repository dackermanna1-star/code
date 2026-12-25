package com.casinocraft.client;

import com.casinocraft.block.entity.MachineBlockEntity;
import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.util.Mth;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;
import org.joml.Vector3f;
import org.jspecify.annotations.Nullable;

/**
 * Glides from the player's eyes to a view of the machine and back, and translates the mouse cursor into rays.
 *
 * <p>The field of view is computed so that a given area of the machine always fits into the part of the window that is
 * not covered by the control panel, whatever the window size and however close a wall forces the camera.
 */
public final class MachineCamera {
	private static final int TRANSITION_TICKS = 9;
	private static final double WALL_MARGIN = 0.15;
	private static final float MAX_FOV = 110;

	/**
	 * What to show, in machine space.
	 *
	 * @param focus  centre of the framed area
	 * @param start  point outside the machine on the way from the focus to the eye
	 * @param eye    preferred camera position
	 * @param width  size of the area that has to be visible, across the view
	 * @param height size of the area that has to be visible, along the view's vertical axis
	 */
	public record View(Vec3 focus, Vec3 start, Vec3 eye, double width, double height) {
	}

	public record Pose(Vec3 position, float yRot, float xRot) {
	}

	/** A ray in world space. */
	public record Ray(Vec3 origin, Vec3 direction) {
	}

	private static @Nullable MachineBlockEntity machine;
	private static @Nullable View view;
	private static double coveredFraction;
	private static boolean entering;
	private static int progress;
	private static int previousProgress;
	private static float lastFov = 70;

	private MachineCamera() {
	}

	/** Starts moving towards a machine. {@code covered} is the fraction of the window height hidden by the interface. */
	public static void enter(MachineBlockEntity target, View targetView, double covered) {
		machine = target;
		view = targetView;
		coveredFraction = Mth.clamp(covered, 0, 0.6);
		entering = ClientConfig.get().cinematicCamera;
	}

	public static void leave() {
		entering = false;
	}

	static void reset() {
		machine = null;
		view = null;
		entering = false;
		progress = 0;
		previousProgress = 0;
	}

	static void tick() {
		previousProgress = progress;
		progress = Mth.clamp(progress + (entering ? 1 : -1), 0, TRANSITION_TICKS);
		if (machine != null && (machine.isRemoved() || machine.getLevel() != Minecraft.getInstance().level)) {
			reset();
		}
	}

	public static boolean isActive() {
		return machine != null && progress + previousProgress > 0;
	}

	private static double blend(float partialTick) {
		double t = Mth.lerp(partialTick, previousProgress, progress) / TRANSITION_TICKS;
		return t * t * t * (t * (t * 6 - 15) + 10);
	}

	private static Vec3 toWorld(MachineBlockEntity target, Vec3 point) {
		return target.at(point.x, point.y, point.z);
	}

	/** Camera position in the world, moved closer if a wall is in the way. */
	private static Vec3 eye(MachineBlockEntity target, View current) {
		Minecraft minecraft = Minecraft.getInstance();
		Vec3 start = toWorld(target, current.start());
		Vec3 eye = toWorld(target, current.eye());
		if (minecraft.level == null || minecraft.player == null) {
			return eye;
		}
		HitResult hit = minecraft.level.clip(new ClipContext(start, eye, ClipContext.Block.VISUAL, ClipContext.Fluid.NONE, minecraft.player));
		if (hit.getType() == HitResult.Type.MISS) {
			return eye;
		}
		double free = Math.max(hit.getLocation().distanceTo(start) - WALL_MARGIN, 0);
		return start.add(eye.subtract(start).normalize().scale(free));
	}

	/** Half height of the image plane at distance 1 that shows the whole framed area. */
	private static double halfPlane(View current, double distance) {
		var window = Minecraft.getInstance().getWindow();
		double aspect = Math.max((double) window.getWidth() / Math.max(window.getHeight(), 1), 0.1);
		double forHeight = current.height() / 16 / (2 * distance * (1 - coveredFraction));
		double forWidth = current.width() / 16 / (2 * distance * aspect);
		return Math.min(Math.max(forHeight, forWidth), Math.tan(Math.toRadians(MAX_FOV / 2)));
	}

	/** Blends the camera set up by vanilla towards the machine. Returns null if nothing has to change. */
	public static @Nullable Pose pose(Vec3 position, float yRot, float xRot, float partialTick) {
		if (!isActive()) {
			return null;
		}
		Vec3 eye = eye(machine, view);
		Vec3 look = toWorld(machine, view.focus()).subtract(eye);
		double tilt = Math.atan(coveredFraction * halfPlane(view, look.length()));
		float targetYRot = (float) Math.toDegrees(Math.atan2(-look.x, look.z));
		if (look.horizontalDistanceSqr() < 1.0E-6) {
			targetYRot = machine.facing().getOpposite().toYRot();
		}
		// Looking a little lower than the focus moves it into the middle of the uncovered area.
		float targetXRot = (float) Math.toDegrees(Math.atan2(-look.y, look.horizontalDistance()) + tilt);
		float blend = (float) blend(partialTick);
		return new Pose(position.lerp(eye, blend), Mth.rotLerp(blend, yRot, targetYRot), Mth.lerp(blend, xRot, Math.min(targetXRot, 90)));
	}

	/** Blends the field of view and remembers the result for {@link #ray}. */
	public static float fov(float fov, float partialTick) {
		float result = fov;
		if (isActive()) {
			double distance = toWorld(machine, view.focus()).distanceTo(eye(machine, view));
			result = Mth.lerp((float) blend(partialTick), fov, (float) Math.toDegrees(2 * Math.atan(halfPlane(view, distance))));
		}
		lastFov = result;
		return result;
	}

	/** The line of sight through a point of the window, given in interface coordinates. */
	public static Ray ray(double mouseX, double mouseY) {
		Minecraft minecraft = Minecraft.getInstance();
		Camera camera = minecraft.gameRenderer.getMainCamera();
		var window = minecraft.getWindow();
		double half = Math.tan(Math.toRadians(lastFov / 2));
		double aspect = (double) window.getWidth() / window.getHeight();
		double x = (mouseX / window.getGuiScaledWidth() * 2 - 1) * half * aspect;
		double y = (1 - mouseY / window.getGuiScaledHeight() * 2) * half;
		Vector3f direction = new Vector3f((float) x, (float) y, -1).rotate(camera.rotation());
		return new Ray(camera.position(), new Vec3(direction).normalize());
	}
}
