package dev.arcadecraft.client;

import dev.arcadecraft.client.camera.FocusCamera;
import dev.arcadecraft.client.display.Displays;
import dev.arcadecraft.client.game.ClientSessions;
import dev.arcadecraft.client.game.HighScores;
import dev.arcadecraft.client.render.BasketballRenderer;
import dev.arcadecraft.client.render.CabinetRenderer;
import dev.arcadecraft.client.render.ClawMachineRenderer;
import dev.arcadecraft.client.render.MachineModels;
import dev.arcadecraft.client.render.RedemptionRenderer;
import dev.arcadecraft.client.render.WhackRenderer;
import dev.arcadecraft.client.screen.OperatorScreen;
import dev.arcadecraft.client.screen.RedemptionScreen;
import dev.arcadecraft.network.Payloads;
import dev.arcadecraft.registry.ModBlockEntities;
import dev.arcadecraft.registry.ModBlocks;
import dev.arcadecraft.registry.ModMenus;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayConnectionEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.fabricmc.fabric.api.client.rendering.v1.BlockRenderLayerMap;
import net.minecraft.client.gui.screens.MenuScreens;
import net.minecraft.client.renderer.blockentity.BlockEntityRenderers;
import net.minecraft.client.renderer.chunk.ChunkSectionLayer;

public final class ArcadeCraftClient implements ClientModInitializer {
	@Override
	public void onInitializeClient() {
		MachineModels.register();
		BlockEntityRenderers.register(ModBlockEntities.CABINET, CabinetRenderer::new);
		BlockEntityRenderers.register(ModBlockEntities.CLAW_MACHINE, ClawMachineRenderer::new);
		BlockEntityRenderers.register(ModBlockEntities.WHACK_A_MOLE, WhackRenderer::new);
		BlockEntityRenderers.register(ModBlockEntities.BASKETBALL, BasketballRenderer::new);
		BlockEntityRenderers.register(ModBlockEntities.REDEMPTION, RedemptionRenderer::new);
		// Machines with glass need blending; the rest only has cut-out texels such as the safety net.
		BlockRenderLayerMap.putBlocks(ChunkSectionLayer.TRANSLUCENT, ModBlocks.CLAW_MACHINE, ModBlocks.TICKET_REDEMPTION);
		BlockRenderLayerMap.putBlocks(ChunkSectionLayer.CUTOUT, ModBlocks.ARCADE_CABINET, ModBlocks.WHACK_A_MOLE, ModBlocks.BASKETBALL_ARCADE);
		MenuScreens.register(ModMenus.OPERATOR, OperatorScreen::new);
		MenuScreens.register(ModMenus.REDEMPTION, RedemptionScreen::new);

		ClientPlayNetworking.registerGlobalReceiver(Payloads.OpenMachine.TYPE, (payload, context) -> ClientSessions.open(payload.pos()));
		ClientPlayNetworking.registerGlobalReceiver(Payloads.SessionStart.TYPE, (payload, context) -> ClientSessions.start(payload));
		ClientPlayNetworking.registerGlobalReceiver(Payloads.SessionInput.TYPE, (payload, context) -> ClientSessions.input(payload));
		ClientPlayNetworking.registerGlobalReceiver(Payloads.ClawVerdict.TYPE, (payload, context) -> ClientSessions.verdict(payload));
		ClientPlayNetworking.registerGlobalReceiver(Payloads.SessionEnd.TYPE, (payload, context) -> ClientSessions.end(payload));
		ClientPlayNetworking.registerGlobalReceiver(Payloads.Leaderboards.TYPE, (payload, context) -> HighScores.apply(payload.replace(), payload.boards()));
		ClientPlayNetworking.registerGlobalReceiver(Payloads.TicketBalance.TYPE, (payload, context) -> {
			if (context.client().screen instanceof RedemptionScreen screen) {
				screen.setBalance(payload.balance());
			}
		});

		ClientTickEvents.END_WORLD_TICK.register(level -> {
			ClientSessions.flush();
			Displays.tick();
		});
		ClientPlayConnectionEvents.DISCONNECT.register((listener, client) -> client.execute(() -> {
			ClientSessions.clear();
			Displays.clear();
			FocusCamera.reset();
		}));
	}
}
