package dev.upheaval.net;

import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;

public final class UpheavalNetworking {
    private UpheavalNetworking() {
    }

    public static void register() {
        PayloadTypeRegistry.playS2C().register(DestructionPayload.TYPE, DestructionPayload.CODEC);
        PayloadTypeRegistry.playS2C().register(ChunkSpawnPayload.TYPE, ChunkSpawnPayload.CODEC);
        PayloadTypeRegistry.playS2C().register(ChunkSyncPayload.TYPE, ChunkSyncPayload.CODEC);
        PayloadTypeRegistry.playS2C().register(ChunkEndPayload.TYPE, ChunkEndPayload.CODEC);
    }

    /** Sends to every player within range whose client has the mod. */
    public static void broadcast(ServerLevel level, double x, double y, double z, double range, CustomPacketPayload payload) {
        for (ServerPlayer player : level.players()) {
            if (player.distanceToSqr(x, y, z) < range * range && ServerPlayNetworking.canSend(player, payload.type())) {
                ServerPlayNetworking.send(player, payload);
            }
        }
    }
}
