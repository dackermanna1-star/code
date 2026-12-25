package dev.crumplezone.net;

import dev.crumplezone.entity.CarEntity;
import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;

public final class Net {
	private Net() {
	}

	public static void register() {
		PayloadTypeRegistry.playS2C().register(CarStatePayload.TYPE, CarStatePayload.CODEC);
		PayloadTypeRegistry.playC2S().register(CarInputPayload.TYPE, CarInputPayload.CODEC);
		PayloadTypeRegistry.playC2S().register(CarActionPayload.TYPE, CarActionPayload.CODEC);

		// Only whoever is behind the wheel gets a say.
		ServerPlayNetworking.registerGlobalReceiver(CarInputPayload.TYPE, (payload, context) -> {
			if (context.player().getVehicle() instanceof CarEntity car && car.driver() == context.player()) {
				car.input(payload);
			}
		});
		ServerPlayNetworking.registerGlobalReceiver(CarActionPayload.TYPE, (payload, context) -> {
			if (context.player().getVehicle() instanceof CarEntity car && car.driver() == context.player()) {
				car.action(payload.action(), context.player());
			}
		});
	}
}
