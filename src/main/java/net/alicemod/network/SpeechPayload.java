package net.alicemod.network;

import net.alicemod.AliceMod;
import net.alicemod.speech.SpeechScript;
import net.minecraft.network.FriendlyByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/** To everybody in earshot: she says this out loud. */
public record SpeechPayload(int entityId, SpeechScript script) implements CustomPacketPayload {
	public static final Type<SpeechPayload> TYPE = new Type<>(AliceMod.id("speech"));
	public static final StreamCodec<FriendlyByteBuf, SpeechPayload> CODEC = StreamCodec.composite(
		ByteBufCodecs.VAR_INT, SpeechPayload::entityId, SpeechScript.STREAM_CODEC, SpeechPayload::script, SpeechPayload::new
	);

	@Override
	public Type<SpeechPayload> type() {
		return TYPE;
	}
}
