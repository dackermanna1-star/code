package com.casinocraft.network;

import com.casinocraft.CasinoCraft;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.ComponentSerialization;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/** Server to client: a short message shown on the display of the open machine. */
public record NoticePayload(Component message) implements CustomPacketPayload {
	public static final Type<NoticePayload> TYPE = new Type<>(CasinoCraft.id("notice"));
	public static final StreamCodec<RegistryFriendlyByteBuf, NoticePayload> CODEC =
		ComponentSerialization.STREAM_CODEC.map(NoticePayload::new, NoticePayload::message);

	@Override
	public Type<NoticePayload> type() {
		return TYPE;
	}
}
