package dev.stratus.test;

import dev.stratus.Stratus;
import dev.stratus.client.StratusClient;
import dev.stratus.client.config.QualityPreset;
import dev.stratus.client.config.StratusConfig;
import dev.stratus.client.config.StratusOptionsScreen;
import dev.stratus.client.sim.Signal;
import dev.stratus.client.sim.WeatherPreview;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestDedicatedServerContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestServerConnection;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.minecraft.client.CloudStatus;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;

import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Properties;
import java.util.concurrent.CompletableFuture;

/** Checks behaviour instead of looks: weather changes, plant motion, other dimensions, switches, commands and reloads. */
public final class StratusSystemsTest implements FabricClientGameTest {
	private static final int TRANSITION_SECONDS = 12;
	private static final List<Signal> WATCHED = List.of(Signal.CLOUD_COVER, Signal.FRONT, Signal.STORM, Signal.PRECIPITATION, Signal.WETNESS, Signal.PUDDLES);

	@Override
	public void runTest(ClientGameTestContext context) {
		List<String> filter = Arrays.stream(System.getProperty("stratus.scenes", "").split(",")).filter(s -> !s.isBlank()).toList();
		if (!filter.isEmpty() && filter.stream().noneMatch(word -> word.startsWith("systems"))) {
			return;
		}

		context.runOnClient(client -> {
			client.options.cloudStatus().set(CloudStatus.FANCY);
			client.options.renderDistance().set(Integer.getInteger("stratus.distance", 5));
			client.options.simulationDistance().set(5);
			client.options.hideGui = true;
			client.options.enableVsync().set(false);
			StratusConfig.resetToDefaults();
			StratusConfig.get().adaptiveQuality = false;
			StratusConfig.get().localizedWeather = false;
			StratusConfig.get().transitionSeconds = TRANSITION_SECONDS;
		});

		// Needs an accepted EULA, so it has to be asked for.
		if (filter.contains("systems_server")) this.server(context);
		if (filter.equals(List.of("systems_server"))) return;

		try (TestSingleplayerContext game = context.worldBuilder().create()) {
			game.getServer().runOnServer(server -> Stage.build(server.overworld()));
			game.getServer().runCommand("gamemode spectator @a");
			game.getServer().runCommand("gamerule advance_time false");
			game.getServer().runCommand("time set 5000");
			this.teleport(game, 0.5, 1.7, -14.0, 5, 10);
			context.waitTicks(20);
			game.getClientWorld().waitForChunksDownload(1200);

			if (wants(filter, "systems_transition")) this.transition(context, game);
			if (wants(filter, "systems_sway")) this.sway(context, game);
			if (wants(filter, "systems_commands")) this.commands(context);
			if (wants(filter, "systems_reload")) this.reload(context);
			if (wants(filter, "systems_switches")) this.switches(context);
			if (wants(filter, "systems_dimensions")) this.dimensions(context, game);
			// Only meaningful when nothing else runs on the machine, so it has to be asked for.
			if (filter.contains("systems_cost")) this.cost(context, game);
		}
	}

	private static boolean wants(List<String> filter, String name) {
		return filter.isEmpty() || filter.contains("systems") || filter.contains(name);
	}

	/** Follows a server-side weather change and checks that everything moves gradually and in a sensible order. */
	private void transition(ClientGameTestContext context, TestSingleplayerContext game) {
		preview(context, WeatherPreview.AUTO);
		game.getServer().runCommand("weather clear");
		context.waitTicks(60);
		Map<Signal, Float> before = read(context);
		check(before.get(Signal.PRECIPITATION) < 0.01F, "It rains before the weather changed: " + before);

		game.getServer().runCommand("weather thunder");
		int cloudsAt = -1;
		int rainAt = -1;
		int puddlesAt = -1;
		Map<Signal, Float> last = before;
		int ticks = TRANSITION_SECONDS * 20 * 3;
		for (int tick = 0; tick < ticks; tick++) {
			context.waitTick();
			Map<Signal, Float> now = read(context);
			checkSmooth(last, now);
			if (cloudsAt < 0 && now.get(Signal.CLOUD_COVER) > before.get(Signal.CLOUD_COVER) + 0.15F) cloudsAt = tick;
			if (rainAt < 0 && now.get(Signal.PRECIPITATION) > 0.05F) rainAt = tick;
			if (puddlesAt < 0 && now.get(Signal.PUDDLES) > 0.02F) puddlesAt = tick;
			if (tick % 80 == 79) {
				Stratus.LOGGER.info("Storm moving in, tick {}: {}", tick + 1, now);
			}

			if (tick == 100 || tick == 200) {
				context.takeScreenshot("systems_transition_" + tick);
			}

			last = now;
		}

		Stratus.LOGGER.info("Clouds thickened at tick {}, rain began at {}, puddles at {}", cloudsAt, rainAt, puddlesAt);
		check(cloudsAt >= 0 && rainAt >= cloudsAt, "Clouds should build up before the rain");
		check(puddlesAt > rainAt, "Puddles should form after the rain began");
		check(last.get(Signal.PRECIPITATION) > 0.5F, "A thunderstorm should bring heavy rain: " + last);

		game.getServer().runCommand("weather clear");
		for (int tick = 0; tick < ticks; tick++) {
			context.waitTick();
			Map<Signal, Float> now = read(context);
			checkSmooth(last, now);
			last = now;
			if (tick % 80 == 79) {
				Stratus.LOGGER.info("Storm moving out, tick {}: {}", tick + 1, now);
			}
		}

		check(last.get(Signal.PRECIPITATION) < 0.05F, "The rain should have stopped: " + last);
		check(last.get(Signal.WETNESS) > 0.2F, "Surfaces should still be wet right after the rain: " + last);
	}

