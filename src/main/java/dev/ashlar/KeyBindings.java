package dev.ashlar;

import com.mojang.blaze3d.platform.InputConstants;

import dev.ashlar.screen.HudEditorScreen;
import dev.ashlar.screen.settings.SettingsScreen;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;

/** Key bindings, unbound by default so that they cannot clash with anything. */
final class KeyBindings {
	private static final KeyMapping.Category CATEGORY = KeyMapping.Category.register(Ashlar.id("main"));

	private KeyBindings() {
	}

	static void register() {
		KeyMapping settings = unbound("key.ashlar.settings");
		KeyMapping editor = unbound("key.ashlar.edit_hud");
		ClientTickEvents.END_CLIENT_TICK.register(client -> {
			while (settings.consumeClick()) {
				open(client, false);
			}

			while (editor.consumeClick()) {
				open(client, true);
			}
		});
	}

	private static KeyMapping unbound(String name) {
		return KeyBindingHelper.registerKeyBinding(new KeyMapping(name, InputConstants.Type.KEYSYM, InputConstants.UNKNOWN.getValue(), CATEGORY));
	}

	private static void open(Minecraft client, boolean editor) {
		if (client.screen == null) {
			client.setScreen(editor ? new HudEditorScreen(null) : new SettingsScreen(null));
		}
	}
}
