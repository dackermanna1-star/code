package dev.umbralight.client.flashlight;

import com.mojang.blaze3d.platform.InputConstants;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.network.chat.Component;
import net.minecraft.world.entity.player.Player;

import dev.umbralight.Umbralight;
import dev.umbralight.client.config.UmbraConfig;
import dev.umbralight.client.config.UmbraConfigScreen;
import dev.umbralight.item.UmbraItems;
import dev.umbralight.network.FlashlightActionPayload;

/** Key bindings. The flashlight keys work while it is in either hand and also while mining or fighting. */
public final class FlashlightKeys {
	private static final KeyMapping.Category CATEGORY = KeyMapping.Category.register(Umbralight.id("main"));
	public static final KeyMapping TOGGLE = key("toggle_flashlight", InputConstants.KEY_G);
	public static final KeyMapping MODE = key("flashlight_mode", InputConstants.KEY_H);
	private static final KeyMapping SETTINGS = key("settings", InputConstants.KEY_K);
	private static final KeyMapping LIGHTING = key("toggle_lighting", InputConstants.UNKNOWN.getValue());

	private FlashlightKeys() {
	}

	private static KeyMapping key(String name, int code) {
		return new KeyMapping("key.umbralight." + name, InputConstants.Type.KEYSYM, code, CATEGORY);
	}

	public static void register() {
		KeyBindingHelper.registerKeyBinding(TOGGLE);
		KeyBindingHelper.registerKeyBinding(MODE);
		KeyBindingHelper.registerKeyBinding(SETTINGS);
		KeyBindingHelper.registerKeyBinding(LIGHTING);
	}

	public static void tick(Minecraft minecraft) {
		if (minecraft.player == null) {
			return;
		}
		while (TOGGLE.consumeClick()) {
			send(minecraft.player, false);
		}
		while (MODE.consumeClick()) {
			send(minecraft.player, true);
		}
		while (SETTINGS.consumeClick()) {
			minecraft.setScreen(new UmbraConfigScreen(null));
		}
		while (LIGHTING.consumeClick()) {
			UmbraConfig config = UmbraConfig.get();
			config.enabled = !config.enabled;
			config.save();
			minecraft.player.displayClientMessage(Component.translatable(config.enabled ? "message.umbralight.lighting_on" : "message.umbralight.lighting_off"), true);
		}
	}

	private static void send(Player player, boolean cycleMode) {
		boolean holding = player.getMainHandItem().is(UmbraItems.FLASHLIGHT) || player.getOffhandItem().is(UmbraItems.FLASHLIGHT);
		if (holding && ClientPlayNetworking.canSend(FlashlightActionPayload.TYPE)) {
			ClientPlayNetworking.send(new FlashlightActionPayload(cycleMode));
		}
	}
}
