package dev.stratus.test;

import dev.stratus.Stratus;
import dev.stratus.network.WeatherForecastPayload;
import io.netty.buffer.ByteBuf;
import io.netty.buffer.Unpooled;
import net.fabricmc.api.DedicatedServerModInitializer;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerTickEvents;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.server.MinecraftServer;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Checks the mod on a real dedicated server, then writes a report and stops the server. Only active when
 * {@code -Dstratus.serverReport=<file>} is set. Fabric's {@code @GameTest} cannot be used here because the annotation
 * does not load outside a development environment.
 */
public final class StratusServerTest implements DedicatedServerModInitializer {
	/** The forecaster works every 40 ticks, so it runs several times. */
	private static final int TICKS = 200;

	private int ticks;

	@Override
	public void onInitializeServer() {
		String report = System.getProperty("stratus.serverReport");
		if (report != null) {
			ServerTickEvents.END_SERVER_TICK.register(server -> {
				if (++this.ticks == TICKS) {
					this.finish(server, Path.of(report));
				}
			});
		}
	}

	private void finish(MinecraftServer server, Path report) {
		check(server.isDedicatedServer(), "This is not a dedicated server");
		check(FabricLoader.getInstance().isModLoaded(Stratus.MOD_ID), "Stratus is not loaded");

		WeatherForecastPayload sent = new WeatherForecastPayload(12_345, WeatherForecastPayload.UNKNOWN);
		ByteBuf buffer = Unpooled.buffer();
		WeatherForecastPayload.CODEC.encode(buffer, sent);
		check(sent.equals(WeatherForecastPayload.CODEC.decode(buffer)), "The forecast changed on its way");

		String result = "passed after " + this.ticks + " server ticks";
		Stratus.LOGGER.info("Server test {}", result);
		try {
			Files.writeString(report, result);
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}

		server.halt(false);
	}

	private static void check(boolean condition, String message) {
		if (!condition) {
			throw new AssertionError(message);
		}
	}
}
