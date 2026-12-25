package net.alicemod.client;

import net.alicemod.AliceMod;
import net.alicemod.client.body.GestureLibrary;
import net.alicemod.client.face.ExpressionLibrary;
import net.alicemod.client.render.AliceRenderer;
import net.alicemod.registry.ModEntities;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.resource.v1.ResourceLoader;
import net.minecraft.client.renderer.entity.EntityRenderers;
import net.minecraft.server.packs.PackType;

public final class AliceClient implements ClientModInitializer {
	@Override
	public void onInitializeClient() {
		ResourceLoader resources = ResourceLoader.get(PackType.CLIENT_RESOURCES);
		resources.registerReloader(AliceMod.id("expressions"), ExpressionLibrary.INSTANCE);
		resources.registerReloader(AliceMod.id("gestures"), GestureLibrary.INSTANCE);
		EntityRenderers.register(ModEntities.ALICE, AliceRenderer::new);
	}
}
