package net.alicemod.network;

import net.alicemod.brain.AliceBrain;
import net.alicemod.dialogue.Conversation;
import net.alicemod.entity.AliceEntity;
import net.alicemod.world.AliceManager;
import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.server.level.ServerPlayer;

public final class AliceNetworking {
	private AliceNetworking() {
	}

	public static void register() {
		PayloadTypeRegistry.playS2C().register(SpeechPayload.TYPE, SpeechPayload.CODEC);
		PayloadTypeRegistry.playS2C().register(DialoguePayload.TYPE, DialoguePayload.CODEC);
		PayloadTypeRegistry.playS2C().register(DialogueClosePayload.TYPE, DialogueClosePayload.CODEC);
		PayloadTypeRegistry.playC2S().register(DialogueActionPayload.TYPE, DialogueActionPayload.CODEC);
		ServerPlayNetworking.registerGlobalReceiver(DialogueActionPayload.TYPE, (payload, context) -> receive(context.player(), payload));
	}

	private static void receive(ServerPlayer player, DialogueActionPayload payload) {
		if (payload.action() == DialogueActionPayload.Action.TALK) {
			AliceManager.of(player.level().getServer()).requestTalk(player);
			return;
		}
		AliceEntity alice = AliceManager.of(player.level().getServer()).alice();
		AliceBrain brain = alice == null ? null : alice.brain();
		Conversation conversation = brain == null ? null : brain.conversation();
		if (conversation == null || conversation.player() != player) {
			// Nobody is listening any more; make sure the window does not stay open.
			ServerPlayNetworking.send(player, new DialogueClosePayload(-1));
			return;
		}
		switch (payload.action()) {
			case CHOOSE -> conversation.choose(payload.sequence(), payload.option());
			case SAY -> conversation.type(payload.sequence(), payload.text());
			case CHANGE_TOPIC -> conversation.changeTopic(payload.sequence());
			case END -> conversation.end();
			case TALK -> {
			}
		}
	}
}
