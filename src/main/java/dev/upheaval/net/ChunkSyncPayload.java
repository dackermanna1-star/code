package dev.upheaval.net;

import dev.upheaval.Upheaval;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/**
 * Poses of all moving chunks near a player, plus what they hit since the last update.
 *
 * @param ids chunk ids
 * @param poses seven floats per chunk: position relative to the origin, then orientation xyzw
 * @param hits {@link #HIT_STRIDE} floats per impact: index into {@code ids}, contact position relative to the origin,
 *     upward component of the contact normal, approach speed
 */
public record ChunkSyncPayload(int originX, int originY, int originZ, int[] ids, float[] poses, float[] hits) implements CustomPacketPayload {
    public static final int HIT_STRIDE = 6;
    private static final int LIMIT = 2048;
    public static final Type<ChunkSyncPayload> TYPE = new Type<>(Upheaval.id("chunk_sync"));
    public static final StreamCodec<RegistryFriendlyByteBuf, ChunkSyncPayload> CODEC = StreamCodec.ofMember(ChunkSyncPayload::write, ChunkSyncPayload::read);

    private void write(RegistryFriendlyByteBuf buf) {
        buf.writeInt(this.originX);
        buf.writeInt(this.originY);
        buf.writeInt(this.originZ);
        buf.writeVarInt(this.ids.length);
        for (int i = 0; i < this.ids.length; i++) {
            buf.writeVarInt(this.ids[i]);
            int o = i * 7;
            buf.writeFloat(this.poses[o]);
            buf.writeFloat(this.poses[o + 1]);
            buf.writeFloat(this.poses[o + 2]);
            for (int k = 3; k < 7; k++) {
                buf.writeShort(Math.round(this.poses[o + k] * 32767f));
            }
        }
        buf.writeVarInt(this.hits.length / HIT_STRIDE);
        for (float h : this.hits) {
            buf.writeFloat(h);
        }
    }

    private static ChunkSyncPayload read(RegistryFriendlyByteBuf buf) {
        int ox = buf.readInt();
        int oy = buf.readInt();
        int oz = buf.readInt();
        int n = checked(buf.readVarInt());
        int[] ids = new int[n];
        float[] poses = new float[n * 7];
        for (int i = 0; i < n; i++) {
            ids[i] = buf.readVarInt();
            int o = i * 7;
            poses[o] = buf.readFloat();
            poses[o + 1] = buf.readFloat();
            poses[o + 2] = buf.readFloat();
            for (int k = 3; k < 7; k++) {
                poses[o + k] = buf.readShort() / 32767f;
            }
        }
        float[] hits = new float[checked(buf.readVarInt()) * HIT_STRIDE];
        for (int i = 0; i < hits.length; i++) {
            hits[i] = buf.readFloat();
        }
        return new ChunkSyncPayload(ox, oy, oz, ids, poses, hits);
    }

    private static int checked(int n) {
        if (n < 0 || n > LIMIT) {
            throw new IllegalArgumentException("Bad element count: " + n);
        }
        return n;
    }

    @Override
    public Type<ChunkSyncPayload> type() {
        return TYPE;
    }
}