	/** Joins a dedicated server and checks that its forecast makes clouds build up before the rain begins. */
	private void server(ClientGameTestContext context) {
		Properties properties = new Properties();
		properties.setProperty("level-type", "minecraft:flat");
		try (TestDedicatedServerContext server = context.worldBuilder().createServer(properties)) {
			// Test worlds start with a frozen weather cycle. Rain that never comes must not bring clouds.
			server.runOnServer(s -> s.overworld().setWeatherParameters(0, 600, false, false));
			try (TestServerConnection connection = server.connect()) {
				preview(context, WeatherPreview.AUTO);
				connection.getClientWorld().waitForChunksDownload(1200);
				context.waitTicks(100);
				float frozen = build(context);
				server.runCommand("gamerule advance_weather true");
				context.waitTicks(200);
				float approaching = build(context);
				boolean raining = context.computeOnClient(client -> client.level.isRaining());
				Stratus.LOGGER.info("On a dedicated server: cloud build-up {} with a frozen cycle, {} with rain ahead, raining: {}", frozen, approaching, raining);
				check(frozen < 0.01F, "Clouds build up although the weather cycle is frozen");
				check(!raining, "The rain came too early for this check");
				check(approaching > 0.1F, "The forecast of the server had no effect");
			}
		}
	}

	private static float build(ClientGameTestContext context) {
		return context.computeOnClient(client -> StratusClient.get().simulator().current().get(Signal.BUILD));
	}

	private static void checkSmooth(Map<Signal, Float> last, Map<Signal, Float> now) {
		for (Signal signal : WATCHED) {
			check(Math.abs(now.get(signal) - last.get(signal)) < 0.06F, signal + " jumped from " + last.get(signal) + " to " + now.get(signal));
		}
	}

	/** Four pictures of the garden: two while the wind blows and two with vegetation motion turned off. */
	private void sway(ClientGameTestContext context, TestSingleplayerContext game) {
		preview(context, WeatherPreview.CLEAR);
		this.teleport(game, -7.0, 1.8, -20.0, 48, 14);
		for (String mode : new String[] {"still", "wind"}) {
			context.runOnClient(client -> {
				StratusConfig.get().vegetationMotion = mode.equals("wind") ? 1.0F : 0.0F;
				StratusConfig.get().windParticles = false;
			});
			context.waitTicks(40);
			context.takeScreenshot("systems_sway_" + mode + "_a");
			context.waitTicks(9);
			context.takeScreenshot("systems_sway_" + mode + "_b");
		}

		context.runOnClient(client -> StratusConfig.get().windParticles = true);
	}

	private void commands(ClientGameTestContext context) {
		run(context, "stratus status");
		run(context, "stratus preview fog");
		context.waitTicks(3);
		check(context.computeOnClient(client -> StratusClient.get().simulator().current().get(Signal.HAZE)) > 0.0F, "No haze in fog");
		run(context, "stratus options");
		context.waitForScreen(StratusOptionsScreen.class);
		context.setScreen(() -> null);
		run(context, "stratus reload");
		context.waitTicks(3);
		// Reloading replaced the settings of this test with those on disk.
		context.runOnClient(client -> {
			StratusConfig.get().adaptiveQuality = false;
			StratusConfig.get().localizedWeather = false;
		});
	}

	private void reload(ClientGameTestContext context) {
		preview(context, WeatherPreview.RAIN);
		CompletableFuture<Void> done = context.computeOnClient(client -> client.reloadResourcePacks());
		context.waitFor(client -> done.isDone() && client.getOverlay() == null, 1200);
		context.waitTicks(20);
		check(context.computeOnClient(client -> StratusClient.get().ownsTerrainShader()), "The terrain shader was lost in a resource reload");
		context.takeScreenshot("systems_after_reload");
	}

