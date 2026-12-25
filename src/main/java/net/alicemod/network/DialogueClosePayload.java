package net.alicemod.network;

import net.alicemod.AliceMod;
import net.minecraft.network.FriendlyByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/** The conversation is over; the window should close. */
public record DialogueClosePayload(int entityId) implements CustomPacketPayload {
	public static final Type<DialogueClosePayload> TYPE = new Type<>(AliceMod.id("dialogue_close"));
	public static final StreamCodec<FriendlyByteBuf, DialogueClosePayload> CODEC = StreamCodec.composite(ByteBufCodecs.VAR_INT, DialogueClosePayload::entityId, DialogueClosePayload::new);

	@Override
	public Type<DialogueClosePayload> type() {
		return TYPE;
	}
}
