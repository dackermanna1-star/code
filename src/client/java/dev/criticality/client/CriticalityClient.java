package dev.criticality.client;

import com.mojang.blaze3d.platform.InputConstants;
import com.mojang.blaze3d.vertex.PoseStack;
import dev.criticality.Criticality;
import dev.criticality.client.config.ClientConfig;
import dev.criticality.client.device.DeviceBlockRenderer;
import dev.criticality.client.device.DeviceEntityRenderer;
import dev.criticality.client.device.DeviceItemRenderer;
import dev.criticality.client.device.DeviceModels;
import dev.criticality.client.gui.ConfigScreen;
import dev.criticality.client.gui.DeviceScreen;
import dev.criticality.client.render.DetonationRenderer;
import dev.criticality.client.sim.ClientDetonations;
import dev.criticality.client.sound.FallingDeviceSound;
import dev.criticality.client.sound.SoundDirector;
import dev.criticality.entity.NuclearDeviceEntity;
import dev.criticality.network.DetonationPayload;
import dev.criticality.network.OpenDeviceScreenPayload;
import dev.criticality.network.StopPayload;
import dev.criticality.registry.ModBlocks;
import dev.criticality.registry.ModEntities;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientEntityEvents;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientLifecycleEvents;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayConnectionEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.fabricmc.fabric.api.resource.v1.ResourceLoader;
import net.minecraft.client.Camera;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.blockentity.BlockEntityRenderers;
import net.minecraft.client.renderer.entity.EntityRenderers;
import net.minecraft.client.renderer.special.SpecialModelRenderers;
import net.minecraft.network.chat.CommonComponents;
import net.minecraft.network.chat.Component;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.resources.ResourceManagerReloadListener;
import org.joml.Matrix4f;
import org.joml.Vector4f;
import org.lwjgl.glfw.GLFW;

/** Client entry point: wires events, networking and renderers to the systems that do the work. */
public final class CriticalityClient implements ClientModInitializer {
	private static final ClientDetonations DETONATIONS = new ClientDetonations();
	private static final DetonationRenderer RENDERER = new DetonationRenderer();
	private static final SoundDirector SOUND = new SoundDirector();

	private KeyMapping openSettings;
	private KeyMapping toggleClouds;

	@Override
	public void onInitializeClient() {
		ClientConfig.get();

		SpecialModelRenderers.ID_MAPPER.put(Criticality.id("device"), DeviceItemRenderer.Unbaked.MAP_CODEC);
		BlockEntityRenderers.register(ModBlocks.DEVICE_BLOCK_ENTITY, DeviceBlockRenderer::new);
		EntityRenderers.register(ModEntities.DEVICE, DeviceEntityRenderer::new);
		ResourceLoader resources = ResourceLoader.get(PackType.CLIENT_RESOURCES);
		resources.registerReloader(DeviceModels.ID, new DeviceModels());
		resources.registerReloader(Criticality.id("detonation_shaders"), (ResourceManagerReloadListener) manager -> RENDERER.onResourceReload());

		ClientPlayNetworking.registerGlobalReceiver(DetonationPayload.TYPE, (payload, context) -> DETONATIONS.add(payload.info()));
		ClientPlayNetworking.registerGlobalReceiver(StopPayload.TYPE, (payload, context) -> DETONATIONS.clear());
		ClientPlayNetworking.registerGlobalReceiver(OpenDeviceScreenPayload.TYPE, (payload, context) -> DeviceScreen.open(context.client(), payload));
		// Compiled while the player is still looking at the loading screen instead of in the first frame of a flash.
		ClientPlayConnectionEvents.JOIN.register((handler, sender, client) -> client.execute(RENDERER::prepare));
		ClientPlayConnectionEvents.DISCONNECT.register((handler, client) -> client.execute(DETONATIONS::clear));
		ClientLifecycleEvents.CLIENT_STOPPING.register(client -> {
			DETONATIONS.clear();
			RENDERER.close();
		});
		ClientEntityEvents.ENTITY_LOAD.register((entity, level) -> {
			if (entity instanceof NuclearDeviceEntity device) {
				Minecraft.getInstance().execute(() -> {
					// Its data arrives together with the entity but is applied after this event.
					if (device.isDropped() && !device.isRemoved()) {
						Minecraft.getInstance().getSoundManager().play(new FallingDeviceSound(device));
					}
				});
			}
		});

		KeyMapping.Category category = KeyMapping.Category.register(Criticality.id("main"));
		openSettings = KeyBindingHelper.registerKeyBinding(new KeyMapping("key.criticality.settings", GLFW.GLFW_KEY_K, category));
		toggleClouds = KeyBindingHelper.registerKeyBinding(new KeyMapping("key.criticality.toggle_clouds", InputConstants.UNKNOWN.getValue(), category));
		ClientTickEvents.END_CLIENT_TICK.register(this::tick);
	}

	private void tick(Minecraft minecraft) {
		DETONATIONS.tick(minecraft);
		if (minecraft.level != null) {
			SOUND.tick(minecraft, DETONATIONS.active());
		}
		while (openSettings.consumeClick()) {
			minecraft.setScreen(new ConfigScreen(minecraft.screen));
		}
		while (toggleClouds.consumeClick()) {
			ClientConfig config = ClientConfig.get();
			config.mushroomClouds = !config.mushroomClouds;
			config.save();
			if (minecraft.player != null) {
				minecraft.player.displayClientMessage(CommonComponents.optionStatus(Component.translatable("options.criticality.mushroom_clouds"), config.mushroomClouds), true);
			}
		}
	}

	public static ClientDetonations detonations() {
		return DETONATIONS;
	}

	public static DetonationRenderer renderer() {
		return RENDERER;
	}

	/** Called by the mixin once the world is complete and before the hand is drawn. */
	public static void renderDetonations(Matrix4f projection, Matrix4f view, Camera camera, Vector4f fog, float partialTick) {
		RENDERER.render(DETONATIONS.active(), projection, view, camera, fog, partialTick);
	}

	public static void shakeCamera(PoseStack pose, float partialTick) {
		CameraShake.apply(pose, DETONATIONS.active(), partialTick);
	}
}
