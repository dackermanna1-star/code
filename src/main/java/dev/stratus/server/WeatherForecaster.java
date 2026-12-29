package dev.stratus.server;

import dev.stratus.network.WeatherForecastPayload;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerTickEvents;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.level.gamerules.GameRules;
import net.minecraft.world.level.storage.ServerLevelData;

/** Periodically shares the remaining duration of the current weather with clients that have the mod. */
public final class WeatherForecaster implements ServerTickEvents.EndWorldTick {
	private static final int INTERVAL_TICKS = 40;

	@Override
	public void onEndTick(ServerLevel level) {
		if (level.getGameTime() % INTERVAL_TICKS != 0L || level.players().isEmpty() || !level.canHaveWeather()) {
			return;
		}

		WeatherForecastPayload payload = forecast(level);
		for (ServerPlayer player : level.players()) {
			if (ServerPlayNetworking.canSend(player, WeatherForecastPayload.TYPE)) {
				ServerPlayNetworking.send(player, payload);
			}
		}
	}

	private static WeatherForecastPayload forecast(ServerLevel level) {
		// The weather timers are always kept on the overworld, dimensions merely mirror them.
		if (!(level.getServer().overworld().getLevelData() instanceof ServerLevelData data)
				|| !level.getGameRules().get(GameRules.ADVANCE_WEATHER)) {
			return new WeatherForecastPayload(WeatherForecastPayload.UNKNOWN, WeatherForecastPayload.UNKNOWN);
		}

		// "/weather clear" sets a separate timer that holds the sky clear; it runs out before rainTime starts to count.
		int hold = Math.max(data.getClearWeatherTime(), 0);
		return new WeatherForecastPayload(hold + Math.max(data.getRainTime(), 0), hold + Math.max(data.getThunderTime(), 0));
	}
}
