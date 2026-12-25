package net.alicemod.client;

import net.alicemod.client.ui.CaptionHud;
import net.alicemod.client.ui.DialogueScreen;
import net.alicemod.entity.AliceEntity;
import net.alicemod.network.DialogueClosePayload;
import net.alicemod.network.DialoguePayload;
import net.alicemod.network.SpeechPayload;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.Minecraft;
import org.jspecify.annotations.Nullable;

/** What the server says about her, turned into performance and interface. */
final class ClientNetworking {
	/** How many ticks to wait for her to come into view, for instance right after a respawn. */
	private static final int PATIENCE = 60;
	private static @Nullable SpeechPayload early;
	private static int earlyTicks;

	private ClientNetworking() {
	}

	private static boolean speak(Minecraft minecraft, SpeechPayload payload) {
		AliceEntity alice = find(minecraft, payload.entityId());
		if (alice == null) {
			return false;
		}
		AliceAnimator.of(alice).say(payload.script(), true);
		CaptionHud.INSTANCE.show(alice, payload.invites());
		return true;
	}

	static void register() {
		ClientPlayNetworking.registerGlobalReceiver(SpeechPayload.TYPE, (payload, context) -> {
			early = speak(context.client(), payload) ? null : payload;
			earlyTicks = PATIENCE;
		});
		ClientTickEvents.END_CLIENT_TICK.register(minecraft -> {
			if (early != null && (speak(minecraft, early) || --earlyTicks <= 0)) {
				early = null;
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
