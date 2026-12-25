package com.casinocraft.network;

import com.casinocraft.CasinoCraft;
import io.netty.buffer.ByteBuf;
import net.minecraft.core.BlockPos;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/**
 * Server to client: state of a coin pusher's playfield.
 *
 * @param full  whether {@code bodies} replaces the whole playfield instead of only listing what moved
 * @param phase shelf phase, or {@code -1 - phase} while the shelf is parked
 * @param data  encoded bodies, see {@link com.casinocraft.block.entity.PusherFieldCodec}
 */
public record PusherSyncPayload(BlockPos pos, boolean full, int phase, byte[] data) implements CustomPacketPayload {
	public static final Type<PusherSyncPayload> TYPE = new Type<>(CasinoCraft.id("pusher_sync"));
	public static final StreamCodec<ByteBuf, PusherSyncPayload> CODEC = StreamCodec.composite(
		BlockPos.STREAM_CODEC, PusherSyncPayload::pos,
		ByteBufCodecs.BOOL, PusherSyncPayload::full,
		ByteBufCodecs.VAR_INT, PusherSyncPayload::phase,
		ByteBufCodecs.byteArray(16384), PusherSyncPayload::data,
		PusherSyncPayload::new
	);

	@Override
	public Type<PusherSyncPayload> type() {
		return TYPE;
	}
}
