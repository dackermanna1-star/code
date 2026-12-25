package dev.crumplezone.client;

import dev.crumplezone.vehicle.VehicleSpec;
import dev.crumplezone.world.CarEntity;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;
import org.joml.Quaternionf;
import org.joml.SimplexNoise;
import org.joml.Vector3f;
import org.jspecify.annotations.Nullable;

/** Cockpit and chase cameras. */
public final class CarCamera {
	public record View(Vec3 position, Quaternionf rotation) {
	}

	private static ClientCar riding;
	private static float carYaw;
	private static float lastX;
	private static float lastY;
	private static float idle;
	private static float chase;
	private static double chaseY;
	private static float speed;
	/** 0..1, how badly the camera is being shaken. */
	private static float trauma;
	private static final Vector3f sway = new Vector3f();
	private static final Vector3f push = new Vector3f();
	private static Vec3 lastVelocity = Vec3.ZERO;
	private static double last;
	private static float dt;
	private static float time;

	private CarCamera() {
	}

	@Nullable
	public static ClientCar car(@Nullable Entity e) {
		return e != null && e.getVehicle() instanceof CarEntity c && c.view instanceof ClientCar v ? v : null;
	}

	public static void shake(float amount) {
		trauma = Math.min(1, trauma + amount);
	}

	private static float yaw(ClientCar c) {
		double[] p = c.pose();
		return (float) Math.toDegrees(Math.atan2(-p[9], p[11]));
	}

	/** First thing every frame: moves the replay on and turns the rider's head along with the car. */
	public static void frame(Entity viewer) {
		double now = PlaybackClock.INSTANCE.advance();
		double t = PlaybackClock.time();
		dt = (float) Mth.clamp((t - last) / 20, 0, 0.15);
		last = t;
		time += dt;
		trauma = Math.max(0, trauma - dt * 1.5f);
		ClientCar c = car(viewer);
		if (c == null) {
			if (riding != null) {
				riding = null;
			}
			speed = Math.max(0, speed - dt * 60);
			return;
		}
		c.sample(now);
		float yaw = yaw(c);
		speed += ((float) c.velocity.length() - speed) * Math.min(1, dt * 4);
		boolean flat = Math.hypot(c.pose()[9], c.pose()[11]) > 0.35;
		if (viewer instanceof LocalPlayer me) {
			if (riding != c) {
				riding = c;
				me.setYRot(yaw);
				me.yRotO = yaw;
				me.setXRot(6);
				me.xRotO = 6;
				chase = yaw;
				chaseY = c.pose()[1];
				lastX = me.getYRot();
				lastY = me.getXRot();
				idle = 0;
			} else if (flat) {
				float d = Mth.wrapDegrees(yaw - carYaw);
				me.setYRot(me.getYRot() + d);
				me.yRotO += d;
				lastX += d;
			}
			boolean moved = Math.abs(me.getYRot() - lastX) > 0.01f || Math.abs(me.getXRot() - lastY) > 0.01f;
			idle = moved ? 0 : idle + dt;
			if (idle > 2.2f && c.velocity.length() > 5 && !Minecraft.getInstance().options.getCameraType().isFirstPerson()) {
				// Hands off the mouse: swing back behind the car.
				float k = Math.min(1, dt * 1.6f * Math.min(1, idle - 2.2f));
				float dx = Mth.wrapDegrees(yaw - me.getYRot()) * k;
				float dy = (6 - me.getXRot()) * k;
				me.setYRot(me.getYRot() + dx);
				me.yRotO += dx;
				me.setXRot(me.getXRot() + dy);
				me.xRotO += dy;
			}
			lastX = me.getYRot();
			lastY = me.getXRot();
		}
		if (flat) {
			chase += Mth.wrapDegrees(yaw - chase) * Math.min(1, dt * 5.5f);
			carYaw = yaw;
		}
	}

	/** Once per tick: how the car's acceleration throws a head around. */
	public static void tick() {
		ClientCar c = riding;
		if (c == null) {
			push.set(0);
			return;
		}
		Vec3 a = c.velocity.subtract(lastVelocity).scale(20);
		lastVelocity = c.velocity;
		double[] p = c.pose();
		push.set((float) (a.x * p[3] + a.y * p[4] + a.z * p[5]), (float) (a.x * p[6] + a.y * p[7] + a.z * p[8]), (float) (a.x * p[9] + a.y * p[10] + a.z * p[11])).mul(-0.0045f);
		push.set(Mth.clamp(push.x, -0.09f, 0.09f), Mth.clamp(push.y, -0.05f, 0.05f), Mth.clamp(push.z, -0.10f, 0.12f));
	}

