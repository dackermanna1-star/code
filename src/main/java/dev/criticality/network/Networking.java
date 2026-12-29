package dev.criticality.network;

import dev.criticality.block.NuclearDeviceBlock;
import dev.criticality.block.NuclearDeviceBlockEntity;
import dev.criticality.registry.ModRegistries;
import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;

public final class Networking {
	private Networking() {
	}

	public static void init() {
		PayloadTypeRegistry.playS2C().register(DetonationPayload.TYPE, DetonationPayload.CODEC);
		PayloadTypeRegistry.playS2C().register(StopPayload.TYPE, StopPayload.CODEC);
		PayloadTypeRegistry.playS2C().register(OpenDeviceScreenPayload.TYPE, OpenDeviceScreenPayload.CODEC);
		PayloadTypeRegistry.playC2S().register(ConfigureDevicePayload.TYPE, ConfigureDevicePayload.CODEC);
		ServerPlayNetworking.registerGlobalReceiver(ConfigureDevicePayload.TYPE, (payload, context) -> configure(payload, context.player()));
	}

	private static void configure(ConfigureDevicePayload payload, ServerPlayer player) {
		if (player.isSpectator()) {
			return;
		}
		ServerLevel level = player.level();
		// Distance first: it also keeps clients from making the server load arbitrary chunks.
		if (!player.isWithinBlockInteractionRange(payload.pos(), 3.0) || !(level.getBlockEntity(payload.pos()) instanceof NuclearDeviceBlockEntity device)) {
			return;
		}
		if (NuclearDeviceBlock.mayConfigure(player)
				&& level.registryAccess().lookupOrThrow(ModRegistries.DEVICE).get(payload.settings().profile()).isPresent()) {
			device.setSettings(payload.settings());
		}
		if (payload.arm() && NuclearDeviceBlock.mayIgnite(player)) {
			NuclearDeviceBlock.arm(level, payload.pos(), player);
		}
	}
}
