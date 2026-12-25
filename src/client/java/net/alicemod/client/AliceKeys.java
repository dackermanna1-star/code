package net.alicemod.client;

import com.mojang.blaze3d.platform.InputConstants;
import net.alicemod.AliceMod;
import net.alicemod.network.DialogueActionPayload;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.KeyMapping;
import org.lwjgl.glfw.GLFW;

/** One key does it all: talks to her when she is near, and calls her over when she is not. */
public final class AliceKeys {
	public static final KeyMapping TALK = KeyBindingHelper.registerKeyBinding(
		new KeyMapping("key.alice.talk", InputConstants.Type.KEYSYM, GLFW.GLFW_KEY_G, KeyMapping.Category.register(AliceMod.id("alice")))
	);

	private AliceKeys() {
	}

	static void register() {
		ClientTickEvents.END_CLIENT_TICK.register(minecraft -> {
			while (TALK.consumeClick()) {
				if (minecraft.player != null && minecraft.screen == null && ClientPlayNetworking.canSend(DialogueActionPayload.TYPE)) {
					ClientPlayNetworking.send(new DialogueActionPayload(DialogueActionPayload.Action.TALK, 0, 0, ""));
				}
			}
		});
	}
}
