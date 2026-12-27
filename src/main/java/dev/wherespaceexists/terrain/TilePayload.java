package dev.wherespaceexists.terrain;

import dev.wherespaceexists.WhereSpaceExists;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/**
 * Server to client: one tile of terrain.
 *
 * @param heights solid ground height, {@link TileLayout#BORDERED} squared, in 1/{@link TileLayout#HEIGHT_SCALE} blocks
 * @param biomes biome registry ids, {@link TileLayout#TILE} squared
 */
public record TilePayload(int level, int x, int z, int seaLevel, short[] heights, short[] biomes) implements CustomPacketPayload {
	public static final Type<TilePayload> TYPE = new Type<>(WhereSpaceExists.id("tile"));
	public static final StreamCodec<RegistryFriendlyByteBuf, TilePayload> CODEC = StreamCodec.of(TilePayload::write, TilePayload::read);

	private static void write(RegistryFriendlyByteBuf buffer, TilePayload payload) {
		buffer.writeByte(payload.level);
		buffer.writeVarInt(payload.x);
		buffer.writeVarInt(payload.z);
		buffer.writeVarInt(payload.seaLevel);
		// Neighbouring samples are close together, so differences compress far better than absolute values.
		writeDeltas(buffer, payload.heights);
		writeDeltas(buffer, payload.biomes);
	}

	private static TilePayload read(RegistryFriendlyByteBuf buffer) {
		return new TilePayload(buffer.readByte(), buffer.readVarInt(), buffer.readVarInt(), buffer.readVarInt(),
				readDeltas(buffer, TileLayout.BORDERED * TileLayout.BORDERED), readDeltas(buffer, TileLayout.TILE * TileLayout.TILE));
	}

	private static void writeDeltas(RegistryFriendlyByteBuf buffer, short[] values) {
		short previous = 0;
		for (short value : values) {
			buffer.writeShort(value - previous);
			previous = value;
		}
	}

	private static short[] readDeltas(RegistryFriendlyByteBuf buffer, int length) {
		short[] values = new short[length];
		short previous = 0;
		for (int i = 0; i < length; i++) {
			previous += buffer.readShort();
			values[i] = previous;
		}
		return values;
	}

	@Override
	public Type<TilePayload> type() {
		return TYPE;
	}
}