	@Nullable
	public static View view(Level level, Entity viewer, boolean detached, boolean mirrored, float partial) {
		ClientCar c = car(viewer);
		if (c == null) {
			return null;
		}
		CarEntity e = c.entity;
		VehicleSpec s = c.model.spec();
		float look = viewer.getViewYRot(partial);
		float pitch = viewer.getViewXRot(partial);
		float shakeX = trauma * trauma * SimplexNoise.noise(time * 19, 1.7f);
		float shakeY = trauma * trauma * SimplexNoise.noise(time * 21, 9.1f);
		float shakeZ = trauma * trauma * SimplexNoise.noise(time * 17, 4.3f);
		if (!detached) {
			sway.lerp(push, Math.min(1, dt * 7));
			int seat = e.seatOf(viewer);
			double[] hip = s.seats[Math.min(seat, s.seats.length - 1)];
			Vec3 at = e.toWorld(hip[0] + sway.x + shakeX * 0.05, Math.min(hip[1] + 0.73, s.roofMid - 0.15) + sway.y + shakeY * 0.05, hip[2] - 0.02 + sway.z);
			float rel = Mth.wrapDegrees(look - yaw(c));
			Quaternionf q = new Quaternionf(c.rotation).rotateYXZ(Mth.PI - rel * Mth.DEG_TO_RAD, -pitch * Mth.DEG_TO_RAD, 0);
			q.rotateXYZ(shakeY * 0.05f, shakeX * 0.05f, shakeZ * 0.08f);
			return new View(at, q);
		}
		double[] p = c.pose();
		double height = s.roofMid * 0.78;
		chaseY += (p[1] - chaseY) * Math.min(1, dt * 14);
		if (Math.abs(chaseY - p[1]) > 1.2) {
			chaseY = p[1] + Math.signum(chaseY - p[1]) * 1.2;
		}
		double mid = (s.zFront + s.zRear) / 2 * 0.6;
		Vec3 centre = new Vec3(p[0] + p[9] * mid, chaseY + p[10] * mid + height, p[2] + p[11] * mid);
		float yaw = chase + Mth.wrapDegrees(look - yaw(c)) + (mirrored ? 180 : 0);
		float tilt = mirrored ? -pitch + 8 : pitch + 8;
		Quaternionf q = new Quaternionf().rotationYXZ(Mth.PI - yaw * Mth.DEG_TO_RAD, -Mth.clamp(tilt, -89, 89) * Mth.DEG_TO_RAD, 0);
		double distance = (s.zFront - s.zRear) * 1.15 + 1.2 + speed * 0.018;
		Vector3f back = new Vector3f(0, 0, 1).rotate(q);
		distance = room(level, viewer, centre, back, distance);
		q.rotateXYZ(shakeY * 0.04f, shakeX * 0.04f, shakeZ * 0.05f);
		return new View(centre.add(back.x * distance, back.y * distance, back.z * distance), q);
	}

	private static double room(Level level, Entity viewer, Vec3 from, Vector3f dir, double want) {
		for (int i = 0; i < 8; i++) {
			Vec3 a = from.add((i & 1) * 0.3 - 0.15, (i >> 1 & 1) * 0.3 - 0.15, (i >> 2 & 1) * 0.3 - 0.15);
			BlockHitResult h = level.clip(new ClipContext(a, a.add(dir.x * want, dir.y * want, dir.z * want), ClipContext.Block.VISUAL, ClipContext.Fluid.NONE, viewer));
			if (h.getType() != HitResult.Type.MISS) {
				want = Math.min(want, Math.max(0.6, h.getLocation().distanceTo(a) - 0.1));
			}
		}
		return want;
	}

	/** Widens the view with speed. */
	public static float zoom() {
		float effect = Minecraft.getInstance().options.fovEffectScale().get().floatValue();
		return 1 + effect * 0.16f * Mth.clamp((speed - 8) / 60, 0, 1);
	}

	public static void reset(@Nullable ClientLevel level) {
		riding = null;
		speed = 0;
		trauma = 0;
	}
}
