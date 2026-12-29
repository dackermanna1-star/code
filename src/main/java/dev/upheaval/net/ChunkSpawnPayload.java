package dev.upheaval.net;

import dev.upheaval.Upheaval;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;

/**
 * A server-simulated chunk of one or more blocks comes loose.
 *
 * @param rotation orientation quaternion xyzw
 * @param offsets block centres relative to the chunk centre, xyz per block, in half blocks
 */
public record ChunkSpawnPayload(int id, double x, double y, double z, float[] rotation, byte[] offsets, BlockState[] states) implements CustomPacketPayload {
    public static final int MAX_BLOCKS = 256;
    public static final Type<ChunkSpawnPayload> TYPE = new Type<>(Upheaval.id("chunk_spawn"));
    public static final StreamCodec<RegistryFriendlyByteBuf, ChunkSpawnPayload> CODEC = StreamCodec.ofMember(ChunkSpawnPayload::write, ChunkSpawnPayload::read);

    private void write(RegistryFriendlyByteBuf buf) {
        buf.writeVarInt(this.id);
        buf.writeDouble(this.x);
        buf.writeDouble(this.y);
        buf.writeDouble(this.z);
        for (int k = 0; k < 4; k++) {
            buf.writeFloat(this.rotation[k]);
        }
        buf.writeVarInt(this.states.length);
        buf.writeBytes(this.offsets);
        for (BlockState s : this.states) {
            buf.writeVarInt(Block.getId(s));
        }
    }

    private static ChunkSpawnPayload read(RegistryFriendlyByteBuf buf) {
        int id = buf.readVarInt();
        double x = buf.readDouble();
        double y = buf.readDouble();
        double z = buf.readDouble();
        float[] q = {buf.readFloat(), buf.readFloat(), buf.readFloat(), buf.readFloat()};
        int n = buf.readVarInt();
        if (n < 1 || n > MAX_BLOCKS) {
            throw new IllegalArgumentException("Bad chunk size: " + n);
        }
        byte[] offsets = new byte[n * 3];
        buf.readBytes(offsets);
        BlockState[] states = new BlockState[n];
        for (int i = 0; i < n; i++) {
            states[i] = Block.stateById(buf.readVarInt());
        }
        return new ChunkSpawnPayload(id, x, y, z, q, offsets, states);
    }

    @Override
    public Type<ChunkSpawnPayload> type() {
        return TYPE;
    }
}
