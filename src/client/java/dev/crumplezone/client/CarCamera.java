package dev.crumplezone.client;

import dev.crumplezone.config.Config;
import dev.crumplezone.entity.CarEntity;
import net.minecraft.client.Minecraft;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;
import org.joml.Vector3f;
import org.jspecify.annotations.Nullable;

/** Places the camera at the driver's eyes, or behind the car. */
public final class CarCamera {
	/** Where the camera is and which way it faces, as unit vectors. */
	public static final class View {
		public Vec3 position = Vec3.ZERO;
		public final Vector3f forward = new Vector3f();
		public final Vector3f up = new Vector3f();
	}

	private static final View VIEW = new View();
	private static float chase;
	private static float distance;
	private static long last;
	@Nullable
	private static CarEntity following;
	private static float shake;
	private static float shakeTime;

	private CarCamera() {
	}

	/** Rattles the camera after a knock, from 0 to 1. */
	static void shake(float amount) {
		shake = Math.max(shake, Math.min(1, amount));
	}

	@Nullable
	public static View view(CarEntity entity, Entity viewer, boolean detached, boolean mirrored, float partial) {
		ClientCar car = ClientCar.of(entity);

		if (car == null) {
			return null;
		}

		car.prepare();

		if (car.shown == null) {
			return null;
		}

		long now = System.nanoTime();
		float dt = Math.min(0.2f, (now - last) / 1e9f);
		last = now;
		float[] r = car.shown.axes;
		float heading = heading(car);

		if (following != entity) {
			following = entity;
			chase = heading;
			distance = 3;
		}

		// The player's own yaw turns with the car tick by tick; what is left over is where they are looking.
		float look = viewer.getViewYRot(partial) - Mth.lerp(partial, car.headingBefore, car.heading);
		float pitch = viewer.getViewXRot(partial);

		if (CarControls.LOOK_BACK.isDown()) {
			look += 180;
		}

		shake *= (float) Math.exp(-dt * 4.5f);
		shakeTime += dt;
		float jitterYaw = shake * Mth.sin(shakeTime * 71) * 1.7f;
		float jitterPitch = shake * Mth.sin(shakeTime * 57 + 1) * 1.7f;

		if (detached) {
			chase += Mth.wrapDegrees(heading - chase) * (1 - (float) Math.exp(-dt * 6.5f));
			orbit(car, chase + look + jitterYaw + (mirrored ? 180 : 0), (mirrored ? -pitch : pitch) + 7 + jitterPitch, dt);
		} else {
			seat(car, viewer, r, heading, look + jitterYaw, pitch + jitterPitch);
		}

		return VIEW;
	}

	/** Compass heading of the shape on screen, in degrees. */
	private static float heading(ClientCar car) {
		float[] r = car.shown.axes;

		if (Math.abs(r[7]) > 0.96f) {
			return chase;
		}

		return (float) Math.toDegrees(Math.atan2(-r[6], r[8]));
	}

	private static void seat(ClientCar car, Entity viewer, float[] r, float heading, float look, float pitch) {
		int seat = Math.max(0, car.entity.getPassengers().indexOf(viewer));
		double[] s = car.model.seats[Math.min(seat, car.model.seats.length - 1)];
		double roof = car.model.spec.roof.at(s[2] + 0.1);
		VIEW.position = car.point(s[0] * 0.98, Math.min(s[1] + 0.70, roof - 0.17), s[2] + 0.12);
		float a = look * Mth.DEG_TO_RAD;
		float p = pitch * Mth.DEG_TO_RAD;
		Vector3f left;
		Vector3f up;
		Vector3f ahead;

		if (Config.client().cameraTilt) {
			left = new Vector3f(r[0], r[1], r[2]);
			up = new Vector3f(r[3], r[4], r[5]);
			ahead = new Vector3f(r[6], r[7], r[8]);
		} else {
			float h = heading * Mth.DEG_TO_RAD;
			left = new Vector3f(Mth.cos(h), 0, Mth.sin(h));
			up = new Vector3f(0, 1, 0);
			ahead = new Vector3f(-Mth.sin(h), 0, Mth.cos(h));
		}

		Vector3f flat = new Vector3f(ahead).mul(Mth.cos(a)).fma(-Mth.sin(a), left);
		VIEW.forward.set(flat).mul(Mth.cos(p)).fma(-Mth.sin(p), up).normalize();
		VIEW.up.set(up).mul(Mth.cos(p)).fma(Mth.sin(p), flat).normalize();
	}

	private static void orbit(ClientCar car, float yaw, float pitch, float dt) {
		pitch = Mth.clamp(pitch, -80, 89);
		float a = yaw * Mth.DEG_TO_RAD;
		float p = pitch * Mth.DEG_TO_RAD;
		VIEW.forward.set(-Mth.sin(a) * Mth.cos(p), -Mth.sin(p), Mth.cos(a) * Mth.cos(p));
		VIEW.up.set(-Mth.sin(a) * Mth.sin(p), Mth.cos(p), Mth.cos(a) * Mth.sin(p));
		double middle = (car.model.spec.front() + car.model.spec.back()) / 2;
		Vec3 pivot = car.point(0, 0.75, middle).add(0, 0.72, 0);
		float want = Config.client().chaseDistance * (1 + Math.min(0.16f, Math.abs(car.speed) / 260));
		float room = room(car.entity, pivot, want);
		// Pull in at once when something is in the way; ease back out.
		distance = room < distance ? room : distance + (room - distance) * (1 - (float) Math.exp(-dt * 4));
		VIEW.position = pivot.subtract(VIEW.forward.x * distance, VIEW.forward.y * distance, VIEW.forward.z * distance);
	}

	private static float room(CarEntity car, Vec3 pivot, float want) {
		float room = want;

		for (int i = 0; i < 5; i++) {
			double side = i == 1 ? 0.2 : i == 2 ? -0.2 : 0;
			double lift = i == 3 ? 0.2 : i == 4 ? -0.2 : 0;
			Vec3 from = pivot.add(VIEW.forward.z * side + VIEW.up.x * lift, VIEW.up.y * lift, -VIEW.forward.x * side + VIEW.up.z * lift);
			Vec3 to = from.subtract(VIEW.forward.x * want, VIEW.forward.y * want, VIEW.forward.z * want);
			HitResult hit = car.level().clip(new ClipContext(from, to, ClipContext.Block.VISUAL, ClipContext.Fluid.NONE, car));

			if (hit.getType() != HitResult.Type.MISS) {
				room = Math.min(room, (float) hit.getLocation().distanceTo(from) - 0.12f);
			}
		}

		return Math.max(0.6f, room);
	}

	static void reset() {
		following = null;
	}

	/** Widens the view a little with speed. */
	public static float widen(Entity viewer) {
		if (viewer.getVehicle() instanceof CarEntity entity && ClientCar.of(entity) instanceof ClientCar car) {
			double scale = Minecraft.getInstance().options.fovEffectScale().get();
			return 1 + (float) (Math.min(1, Math.abs(car.speed) / 65) * 0.16 * scale);
		}

		return 1;
	}
}
