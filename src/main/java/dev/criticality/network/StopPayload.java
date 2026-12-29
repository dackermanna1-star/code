package dev.criticality.network;

import dev.criticality.Criticality;
import io.netty.buffer.ByteBuf;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/** Clears all detonations on the client. */
public record StopPayload() implements CustomPacketPayload {
	public static final StopPayload INSTANCE = new StopPayload();
	public static final Type<StopPayload> TYPE = new Type<>(Criticality.id("stop"));
	public static final StreamCodec<ByteBuf, StopPayload> CODEC = StreamCodec.unit(INSTANCE);

	@Override
	public Type<StopPayload> type() {
		return TYPE;
	}
}
