package dev.crumplezone.client;

import com.mojang.blaze3d.vertex.PoseStack;
import dev.crumplezone.car.WheelMount;
import dev.crumplezone.entity.CarEntity;
import dev.crumplezone.net.CarStatus;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.entity.state.EntityRenderState;
import net.minecraft.client.renderer.state.CameraRenderState;
import net.minecraft.core.BlockPos;
import net.minecraft.util.Mth;
import net.minecraft.world.attribute.EnvironmentAttributes;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;

/** Draws cars from their deformed meshes. */
public final class CarRenderer extends EntityRenderer<CarEntity, CarRenderer.State> {
	/** How far the steering wheel turns from centre to lock, in radians. */
	private static final float WHEEL_TURN = 7.2f;

	public static final class State extends EntityRenderState {
		ClientCar car;
		final CarPainter.Look look = new CarPainter.Look();
	}

	public CarRenderer(EntityRendererProvider.Context context) {
		super(context);
		this.shadowRadius = 0;
	}

	@Override
	public State createRenderState() {
		return new State();
	}

	@Override
	protected AABB getBoundingBoxForCulling(CarEntity entity) {
		return entity.getBoundingBox().inflate(1.5);
	}

	@Override
	public void extractRenderState(CarEntity entity, State state, float partial) {
		super.extractRenderState(entity, state, partial);
		ClientCar car = ClientCar.of(entity);
		state.car = null;

		if (car == null) {
			return;
		}

		car.prepare();

		if (car.shown == null) {
			return;
		}

		car.deform();
		state.car = car;
		state.x = car.shown.x;
		state.y = car.shown.y;
		state.z = car.shown.z;
		Vec3 cam = Minecraft.getInstance().gameRenderer.getMainCamera().position();
		double distance = Math.sqrt(cam.distanceToSqr(state.x, state.y, state.z));
		state.distanceToCameraSq = distance * distance;
		look(car, state.look, partial, (float) distance);
		car.lamps.extract(state.look, partial);
	}

	private static void look(ClientCar car, CarPainter.Look k, float partial, float distance) {
		Minecraft mc = Minecraft.getInstance();
		CarStatus s = car.status;
		k.custom = CarPipelines.custom();
		k.paint = car.entity.paint();
		k.burnt = s.is(CarStatus.BURNT);
		k.back = (float) car.model.spec.back() + 0.3f;
		k.front = (float) car.model.spec.front() - 0.3f;

		for (int i = 0; i < 3; i++) {
			k.light[i] = lightAt(car.entity.level(), car.point(0, 0.9, k.back + (k.front - k.back) * i / 2));
		}

		// Two thirds of a pixel at this distance.
		k.smallest = distance < 12 ? 0 : distance * 1.4f / mc.getWindow().getHeight() * 0.66f;
		Sun.update(partial);
		k.sun = Sun.angleByte;
		k.day = Sun.strengthByte;
		boolean blink = car.blinkOn();
		boolean on = s.is(CarStatus.RUNNING) || s.is(CarStatus.LOW_BEAM);
		k.low = s.is(CarStatus.LOW_BEAM) ? 0.8f : 0;
		k.high = s.is(CarStatus.HIGH_BEAM) ? 1 : 0;
		k.tail = s.is(CarStatus.LOW_BEAM) ? 0.4f : 0;
		k.stop = on && (car.brake > 0.04f || s.is(CarStatus.HANDBRAKE) && s.speed < 0.3f && car.brake > 0) ? 1 : 0;
		k.reverse = on && s.gear < 0 ? 0.9f : 0;
		k.left = s.is(CarStatus.LEFT) && blink ? 1 : 0;
		k.right = s.is(CarStatus.RIGHT) && blink ? 1 : 0;
		k.dash = s.is(CarStatus.LOW_BEAM) ? 0.9f : s.is(CarStatus.RUNNING) ? 0.45f : 0.05f;
	}

	static int lightAt(Level level, Vec3 p) {
		BlockPos pos = BlockPos.containing(p);
		int light = LevelRenderer.getLightColor(level, pos);

		// Inside something solid it reads as pitch dark; look above it.
		return light == 0 ? LevelRenderer.getLightColor(level, pos.above()) : light;
	}

	@Override
	public void submit(State state, PoseStack stack, SubmitNodeCollector collector, CameraRenderState camera) {
		ClientCar car = state.car;

		if (car == null) {
			return;
		}

		CarPainter.Look k = state.look;
		var at = stack.last().pose();
		k.x = at.m30();
		k.y = at.m31();
		k.z = at.m32();
		collector.submitCustomGeometry(stack, CarPipelines.body(k.custom), (pose, out) -> {
			CarPainter.body(out, car, k, false);
			wheels(out, car, k);
			steering(out, car, k);
		});
		collector.order(2).submitCustomGeometry(stack, CarPipelines.glass(k.custom), (pose, out) -> CarPainter.body(out, car, k, true));
		car.lamps.submit(stack, collector, k);
		super.submit(state, stack, collector, camera);
	}

