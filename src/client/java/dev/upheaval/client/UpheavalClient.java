package dev.upheaval.client;

import com.mojang.blaze3d.platform.InputConstants;
import dev.upheaval.Upheaval;
import dev.upheaval.client.config.SettingsScreen;
import dev.upheaval.client.fx.Effects;
import dev.upheaval.client.render.DebrisRenderer;
import dev.upheaval.client.render.DustRenderer;
import dev.upheaval.net.ChunkEndPayload;
import dev.upheaval.net.ChunkSpawnPayload;
import dev.upheaval.net.ChunkSyncPayload;
import dev.upheaval.net.DestructionPayload;
import java.util.function.BiConsumer;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.command.v2.ClientCommandManager;
import net.fabricmc.fabric.api.client.command.v2.ClientCommandRegistrationCallback;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientEntityEvents;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientLifecycleEvents;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayConnectionEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.fabricmc.fabric.api.client.rendering.v1.world.WorldRenderEvents;
import net.fabricmc.fabric.api.resource.v1.ResourceLoader;
import net.minecraft.client.Camera;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.network.chat.Component;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.resources.ResourceManagerReloadListener;
import net.minecraft.world.entity.item.FallingBlockEntity;

public final class UpheavalClient implements ClientModInitializer {
    private static final DebrisRenderer DEBRIS = new DebrisRenderer();
    private static final DustRenderer DUST = new DustRenderer();

    @Override
    public void onInitializeClient() {
        DustRenderer.init();
        receive(DestructionPayload.TYPE, Effects::destruction);
        receive(ChunkSpawnPayload.TYPE, Effects::chunkSpawn);
        receive(ChunkSyncPayload.TYPE, Effects::chunkSync);
        receive(ChunkEndPayload.TYPE, Effects::chunkEnd);

        ClientPlayConnectionEvents.DISCONNECT.register((listener, mc) -> mc.execute(Simulation::drop));
        ClientLifecycleEvents.CLIENT_STOPPING.register(mc -> {
            Simulation.drop();
            DEBRIS.close();
            DUST.close();
        });
        ClientEntityEvents.ENTITY_UNLOAD.register((entity, level) -> {
            Effects e = entity instanceof FallingBlockEntity ? Simulation.get() : null;
            if (e != null && e.level == level) {
                e.fallingBlockGone((FallingBlockEntity) entity);
            }
        });
        ResourceLoader.get(PackType.CLIENT_RESOURCES).registerReloader(Upheaval.id("looks"),
            (ResourceManagerReloadListener) manager -> Simulation.resourcesReloaded());

        KeyMapping.Category category = KeyMapping.Category.register(Upheaval.id("main"));
        KeyMapping settings = KeyBindingHelper.registerKeyBinding(new KeyMapping("key.upheaval.settings", InputConstants.UNKNOWN.getValue(), category));
        KeyMapping clear = KeyBindingHelper.registerKeyBinding(new KeyMapping("key.upheaval.clear", InputConstants.UNKNOWN.getValue(), category));
        ClientTickEvents.END_CLIENT_TICK.register(mc -> {
            while (settings.consumeClick()) {
                mc.setScreen(new SettingsScreen(mc.screen));
            }
            Effects e = Simulation.get();
            if (e == null) {
                return;
            }
            while (clear.consumeClick()) {
                e.clear();
            }
            if (!mc.isPaused() && e.level.tickRateManager().runsNormally()) {
                e.tick(mc);
            }
        });

        WorldRenderEvents.AFTER_ENTITIES.register(context -> {
            Effects e = Simulation.get();
            if (e != null) {
                long start = System.nanoTime();
                Camera camera = context.gameRenderer().getMainCamera();
                DEBRIS.render(camera, camera.getPartialTickTime(), e.fragments.pool, e.grains, e.chunks, e.governor.quality());
                e.governor.drew(System.nanoTime() - start);
            }
        });
        WorldRenderEvents.END_MAIN.register(context -> {
            Effects e = Simulation.get();
            if (e != null) {
                long start = System.nanoTime();
                Camera camera = context.gameRenderer().getMainCamera();
                DUST.render(camera, camera.getPartialTickTime(), e.dust, e.fragments.pool, e.chunks, e.world, e.sun);
                e.governor.drew(System.nanoTime() - start);
                e.governor.frame();
            }
        });

        ClientCommandRegistrationCallback.EVENT.register((dispatcher, access) -> dispatcher.register(ClientCommandManager.literal("upheavalclient")
            .then(ClientCommandManager.literal("stats").executes(c -> {
                Effects e = Simulation.get();
                c.getSource().sendFeedback(Component.literal(e == null ? "-" : e.describe() + ", drawn quads " + DEBRIS.lastQuads() + " + " + DUST.lastPuffs()));
                return 1;
            }))
            .then(ClientCommandManager.literal("clear").executes(c -> {
                Effects e = Simulation.get();
                if (e != null) {
                    e.clear();
                }
                return 1;
            }))
            .then(ClientCommandManager.literal("settings").executes(c -> {
                Minecraft mc = c.getSource().getClient();
                // The chat screen closes after the command has run, so open ours on the next tick.
                mc.schedule(() -> mc.setScreen(new SettingsScreen(null)));
                return 1;
            }))));
    }

    private static <T extends CustomPacketPayload> void receive(CustomPacketPayload.Type<T> type, BiConsumer<Effects, T> handler) {
        ClientPlayNetworking.registerGlobalReceiver(type, (payload, context) -> {
            Effects e = Simulation.get();
            if (e != null) {
                handler.accept(e, payload);
            }
        });
    }
}
