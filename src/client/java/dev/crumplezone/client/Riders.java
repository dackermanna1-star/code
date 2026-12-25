package dev.crumplezone.client;

import dev.crumplezone.entity.CarEntity;
import net.fabricmc.fabric.api.client.rendering.v1.RenderStateDataKey;
import net.minecraft.client.renderer.entity.state.LivingEntityRenderState;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix3f;
import org.joml.Quaternionf;

/** Sits people in their seats, in the car as drawn rather than as last ticked. */
public final class Riders {
	/** Rotation from an upright rider to one leaning with the car. */
	public static final RenderStateDataKey<Quaternionf> LEAN = RenderStateDataKey.create(() -> "crumplezone:lean");
	/** Minecraft people are too tall for real cars. */
	private static final float SCALE = 0.74f;

	private Riders() {
	}

	public static void seat(LivingEntity rider, LivingEntityRenderState state) {
		if (!(rider.getVehicle() instanceof CarEntity entity) || !(ClientCar.of(entity) instanceof ClientCar car)) {
			return;
		}

		car.prepare();

		if (car.shown == null) {
			return;
		}

		int seat = Math.max(0, entity.getPassengers().indexOf(rider));
		double[] s = car.model.seats[Math.min(seat, car.model.seats.length - 1)];
		float[] r = car.shown.axes;
		state.scale *= SCALE;
		// The hips of a seated player are this far above where the model is drawn from.
		double hips = rider.getVehicleAttachmentPoint(entity).y * state.scale * 1.08;
		Vec3 at = car.point(s[0], s[1] - hips + 0.02, s[2]);
		state.x = at.x;
		state.y = at.y;
		state.z = at.z;
		float heading = Math.abs(r[7]) > 0.999f ? state.bodyRot : (float) Math.toDegrees(Math.atan2(-r[6], r[8]));
		float head = state.bodyRot + state.yRot;
		state.bodyRot = heading;
		state.yRot = Mth.clamp(Mth.wrapDegrees(head - heading), -75, 75);
		Quaternionf lean = new Quaternionf().setFromNormalized(new Matrix3f(r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8]));
		lean.mul(new Quaternionf().rotationY(heading * Mth.DEG_TO_RAD));
		state.setData(LEAN, lean);
	}
}
