package dev.wherespaceexists.terrain;

import dev.wherespaceexists.WhereSpaceExists;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/** Client to server: "what does the world look like here?" */
public record TileRequestPayload(int level, int x, int z) implements CustomPacketPayload {
	public static final Type<TileRequestPayload> TYPE = new Type<>(WhereSpaceExists.id("tile_request"));
	public static final StreamCodec<RegistryFriendlyByteBuf, TileRequestPayload> CODEC = StreamCodec.of(
			(buffer, payload) -> {
				buffer.writeByte(payload.level);
				buffer.writeVarInt(payload.x);
				buffer.writeVarInt(payload.z);
			},
			buffer -> new TileRequestPayload(buffer.readByte(), buffer.readVarInt(), buffer.readVarInt()));

	@Override
	public Type<TileRequestPayload> type() {
		return TYPE;
	}
}