	private static void wheels(com.mojang.blaze3d.vertex.VertexConsumer out, ClientCar car, CarPainter.Look k) {
		float[] up = {car.shown.axes[3], car.shown.axes[4], car.shown.axes[5]};

		for (int i = 0; i < 4; i++) {
			WheelMount m = car.model.wheels[i];
			float[] a = car.axle[i];
			float[] f = cross(a, up);
			float l = Mth.sqrt(f[0] * f[0] + f[1] * f[1] + f[2] * f[2]);

			if (l < 1e-3f || Float.isNaN(l)) {
				// Lying flat on its side; any direction in the wheel's plane will do.
				f = cross(a, new float[] {car.shown.axes[0], car.shown.axes[1], car.shown.axes[2]});
				l = Mth.sqrt(f[0] * f[0] + f[1] * f[1] + f[2] * f[2]) + 1e-6f;

				if (Float.isNaN(l)) {
					continue;
				}
			}

			f[0] /= l;
			f[1] /= l;
			f[2] /= l;
			float[] u = cross(f, a);
			float c = Mth.cos((float) car.spin[i]);
			float s = Mth.sin((float) car.spin[i]);
			float[] ay = {u[0] * c + f[0] * s, u[1] * c + f[1] * s, u[2] * c + f[2] * s};
			float[] az = {f[0] * c - u[0] * s, f[1] * c - u[1] * s, f[2] * c - u[2] * s};
			// Meshes are built for the left side; turning them round puts the rim's face outwards on the right too.
			float[] ax = {a[0] * m.side, a[1] * m.side, a[2] * m.side};
			float drop = car.status.drop[i];
			CarPainter.wheel(out, m.front ? car.meshes.wheelFront : car.meshes.wheelRear, k, car.hub[i], ax, ay, az, (float) m.z, drop, (float) m.radius);
			CarPainter.rigid(out, m.front ? car.meshes.hubFront : car.meshes.hubRear, k, car.hub[i], ax, u, f, (float) m.z, 0.6f);
		}
	}

	private static void steering(com.mojang.blaze3d.vertex.VertexConsumer out, ClientCar car, CarPainter.Look k) {
		if (k.smallest > 0.03f) {
			return;
		}

		float[] r = car.shown.axes;
		double[] at = car.meshes.steeringCentre;
		float dx = (float) (at[0] - car.model.frameX);
		float dy = (float) (at[1] - car.model.frameY);
		float dz = (float) (at[2] - car.model.frameZ);
		float[] o = {r[0] * dx + r[3] * dy + r[6] * dz, r[1] * dx + r[4] * dy + r[7] * dz, r[2] * dx + r[5] * dy + r[8] * dz};
		float ct = Mth.cos((float) car.meshes.steeringTilt);
		float st = Mth.sin((float) car.meshes.steeringTilt);
		float turn = car.steer / (float) car.model.spec.maxSteer * WHEEL_TURN;
		float c = Mth.cos(turn);
		float s = Mth.sin(turn);
		float[] ax = new float[3];
		float[] ay = new float[3];
		float[] az = new float[3];

		for (int i = 0; i < 3; i++) {
			float up = r[3 + i] * ct + r[6 + i] * st;
			az[i] = r[6 + i] * ct - r[3 + i] * st;
			ax[i] = r[i] * c - up * s;
			ay[i] = up * c + r[i] * s;
		}

		CarPainter.rigid(out, car.meshes.steeringWheel, k, o, ax, ay, az, 0.3f, 0.75f);
	}

	private static float[] cross(float[] a, float[] b) {
		return new float[] {a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]};
	}

	/** Where the sun is and how strongly it shines, once per frame. */
	static final class Sun {
		static int angleByte;
		static int strengthByte;
		static float strength;
		private static float lastPartial = -1;
		private static long lastTime = -1;

		private Sun() {
		}

		static void update(float partial) {
			Minecraft mc = Minecraft.getInstance();
			long time = mc.level.getGameTime();

			if (partial == lastPartial && time == lastTime) {
				return;
			}

			lastPartial = partial;
			lastTime = time;

			if (!mc.level.dimensionType().hasSkyLight()) {
				angleByte = 0;
				strength = 0;
				strengthByte = 0;
				return;
			}

			float angle = mc.gameRenderer.getMainCamera().attributeProbe().getValue(EnvironmentAttributes.SUN_ANGLE, partial);
			angleByte = Math.floorMod(Math.round(angle / 360 * 256), 256);
			float height = Mth.cos(angle * Mth.DEG_TO_RAD);
			strength = Mth.clamp(height * 5 + 0.4f, 0, 1) * (1 - mc.level.getRainLevel(partial) * 0.9f);
			strengthByte = (int) (strength * 255);
		}
	}
}
