package dev.wherespaceexists.test;

import dev.wherespaceexists.client.planet.PlanetRenderer;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.minecraft.client.gui.screens.worldselection.WorldCreationUiState;

/**
 * Flies the real client from the ground to deep space and photographs the journey.
 *
 * <p>Choose what to photograph with the {@code ASCENT_SHOTS} environment variable: entries of {@code name:time:y:yaw:pitch[:x:z[:extra ticks]]}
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
			client.options.cloudStatus().set(net.minecraft.client.CloudStatus.FANCY);
			client.options.hideGui = true;
			// The blur behind the loading screen takes seconds per frame without a graphics card, and the server waits for it.
			client.options.menuBackgroundBlurriness().set(0);
			client.options.pauseOnLostFocus = false;
		});
		try (TestSingleplayerContext world = context.worldBuilder()
				.setUseConsistentSettings(false)
				.adjustSettings(settings -> {
					settings.setSeed(seed);
					settings.setGameMode(WorldCreationUiState.SelectedGameMode.CREATIVE);
					settings.setAllowCommands(true);
				}).create()) {
			int width = Integer.parseInt(setting("ASCENT_WIDTH", "854"));
			context.runOnClient(client -> client.getWindow().setWindowed(width, width * 9 / 16));
			context.waitTick();
			world.getServer().runCommand("gamerule minecraft:advance_time false");
			world.getServer().runCommand("gamerule minecraft:advance_weather false");
			world.getServer().runCommand("weather clear");
			world.getServer().runCommand("gamemode spectator @a");
			for (String shot : shots.split(",")) {
				String[] parts = shot.split(":");
				if (parts[0].equals("fly")) {
					FlightCheck.climb(context, world, Integer.parseInt(parts[1]), Integer.parseInt(parts[2]));
					continue;
				}
				if (parts[0].equals("reentry")) {
					FlightCheck.reentry(context, world, Integer.parseInt(parts[1]));
					continue;
				}
				if (parts[0].equals("elytra")) {
					FlightCheck.elytra(context, world, Integer.parseInt(parts[1]));
					continue;
				}
				if (parts[0].equals("sweep")) {
					FlightCheck.sweep(context, world, Double.parseDouble(parts[1]), Double.parseDouble(parts[2]), Integer.parseInt(parts[3]), Integer.parseInt(parts[4]));
					continue;
				}
				if (parts[0].equals("coverage")) {
					FlightCheck.describeCoverage(context);
					continue;
				}
				if (parts[0].equals("run")) {
					world.getServer().runCommand(parts[1]);
					context.waitTicks(Integer.parseInt(parts[2]));
					continue;
				}
				if (parts[0].equals("cross")) {
					FlightCheck.cross(context, world, Integer.parseInt(parts[1]), Integer.parseInt(parts[2]), Integer.parseInt(parts[3]));
					continue;
				}
				if (parts[0].equals("probe")) {
					FlightCheck.describeSea(context, Integer.parseInt(parts[1]), Integer.parseInt(parts[2]));
					continue;
				}
				if (parts[0].equals("load")) {
					FlightCheck.waitForChunks(context, world, renderDistance, Integer.parseInt(parts[1]));
					continue;
				}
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
				context.waitTicks(parts.length > 7 ? Integer.parseInt(parts[7]) : 4);
				System.out.println("ASCENT " + parts[0] + " y=" + y + " " + context.computeOnClient(client -> PlanetRenderer.get().stats()) + " chunks=" + context.computeOnClient(client -> client.level.getChunkSource().getLoadedChunksCount() + " sections=" + client.levelRenderer.countRenderedSections()));
				context.takeScreenshot(parts[0]);
				if (parts[0].endsWith("Vanilla")) {
					context.runOnClient(client -> PlanetRenderer.get().setEnabled(false));
					context.waitTicks(3);
					context.takeScreenshot(parts[0] + "Off");
					StringBuilder drawn = new StringBuilder();
					context.runOnClient(client -> {
						for (int chunkZ = -4; chunkZ <= 4; chunkZ++) {
							for (int chunkX = -4; chunkX <= 4; chunkX++) {
								for (int height = 24; height < 88; height += 16) {
									var pos = client.player.blockPosition().offset(chunkX * 16, 0, chunkZ * 16).atY(height);
									drawn.append(client.levelRenderer.isSectionCompiledAndVisible(pos) ? '#' : '.');
								}
								drawn.append(client.level.getChunkSource().getChunkNow(client.player.chunkPosition().x + chunkX, client.player.chunkPosition().z + chunkZ) == null ? "x " : "o ");
							}
							drawn.append("\nASCENT ");
						}
						PlanetRenderer.get().setEnabled(true);
					});
					System.out.println("ASCENT sections (y 24, 40, 56, 72; o = chunk loaded)\nASCENT " + drawn);
				}
			}
		}
	}
}
