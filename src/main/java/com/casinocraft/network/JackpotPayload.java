package com.casinocraft.network;

import com.casinocraft.CasinoCraft;
import io.netty.buffer.ByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/** Server to client: current value of both progressive jackpots. */
public record JackpotPayload(long slots, long coinPusher) implements CustomPacketPayload {
	public static final Type<JackpotPayload> TYPE = new Type<>(CasinoCraft.id("jackpots"));
	public static final StreamCodec<ByteBuf, JackpotPayload> CODEC = StreamCodec.composite(
		ByteBufCodecs.VAR_LONG, JackpotPayload::slots,
		ByteBufCodecs.VAR_LONG, JackpotPayload::coinPusher,
		JackpotPayload::new
	);

	@Override
	public Type<JackpotPayload> type() {
		return TYPE;
	}
}
