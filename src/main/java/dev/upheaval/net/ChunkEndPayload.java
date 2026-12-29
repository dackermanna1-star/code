package dev.upheaval.net;

import dev.upheaval.Upheaval;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/**
 * A chunk stops being simulated.
 *
 * @param easeTicks if positive, the chunk eases into the given pose over this many ticks before disappearing, because
 *     the server is about to put real blocks there; if zero it disappears now
 */
public record ChunkEndPayload(int id, int easeTicks, double x, double y, double z, float[] rotation) implements CustomPacketPayload {
    public static final Type<ChunkEndPayload> TYPE = new Type<>(Upheaval.id("chunk_end"));
    public static final StreamCodec<RegistryFriendlyByteBuf, ChunkEndPayload> CODEC = StreamCodec.ofMember(ChunkEndPayload::write, ChunkEndPayload::read);

    public static ChunkEndPayload now(int id) {
        return new ChunkEndPayload(id, 0, 0, 0, 0, new float[] {0, 0, 0, 1});
    }

    private void write(RegistryFriendlyByteBuf buf) {
        buf.writeVarInt(this.id);
        buf.writeByte(this.easeTicks);
        if (this.easeTicks > 0) {
            buf.writeDouble(this.x);
            buf.writeDouble(this.y);
            buf.writeDouble(this.z);
            for (float f : this.rotation) {
                buf.writeFloat(f);
            }
        }
    }

    private static ChunkEndPayload read(RegistryFriendlyByteBuf buf) {
        int id = buf.readVarInt();
        int ease = buf.readByte();
        if (ease <= 0) {
            return now(id);
        }
        return new ChunkEndPayload(id, ease, buf.readDouble(), buf.readDouble(), buf.readDouble(),
            new float[] {buf.readFloat(), buf.readFloat(), buf.readFloat(), buf.readFloat()});
    }

    @Override
    public Type<ChunkEndPayload> type() {
        return TYPE;
    }
}
