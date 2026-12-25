package com.casinocraft.client;

import com.casinocraft.block.entity.ClientHooks;
import com.casinocraft.block.entity.CoinPusherBlockEntity;
import com.casinocraft.client.render.CoinPusherRenderer;
import com.casinocraft.client.render.RouletteTableRenderer;
import com.casinocraft.client.render.SlotMachineRenderer;
import com.casinocraft.client.screen.CoinPusherScreen;
import com.casinocraft.client.screen.MachineScreen;
import com.casinocraft.client.screen.RouletteScreen;
import com.casinocraft.client.screen.SlotMachineScreen;
import com.casinocraft.client.sound.MachineSounds;
import com.casinocraft.config.ClientRules;
import com.casinocraft.menu.MachineMenu;
import com.casinocraft.network.JackpotPayload;
import com.casinocraft.network.MenuDataPayload;
import com.casinocraft.network.NoticePayload;
import com.casinocraft.network.PusherSyncPayload;
import com.casinocraft.registry.ModBlockEntities;
import com.casinocraft.registry.ModMenus;
import java.util.List;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayConnectionEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.hud.VanillaHudElements;
import net.fabricmc.fabric.api.client.rendering.v1.world.WorldRenderEvents;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.MenuScreens;
import net.minecraft.client.renderer.blockentity.BlockEntityRenderers;
import net.minecraft.resources.Identifier;

public final class CasinoCraftClient implements ClientModInitializer {
	/** Parts of the HUD that would shine through the control panel. */
	private static final List<Identifier> HIDDEN_HUD = List.of(
		VanillaHudElements.CROSSHAIR, VanillaHudElements.HOTBAR, VanillaHudElements.HEALTH_BAR, VanillaHudElements.ARMOR_BAR,
		VanillaHudElements.FOOD_BAR, VanillaHudElements.AIR_BAR, VanillaHudElements.MOUNT_HEALTH, VanillaHudElements.INFO_BAR,
		VanillaHudElements.EXPERIENCE_LEVEL, VanillaHudElements.HELD_ITEM_TOOLTIP, VanillaHudElements.OVERLAY_MESSAGE
	);

	@Override
	public void onInitializeClient() {
		ClientConfig.load();
		registerNetworking();

		BlockEntityRenderers.register(ModBlockEntities.SLOT_MACHINE, SlotMachineRenderer::new);
		BlockEntityRenderers.register(ModBlockEntities.ROULETTE_TABLE, RouletteTableRenderer::new);
		BlockEntityRenderers.register(ModBlockEntities.COIN_PUSHER, CoinPusherRenderer::new);
		MenuScreens.register(ModMenus.SLOT_MACHINE, SlotMachineScreen::new);
		MenuScreens.register(ModMenus.ROULETTE_TABLE, RouletteScreen::new);
		MenuScreens.register(ModMenus.COIN_PUSHER, CoinPusherScreen::new);

		ClientHooks.Holder.install(MachineSounds::tick);
		ClientTickEvents.END_CLIENT_TICK.register(minecraft -> MachineCamera.tick());
		WorldRenderEvents.BEFORE_BLOCK_OUTLINE.register((context, outline) -> !MachineCamera.isActive());
		for (Identifier element : HIDDEN_HUD) {
			HudElementRegistry.replaceElement(element, original -> (graphics, delta) -> {
				if (!(Minecraft.getInstance().screen instanceof MachineScreen) && !MachineCamera.isActive()) {
					original.render(graphics, delta);
				}
			});
		}
	}

	private static void registerNetworking() {
		ClientPlayNetworking.registerGlobalReceiver(ClientRules.TYPE, (payload, context) -> ClientState.setRules(payload));
		ClientPlayNetworking.registerGlobalReceiver(JackpotPayload.TYPE, (payload, context) -> ClientState.setJackpots(payload));
		ClientPlayNetworking.registerGlobalReceiver(MenuDataPayload.TYPE, (payload, context) -> {
			if (context.player().containerMenu instanceof MachineMenu menu && menu.containerId == payload.containerId()) {
				menu.receiveData(payload.values());
			}
		});
		ClientPlayNetworking.registerGlobalReceiver(NoticePayload.TYPE, (payload, context) -> {
			if (context.client().screen instanceof MachineScreen screen) {
				screen.showNotice(payload.message());
			} else {
				context.player().displayClientMessage(payload.message(), true);
			}
		});
		ClientPlayNetworking.registerGlobalReceiver(PusherSyncPayload.TYPE, (payload, context) -> {
			if (context.player().level().getBlockEntity(payload.pos()) instanceof CoinPusherBlockEntity machine) {
				machine.applyFieldSync(payload);
			}
		});
		ClientPlayConnectionEvents.DISCONNECT.register((listener, minecraft) -> minecraft.execute(() -> {
			MachineCamera.reset();
			ClientState.reset();
			MachineSounds.clear();
		}));
	}
}
