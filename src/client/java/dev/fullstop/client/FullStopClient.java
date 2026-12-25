package dev.fullstop.client;

import dev.fullstop.FullStop;
import dev.fullstop.ModContent;
import dev.fullstop.Net;
import dev.fullstop.client.anim.HeroAnims;
import dev.fullstop.client.render.HeroLayer;
import dev.fullstop.client.render.RunOnModel;
import dev.fullstop.client.render.RunOnRenderer;
import dev.fullstop.client.vfx.CameraFx;
import dev.fullstop.client.vfx.CloudHole;
import dev.fullstop.client.vfx.DebrisField;
import dev.fullstop.client.vfx.Director;
import dev.fullstop.client.vfx.Frame;
import dev.fullstop.client.vfx.Pause;
import dev.fullstop.client.vfx.PostFx;
import dev.fullstop.client.vfx.Vfx;
import java.util.ArrayList;
import java.util.List;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayConnectionEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.fabricmc.fabric.api.client.rendering.v1.EntityModelLayerRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.EntityRendererRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.LivingEntityFeatureRendererRegistrationCallback;
import net.fabricmc.fabric.api.client.rendering.v1.world.WorldRenderEvents;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.entity.player.AvatarRenderer;

public class FullStopClient implements ClientModInitializer {
	private record Later(int at, Runnable run) {
	}

	private static final List<Later> LATER = new ArrayList<>();
	private static int ticks;

	/** Client effect clock in ticks. Stops while the game is paused. */
	public static float now(float partial) {
		return ticks + partial;
	}

	public static void later(int delay, Runnable run) {
		LATER.add(new Later(ticks + delay, run));
	}

	@Override
	public void onInitializeClient() {
		PostFx.init();
		HeroInput.init();
		HeroHud.init();
		EntityModelLayerRegistry.registerModelLayer(RunOnModel.LAYER, RunOnModel::create);
		EntityRendererRegistry.register(ModContent.RUN_ON, RunOnRenderer::new);
		LivingEntityFeatureRendererRegistrationCallback.EVENT.register((type, renderer, helper, ctx) -> {
			if (renderer instanceof AvatarRenderer<?> avatar) helper.register(new HeroLayer(avatar));
		});
		WorldRenderEvents.BEFORE_ENTITIES.register(DebrisField::render);

		ClientPlayNetworking.registerGlobalReceiver(Net.Effect.TYPE, (p, ctx) -> Director.receive(p));
		ClientPlayNetworking.registerGlobalReceiver(Net.Animate.TYPE, (p, ctx) -> HeroAnims.receive(p));
		ClientPlayNetworking.registerGlobalReceiver(Net.Debris.TYPE, (p, ctx) -> DebrisField.receive(p));
		ClientPlayNetworking.registerGlobalReceiver(Net.Pause.TYPE, (p, ctx) -> Pause.receive(p));
		ClientPlayNetworking.registerGlobalReceiver(Net.Cooldown.TYPE, (p, ctx) -> HeroHud.cooldown(p));

		ClientTickEvents.START_CLIENT_TICK.register(HeroInput::tick);
		ClientTickEvents.END_CLIENT_TICK.register(FullStopClient::tick);
		ClientPlayConnectionEvents.DISCONNECT.register((handler, mc) -> mc.execute(FullStopClient::reset));
		FullStop.LOG.info("Every fight is one sentence long.");
	}

	private static void tick(Minecraft mc) {
		if (mc.level == null || mc.isPaused()) return;
		ticks++;
		if (!LATER.isEmpty()) {
			List<Later> due = LATER.stream().filter(l -> l.at <= ticks).toList();
			LATER.removeAll(due);
			due.forEach(l -> l.run.run());
		}
		PostFx.tick();
		Pause.tick();
		HeroAnims.tick(mc.level);
		Director.tick(mc.level);
		HeroHud.tick();
	}

	private static void reset() {
		LATER.clear();
		Vfx.clear();
		DebrisField.clear();
		CloudHole.clear();
		HeroAnims.clear();
		Pause.reset();
		PostFx.reset();
		CameraFx.reset();
		Frame.reset();
		HeroInput.reset();
		HeroHud.reset();
	}

}
