package dev.crumplezone.client;

import com.mojang.blaze3d.vertex.PoseStack;
import dev.crumplezone.world.CarEntity;
import net.fabricmc.fabric.api.client.rendering.v1.RenderStateDataKey;
import net.minecraft.client.renderer.entity.state.EntityRenderState;
import net.minecraft.client.renderer.entity.state.LivingEntityRenderState;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.phys.Vec3;
import org.joml.Quaternionf;

/** People and animals sitting in vehicles. */
public final class Occupants {
	/** The cars are life size, Minecraft people are not: sat upright they would wear the roof as a hat. */
	public static final float SIZE = 0.74f;
	/** Hip height of a sitting player model at full size. */
	private static final float HIP = 0.70f;
	private static final RenderStateDataKey<Quaternionf> TILT = RenderStateDataKey.create(() -> "crumplezone tilt");

	private Occupants() {
	}

	public static void extract(LivingEntity e, LivingEntityRenderState s, float partial) {
		s.setData(TILT, null);
		if (!(e.getVehicle() instanceof CarEntity car) || !(car.view instanceof ClientCar c)) {
			return;
		}
		c.sample(PlaybackClock.INSTANCE.now());
		int seat = car.seatOf(e);
		Vec3 at = car.seat(seat);
		float scale = SIZE * Math.min(1, 1.95f / Math.max(0.6f, e.getBbHeight()));
		double[] p = c.pose();
		s.x = at.x - p[6] * HIP * scale;
		s.y = at.y - p[7] * HIP * scale;
		s.z = at.z - p[8] * HIP * scale;
		s.scale *= scale;
		// Everything below is relative to the car from here on.
		float yaw = (float) Math.toDegrees(Math.atan2(-p[9], p[11]));
		float head = Mth.rotLerp(partial, e.yHeadRotO, e.yHeadRot);
		s.yRot = Mth.clamp(Mth.wrapDegrees(head - yaw), -80, 80);
		s.bodyRot = 0;
		s.shadowRadius = 0;
		s.setData(TILT, new Quaternionf(c.rotation));
	}

	public static EntityRenderState upright(EntityRenderState s) {
		s.setData(TILT, null);
		return s;
	}

	public static void lean(LivingEntityRenderState s, PoseStack poses) {
		Quaternionf q = s.getData(TILT);
		if (q != null) {
			poses.mulPose(q);
		}
	}
}
