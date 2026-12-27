package dev.wherespaceexists.test;

import dev.wherespaceexists.client.planet.PlanetRenderer;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.minecraft.client.gui.screens.worldselection.WorldCreationUiState;

/**
 * Flies the real client from the ground to deep space and photographs the journey.
 *
 * <p>Choose what to photograph with the {@code ASCENT_SHOTS} environment variable: entries of {@code name:time:y:yaw:pitch}
 * separated by commas.
 */
public final class AscentTest implements FabricClientGameTest {
	private static final String DEFAULT_SHOTS = "ground:3000:-:-60:0,climb:3000:260:-60:10,high:3000:600:-60:18,edge:3000:1200:-60:25,space:3000:4000:-60:45,far:3000:20000:-60:75";

	private static String setting(String name, String fallback) {
		String value = System.getenv(name);
		return value == null ? fallback : value;
	}

	@Override
	public void runTest(ClientGameTestContext context) {
		String shots = setting("ASCENT_SHOTS", DEFAULT_SHOTS);
		String seed = setting("ASCENT_SEED", "12345");
		int renderDistance = Integer.parseInt(setting("ASCENT_DISTANCE", "8"));
		context.runOnClient(client -> {
			client.options.renderDistance().set(renderDistance);
			client.options.hideGui = true;
			client.getWindow().setWindowed(854, 480);
			client.options.pauseOnLostFocus = false;
		});
		try (TestSingleplayerContext world = context.worldBuilder()
				.setUseConsistentSettings(false)
				.adjustSettings(settings -> {
					settings.setSeed(seed);
					settings.setGameMode(WorldCreationUiState.SelectedGameMode.CREATIVE);
					settings.setAllowCommands(true);
				}).create()) {
			world.getServer().runCommand("gamerule minecraft:advance_time false");
			world.getServer().runCommand("gamerule minecraft:advance_weather false");
			world.getServer().runCommand("weather clear");
			world.getServer().runCommand("gamemode spectator @a");
			for (String shot : shots.split(",")) {
				String[] parts = shot.split(":");
				String x = parts.length > 5 ? parts[5] : "0";
				String z = parts.length > 6 ? parts[6] : "0";
				String y = parts[2];
				if (y.equals("-")) {
					y = world.getServer().computeOnServer(server -> {
						int blockX = Integer.parseInt(x);
						int blockZ = Integer.parseInt(z);
						server.overworld().getChunk(blockX >> 4, blockZ >> 4);
						return Integer.toString(server.overworld().getHeight(net.minecraft.world.level.levelgen.Heightmap.Types.MOTION_BLOCKING, blockX, blockZ) + 2);
					});
				}
				world.getServer().runCommand("time set " + parts[1]);
				world.getServer().runCommand("tp @a " + x + " " + y + " " + z + " " + parts[3] + " " + parts[4]);
				context.waitTicks(8);
				boolean nearGround = Double.parseDouble(y) < 800.0;
				try {
					context.waitFor(client -> PlanetRenderer.get().stats().settled() && (!nearGround || client.levelRenderer.hasRenderedAllSections()), 260);
				} catch (AssertionError e) {
					System.out.println("ASCENT " + parts[0] + " was not ready in time");
				}
				context.waitTicks(4);
				System.out.println("ASCENT " + parts[0] + " y=" + y + " " + context.computeOnClient(client -> PlanetRenderer.get().stats()));
				context.takeScreenshot(parts[0]);
			}
		}
	}
}
