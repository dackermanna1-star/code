package dev.upheaval.net;

import dev.upheaval.Upheaval;
import java.util.List;
import net.minecraft.core.BlockPos;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;

/**
 * "Something broke here." Carries which blocks were involved (a sample, for big events) so that the client can build
 * its effects out of the actual materials.
 *
 * @param total number of blocks really affected; at least {@code positions.length}
 * @param energy event strength: explosion power for blasts, impact speed in m/s for everything else
 */
public record DestructionPayload(Kind kind, double x, double y, double z, float energy, int total, long[] positions, BlockState[] states)
    implements CustomPacketPayload {

    public static final int MAX_SAMPLES = 420;
    public static final Type<DestructionPayload> TYPE = new Type<>(Upheaval.id("destruction"));
    public static final StreamCodec<RegistryFriendlyByteBuf, DestructionPayload> CODEC = StreamCodec.ofMember(DestructionPayload::write, DestructionPayload::read);

    public enum Kind {
        /** Fireball, crater, ejecta. */
        BLAST,
        /** Pressure wave only, e.g. wind charges. */
        WIND,
        /** Blocks giving way in place during a collapse. */
        CRUMBLE,
        /** Blocks that are about to give way. */
        STRESS,
        /** A flying or falling chunk going to pieces. */
        SHATTER;

        private static final Kind[] VALUES = values();
    }

    /** Builds a payload, thinning the block list evenly when it is too long to be worth sending whole. */
    public static DestructionPayload of(Kind kind, double x, double y, double z, float energy, List<BlockPos> positions, List<BlockState> states) {
        int n = positions.size();
        int keep = Math.min(n, MAX_SAMPLES);
        long[] p = new long[keep];
        BlockState[] s = new BlockState[keep];
        for (int i = 0; i < keep; i++) {
            int from = (int) ((long) i * n / keep);
            p[i] = positions.get(from).asLong();
            s[i] = states.get(from);
        }
        return new DestructionPayload(kind, x, y, z, energy, n, p, s);
    }

    private void write(RegistryFriendlyByteBuf buf) {
        buf.writeByte(this.kind.ordinal());
        buf.writeDouble(this.x);
        buf.writeDouble(this.y);
        buf.writeDouble(this.z);
        buf.writeFloat(this.energy);
        buf.writeVarInt(this.total);
        buf.writeVarInt(this.positions.length);
        int bx = (int) Math.floor(this.x);
        int by = (int) Math.floor(this.y);
        int bz = (int) Math.floor(this.z);
        for (int i = 0; i < this.positions.length; i++) {
            long p = this.positions[i];
            buf.writeVarInt(zigzag(BlockPos.getX(p) - bx));
            buf.writeVarInt(zigzag(BlockPos.getY(p) - by));
            buf.writeVarInt(zigzag(BlockPos.getZ(p) - bz));
            buf.writeVarInt(Block.getId(this.states[i]));
        }
    }

    private static DestructionPayload read(RegistryFriendlyByteBuf buf) {
        Kind kind = Kind.VALUES[Math.floorMod(buf.readByte(), Kind.VALUES.length)];
        double x = buf.readDouble();
        double y = buf.readDouble();
        double z = buf.readDouble();
        float energy = buf.readFloat();
        int total = buf.readVarInt();
        int n = buf.readVarInt();
        if (n < 0 || n > MAX_SAMPLES) {
            throw new IllegalArgumentException("Too many block samples: " + n);
        }
        int bx = (int) Math.floor(x);
        int by = (int) Math.floor(y);
        int bz = (int) Math.floor(z);
        long[] p = new long[n];
        BlockState[] s = new BlockState[n];
        for (int i = 0; i < n; i++) {
            p[i] = BlockPos.asLong(bx + unzigzag(buf.readVarInt()), by + unzigzag(buf.readVarInt()), bz + unzigzag(buf.readVarInt()));
            s[i] = Block.stateById(buf.readVarInt());
        }
        return new DestructionPayload(kind, x, y, z, energy, Math.max(total, n), p, s);
    }

    private static int zigzag(int v) {
        return v << 1 ^ v >> 31;
    }

    private static int unzigzag(int v) {
        return v >>> 1 ^ -(v & 1);
    }

    @Override
    public Type<DestructionPayload> type() {
        return TYPE;
    }
}
