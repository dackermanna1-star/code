package dev.crumplezone.client;

import dev.crumplezone.CrumpleZone;
import dev.crumplezone.car.CarSpec;
import dev.crumplezone.car.CarSpecs;
import dev.crumplezone.entity.CarEntity;
import dev.crumplezone.entity.Hull;
import dev.crumplezone.mesh.CarMeshes;
import dev.crumplezone.net.CarStatePayload;
import dev.crumplezone.registry.ModEntities;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayConnectionEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.fabricmc.fabric.api.client.rendering.v1.EntityRendererRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.hud.VanillaHudElements;
import net.fabricmc.fabric.api.client.rendering.v1.world.WorldRenderEvents;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

public final class CrumpleZoneClient implements ClientModInitializer {
	@Override
	public void onInitializeClient() {
		CarPipelines.register();
		CarControls.register();
		CarEntity.clientHooks = new Hooks();

		for (CarSpec spec : CarSpecs.all()) {
			EntityRendererRegistry.register(ModEntities.of(spec), CarRenderer::new);
		}

		ClientPlayNetworking.registerGlobalReceiver(CarStatePayload.TYPE, (payload, context) -> {
			if (context.client().level != null && context.client().level.getEntity(payload.entity()) instanceof CarEntity car && ClientCar.of(car) instanceof ClientCar c) {
				c.receive(payload);
			}
		});
		ClientTickEvents.END_CLIENT_TICK.register(mc -> {
			CarControls.tick(mc);
			CarHud.tick(mc);
		});
		ClientPlayConnectionEvents.DISCONNECT.register((handler, mc) -> mc.execute(() -> {
			RenderClock.reset();
			Effects.clear();
			CarLamps.clear();
			CarCamera.reset();
		}));
		WorldRenderEvents.BEFORE_ENTITIES.register(context -> Effects.marks(context.matrices(), context.commandQueue()));
		WorldRenderEvents.END_MAIN.register(context -> {
			if (context.consumers() instanceof MultiBufferSource.BufferSource buffers) {
				Effects.draw(buffers);
			}
		});
		HudElementRegistry.attachElementAfter(VanillaHudElements.MISC_OVERLAYS, CrumpleZone.id("dashboard"), CarHud::render);
		// Building the meshes takes a moment; get it over with while the title screen is up.
		Thread warmUp = new Thread(() -> CarSpecs.all().forEach(CarMeshes::of), "Car mesh builder");
		warmUp.setDaemon(true);
		warmUp.setPriority(Thread.MIN_PRIORITY);
		warmUp.start();
	}

	private static final class Hooks implements CarEntity.ClientHooks {
		@Override
		public void tick(CarEntity car) {
			ClientCar.of(car).tick();
		}

		@Override
		public void removed(CarEntity car) {
			if (car.client instanceof ClientCar c) {
				c.lamps.remove();
			}
		}

		/** The crosshair meets the bodywork, not the box around it. */
		@Override
		public boolean pickable(CarEntity car) {
			Entity viewer = Minecraft.getInstance().getCameraEntity();

			if (viewer == null || viewer.distanceToSqr(car) > 14 * 14) {
				return false;
			}

			Hull hull = car.hull();

			if (hull == null) {
				return false;
			}

			Vec3 eye = viewer.getEyePosition();
			Vec3 hit = hull.clip(eye, eye.add(viewer.getViewVector(1).scale(8)));

			if (hit == null) {
				return false;
			}

			HitResult wall = car.level().clip(new ClipContext(eye, hit, ClipContext.Block.OUTLINE, ClipContext.Fluid.NONE, viewer));
			return wall.getType() == HitResult.Type.MISS || wall.getLocation().distanceToSqr(eye) + 0.05 >= hit.distanceToSqr(eye);
		}

		@Override
		public void turnRider(CarEntity car, Entity rider) {
			if (rider != Minecraft.getInstance().player || !(car.client instanceof ClientCar c)) {
				return;
			}

			if (c.greeted != rider) {
				// Face forwards on getting in.
				c.greeted = rider;
				rider.setYRot(rider.getYRot() + Mth.wrapDegrees(c.heading - rider.getYRot()));
				rider.setXRot(4);
				rider.yRotO = rider.getYRot();
				rider.xRotO = rider.getXRot();
				return;
			}

			rider.setYRot(rider.getYRot() + c.heading - c.headingBefore);
			rider.setYHeadRot(rider.getYRot());
		}
	}
}