	private void switches(ClientGameTestContext context) {
		preview(context, WeatherPreview.RAIN);
		context.runOnClient(client -> client.options.improvedTransparency().set(true));
		context.waitTicks(40);
		context.takeScreenshot("systems_improved_transparency");
		context.runOnClient(client -> {
			client.options.improvedTransparency().set(false);
			StratusConfig.get().applyPreset(QualityPreset.BATTERY_SAVER);
		});
		context.waitTicks(40);
		context.takeScreenshot("systems_battery_saver");
		context.runOnClient(client -> StratusConfig.get().enabled = false);
		context.waitTicks(40);
		context.takeScreenshot("systems_disabled");
		context.runOnClient(client -> {
			StratusConfig.get().enabled = true;
			StratusConfig.get().applyPreset(QualityPreset.BALANCED);
		});
		context.waitTicks(20);
	}

	private void dimensions(ClientGameTestContext context, TestSingleplayerContext game) {
		preview(context, WeatherPreview.RAIN);
		for (String dimension : new String[] {"the_nether", "the_end", "overworld"}) {
			game.getServer().runCommand("execute in minecraft:" + dimension + " run tp @a 8 " + (dimension.equals("overworld") ? Stage.FLOOR : 80) + " -14 200 10");
			context.waitFor(client -> client.level != null && client.level.dimension().identifier().getPath().equals(dimension), 1200);
			context.waitTicks(10);
			game.getClientWorld().waitForChunksDownload(1200);
			context.waitTicks(30);
			boolean active = context.computeOnClient(client -> StratusClient.get().isActive(client.level));
			boolean overworld = context.computeOnClient(client -> client.level.dimension() == Level.OVERWORLD);
			check(active == overworld, "Weather active in " + dimension + ": " + active);
			context.takeScreenshot("systems_" + dimension);
		}
	}

	/** Relative cost of the presets. The absolute numbers say nothing about a machine with a GPU. */
	private void cost(ClientGameTestContext context, TestSingleplayerContext game) {
		this.teleport(game, 0.5, 1.7, -14.0, 5, 10);
		preview(context, WeatherPreview.STORM);
		context.waitTicks(40);
		this.tickCost(context);
		context.getInput().resizeWindow(1600, 900);
		for (int round = 0; round < 2; round++) {
			for (String mode : new String[] {"off", "battery_saver", "balanced", "high"}) {
				context.runOnClient(client -> {
					StratusConfig.get().enabled = !mode.equals("off");
					if (StratusConfig.get().enabled) {
						StratusConfig.get().applyPreset(QualityPreset.valueOf(mode.toUpperCase(Locale.ROOT)));
					}
				});
				context.waitTicks(8);
				long start = System.nanoTime();
				context.waitTicks(15);
				Stratus.LOGGER.info("Cost {}: {} ms", mode, (System.nanoTime() - start) / 15_000_000L);
			}
		}
	}

	/** Time the game thread spends per tick on the simulation and on keeping the surface map up to date. */
	private void tickCost(ClientGameTestContext context) {
		long nanos = context.computeOnClient(client -> {
			Vec3 camera = client.gameRenderer.getMainCamera().position();
			long start = System.nanoTime();
			for (int i = 0; i < 200; i++) {
				StratusClient.get().surfaceMap().tick(client.level, camera);
				StratusClient.get().simulator().tick(client.level, camera);
			}

			return (System.nanoTime() - start) / 200;
		});
		Stratus.LOGGER.info("Cost of simulation and surface map: {} microseconds per tick", nanos / 1000);
	}

	private void teleport(TestSingleplayerContext game, double x, double eye, double z, int yaw, int pitch) {
		game.getServer().runCommand(String.format(Locale.ROOT, "tp @a %.2f %.2f %.2f %d %d", x, Stage.FLOOR + eye - 1.62, z, yaw, pitch));
	}

	private static void preview(ClientGameTestContext context, WeatherPreview preview) {
		context.runOnClient(client -> StratusClient.get().simulator().setPreview(preview));
	}

	private static void run(ClientGameTestContext context, String command) {
		context.runOnClient(client -> client.player.connection.sendCommand(command));
		context.waitTick();
	}

	private static Map<Signal, Float> read(ClientGameTestContext context) {
		return context.computeOnClient(client -> {
			Map<Signal, Float> values = new EnumMap<>(Signal.class);
			for (Signal signal : WATCHED) {
				values.put(signal, StratusClient.get().simulator().current().get(signal));
			}

			return values;
		});
	}

	private static void check(boolean condition, String message) {
		if (!condition) {
			throw new AssertionError(message);
		}
	}
}
