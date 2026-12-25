package net.alicemod.client;

import java.util.List;
import net.alicemod.AliceMod;
import net.alicemod.client.body.GestureLibrary;
import net.alicemod.client.face.ExpressionLibrary;
import net.alicemod.client.render.AliceRenderer;
import net.alicemod.client.ui.CaptionHud;
import net.alicemod.client.ui.DialogueScreen;
import net.alicemod.registry.ModEntities;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.hud.VanillaHudElements;
import net.fabricmc.fabric.api.resource.v1.ResourceLoader;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.entity.EntityRenderers;
import net.minecraft.resources.Identifier;
import net.minecraft.server.packs.PackType;

public final class AliceClient implements ClientModInitializer {
	/** Parts of the interface that would only sit behind the dialogue window. */
	private static final List<Identifier> HIDDEN_WHILE_TALKING = List.of(
		VanillaHudElements.CROSSHAIR, VanillaHudElements.HOTBAR, VanillaHudElements.ARMOR_BAR, VanillaHudElements.HEALTH_BAR, VanillaHudElements.FOOD_BAR, VanillaHudElements.AIR_BAR,
		VanillaHudElements.MOUNT_HEALTH, VanillaHudElements.INFO_BAR, VanillaHudElements.EXPERIENCE_LEVEL, VanillaHudElements.HELD_ITEM_TOOLTIP, VanillaHudElements.OVERLAY_MESSAGE
	);

	@Override
	public void onInitializeClient() {
		ClientConfig.load();
		ResourceLoader resources = ResourceLoader.get(PackType.CLIENT_RESOURCES);
		resources.registerReloader(AliceMod.id("expressions"), ExpressionLibrary.INSTANCE);
		resources.registerReloader(AliceMod.id("gestures"), GestureLibrary.INSTANCE);
		EntityRenderers.register(ModEntities.ALICE, AliceRenderer::new);
		ClientNetworking.register();
		AliceKeys.register();
		HudElementRegistry.attachElementBefore(VanillaHudElements.CHAT, AliceMod.id("caption"), CaptionHud.INSTANCE::render);
		for (Identifier id : HIDDEN_WHILE_TALKING) {
			HudElementRegistry.replaceElement(id, element -> (graphics, delta) -> {
				if (!(Minecraft.getInstance().screen instanceof DialogueScreen)) {
					element.render(graphics, delta);
				}
			});
		}
	}
}
