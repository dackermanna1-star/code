package dev.crumplezone.client;

import dev.crumplezone.CrumpleZone;
import dev.crumplezone.client.render.Bits;
import dev.crumplezone.client.render.CarRenderTypes;
import dev.crumplezone.client.render.CarRenderer;
import dev.crumplezone.client.render.SkidMarks;
import dev.crumplezone.net.Payloads;
import dev.crumplezone.world.CarEntity;
import dev.crumplezone.world.CarIndex;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayConnectionEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.fabricmc.fabric.api.client.rendering.v1.EntityRendererRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.hud.VanillaHudElements;
import net.fabricmc.fabric.api.client.rendering.v1.world.WorldRenderEvents;
import net.minecraft.client.multiplayer.ClientLevel;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public final class CrumpleZoneClient implements ClientModInitializer {
	/** Motion that arrived before the entity it belongs to. */
	private static final Map<Integer, List<Payloads.CarData>> EARLY = new HashMap<>();
	private static ClientLevel level;

	@Override
	public void onInitializeClient() {
		EntityRendererRegistry.register(CrumpleZone.CAR, CarRenderer::new);
		Bits.register();
		Controls.register();
		ClientPlayNetworking.registerGlobalReceiver(Payloads.CarData.TYPE, (p, c) -> {
			PlaybackClock.INSTANCE.heard(p.tick());
			if (!deliver(p)) {
				List<Payloads.CarData> q = EARLY.computeIfAbsent(p.entity(), k -> new ArrayList<>());
				if (p.full()) {
					q.clear();
				}
				if (q.size() < 100) {
					q.add(p);
				}
			}
		});
		ClientTickEvents.START_CLIENT_TICK.register(mc -> {
			PlaybackClock.beginTick();
			if (mc.level != level) {
				level = mc.level;
				forget();
			}
			Controls.tick(mc);
			if (!EARLY.isEmpty() && level != null) {
				EARLY.values().removeIf(q -> {
					if (level.getEntity(q.get(0).entity()) instanceof CarEntity) {
						q.forEach(CrumpleZoneClient::deliver);
						return true;
					}
					return false;
				});
			}
		});
		ClientTickEvents.END_CLIENT_TICK.register(mc -> {
			PlaybackClock.endTick();
			if (!mc.isPaused()) {
				CarCamera.tick();
				Dashboard.tick();
			}
		});
		ClientPlayConnectionEvents.DISCONNECT.register((handler, mc) -> mc.execute(CrumpleZoneClient::forget));
		WorldRenderEvents.END_EXTRACTION.register(c -> CarRenderTypes.frame(c.world(), c.camera(), c.tickCounter().getGameTimeDeltaPartialTick(true)));
		WorldRenderEvents.BEFORE_ENTITIES.register(SkidMarks::render);
		HudElementRegistry.attachElementBefore(VanillaHudElements.CHAT, CrumpleZone.id("dashboard"), Dashboard::render);
	}

	private static void forget() {
		EARLY.clear();
		CarIndex.clear(true);
		SkidMarks.clear();
		PlaybackClock.INSTANCE.reset();
		CarCamera.reset(level);
		Bits.pace = 1;
	}

	private static boolean deliver(Payloads.CarData p) {
		if (level == null || !(level.getEntity(p.entity()) instanceof CarEntity e)) {
			return false;
		}
		if (p.full()) {
			if (e.view instanceof ClientCar c) {
				c.restart(p.tick(), p.data());
			} else {
				e.view = new ClientCar(e, p.tick(), p.data());
			}
		} else if (e.view instanceof ClientCar c) {
			c.receive(p.tick(), p.data());
		}
		return true;
	}
}
