package dev.stratus;

import dev.stratus.network.WeatherForecastPayload;
import dev.stratus.server.WeatherForecaster;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerTickEvents;
import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import net.minecraft.resources.Identifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Common entry point.
 *
 * <p>Everything visual lives on the client. The only thing that runs on a server is the
 * {@link WeatherForecaster}, which tells clients how long the current weather will last so that a storm can be
 * seen building up before the first drop falls. It never changes gameplay weather.
 */
public final class Stratus implements ModInitializer {
	public static final String MOD_ID = "stratus";
	public static final Logger LOGGER = LoggerFactory.getLogger("Stratus");

	@Override
	public void onInitialize() {
		PayloadTypeRegistry.playS2C().register(WeatherForecastPayload.TYPE, WeatherForecastPayload.CODEC);
		ServerTickEvents.END_WORLD_TICK.register(new WeatherForecaster());
	}

	public static Identifier id(String path) {
		return Identifier.fromNamespaceAndPath(MOD_ID, path);
	}
}
