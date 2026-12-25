package net.alicemod.client;

import net.alicemod.client.ui.CaptionHud;
import net.alicemod.client.ui.DialogueScreen;
import net.alicemod.entity.AliceEntity;
import net.alicemod.network.DialogueClosePayload;
import net.alicemod.network.DialoguePayload;
import net.alicemod.network.SpeechPayload;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.Minecraft;

/** What the server says about her, turned into performance and interface. */
final class ClientNetworking {
	private ClientNetworking() {
	}

	static void register() {
		ClientPlayNetworking.registerGlobalReceiver(SpeechPayload.TYPE, (payload, context) -> {
			AliceEntity alice = find(context.client(), payload.entityId());
			if (alice != null) {
				AliceAnimator.of(alice).say(payload.script(), true);
				CaptionHud.INSTANCE.show(alice, payload.invites());
			}
		});
		ClientPlayNetworking.registerGlobalReceiver(DialoguePayload.TYPE, (payload, context) -> {
			AliceEntity alice = find(context.client(), payload.entityId());
			if (alice == null) {
				return;
			}
			CaptionHud.INSTANCE.clear();
			AliceAnimator.of(alice).say(payload.script(), false);
			if (context.client().screen instanceof DialogueScreen open && open.alice() == alice) {
				open.show(payload);
			} else {
				context.client().setScreen(new DialogueScreen(alice, payload));
			}
		});
		ClientPlayNetworking.registerGlobalReceiver(DialogueClosePayload.TYPE, (payload, context) -> {
			if (context.client().screen instanceof DialogueScreen open && (payload.entityId() < 0 || open.alice().getId() == payload.entityId())) {
				open.fadeOut();
			}
		});
	}

	private static AliceEntity find(Minecraft minecraft, int id) {
		return minecraft.level != null && minecraft.level.getEntity(id) instanceof AliceEntity alice ? alice : null;
	}
}
