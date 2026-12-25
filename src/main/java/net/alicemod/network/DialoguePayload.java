package net.alicemod.network;

import java.util.ArrayList;
import java.util.List;
import net.alicemod.AliceMod;
import net.alicemod.speech.SpeechScript;
import net.minecraft.network.FriendlyByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/**
 * To the player she is talking with: her line and what can be answered.
 *
 * @param sequence identifies this turn; answers to an older one are ignored
 * @param expectsText whether she asked something that is best answered in the player's own words
 * @param relationship index of the relationship level
 */
public record DialoguePayload(int entityId, int sequence, SpeechScript script, List<String> options, boolean expectsText, int relationship) implements CustomPacketPayload {
	public static final Type<DialoguePayload> TYPE = new Type<>(AliceMod.id("dialogue"));
	public static final StreamCodec<FriendlyByteBuf, DialoguePayload> CODEC = StreamCodec.composite(
		ByteBufCodecs.VAR_INT, DialoguePayload::entityId,
		ByteBufCodecs.VAR_INT, DialoguePayload::sequence,
		SpeechScript.STREAM_CODEC, DialoguePayload::script,
		ByteBufCodecs.collection(ArrayList::new, ByteBufCodecs.stringUtf8(256), 12), DialoguePayload::options,
		ByteBufCodecs.BOOL, DialoguePayload::expectsText,
		ByteBufCodecs.VAR_INT, DialoguePayload::relationship,
		DialoguePayload::new
	);

	@Override
	public Type<DialoguePayload> type() {
		return TYPE;
	}
}
