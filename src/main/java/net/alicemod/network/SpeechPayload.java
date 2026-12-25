package net.alicemod.network;

import net.alicemod.AliceMod;
import net.alicemod.speech.SpeechScript;
import net.minecraft.network.FriendlyByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/**
 * To everybody in earshot: she says this out loud.
 *
 * @param invites whether this player can pick it up as the start of a conversation
 */
public record SpeechPayload(int entityId, SpeechScript script, boolean invites) implements CustomPacketPayload {
	public static final Type<SpeechPayload> TYPE = new Type<>(AliceMod.id("speech"));
	public static final StreamCodec<FriendlyByteBuf, SpeechPayload> CODEC = StreamCodec.composite(
		ByteBufCodecs.VAR_INT, SpeechPayload::entityId, SpeechScript.STREAM_CODEC, SpeechPayload::script, ByteBufCodecs.BOOL, SpeechPayload::invites, SpeechPayload::new
	);

	@Override
	public Type<SpeechPayload> type() {
		return TYPE;
	}
}
