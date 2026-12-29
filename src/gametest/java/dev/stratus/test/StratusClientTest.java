package dev.stratus.test;

import com.mojang.datafixers.util.Pair;
import dev.stratus.Stratus;
import dev.stratus.client.StratusClient;
import dev.stratus.client.config.StratusConfig;
import dev.stratus.client.config.StratusOptionsScreen;
import dev.stratus.client.sim.WeatherPreview;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.minecraft.client.CloudStatus;
import net.minecraft.client.gui.screens.worldselection.WorldCreationUiState;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Holder;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.Identifier;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.tags.StructureTags;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.levelgen.Heightmap;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;

/**
 * Runs the real client through a set of weather scenes and saves a screenshot of each.
 *
 * <p>{@code -Dstratus.scenes=rain,storm} limits the run to scenes whose name contains one of the given words.
 */
public final class StratusClientTest implements FabricClientGameTest {
	/** Ticks. World generation is slow on build machines without a GPU. */
	private static final int CHUNK_TIMEOUT = 20 * 60;

	private static final List<Scene> SCENES = List.of(
			new Scene("village_clear", "village", WeatherPreview.CLEAR, 4000, 10, 35, 18),
			new Scene("village_rain", "village", WeatherPreview.RAIN, 4000, 5, 35, 14),
			new Scene("village_storm", "village", WeatherPreview.STORM, 4000, 12, 35, 4),
			new Scene("village_after_rain", "village", WeatherPreview.AFTER_RAIN, 7000, 4, 35, 24),
			new Scene("village_ground", "village", WeatherPreview.AFTER_RAIN, 7000, 2, 125, 30),
			new Scene("village_sunset", "village", WeatherPreview.CLEAR, 12000, 14, 85, 0),
			new Scene("forest_clear", "forest", WeatherPreview.CLEAR, 4000, 6, 20, 5),
			new Scene("forest_fog", "forest", WeatherPreview.FOG, 700, 3, -80, 0),
			new Scene("forest_storm", "forest", WeatherPreview.STORM, 4000, 25, 20, 10),
			new Scene("snow", "snowy_plains", WeatherPreview.RAIN, 4000, 4, 35, 8),
			new Scene("desert", "desert", WeatherPreview.CLEAR, 8000, 5, 35, 5),
			new Scene("cave", "dripstone_caves", WeatherPreview.STORM, 4000, 0, 0, 5)
	);

	/** Close-ups on the {@link Stage}. Eye positions are absolute. */
	private static final List<CloseUp> CLOSE_UPS = List.of(
			new CloseUp("stage_street_rain", WeatherPreview.RAIN, 5000, 0.5, 1.7, -14.0, 5, 22),
			new CloseUp("stage_drizzle", WeatherPreview.DRIZZLE, 5000, 0.5, 1.7, -14.0, 5, 10),
			new CloseUp("stage_roof_rain", WeatherPreview.RAIN, 5000, 2.0, 1.7, -4.0, -50, 2),
			new CloseUp("stage_window_rain", WeatherPreview.RAIN, 5000, 10.5, 1.7, 4.5, 90, 4),
			new CloseUp("stage_garden_storm", WeatherPreview.STORM, 5000, -7.0, 1.8, -20.0, 48, 8),
			new CloseUp("stage_pane_rain", WeatherPreview.STORM, 5000, 8.2, 1.7, 4.0, 90, 0),
			new CloseUp("stage_pool_rain", WeatherPreview.RAIN, 5000, -8.5, 2.2, 1.0, 50, 24),
			new CloseUp("stage_street_after", WeatherPreview.AFTER_RAIN, 9000, 0.5, 1.7, -14.0, 5, 16),
			new CloseUp("stage_materials_after", WeatherPreview.AFTER_RAIN, 9000, 4.0, 2.6, -21.0, -45, 30),
			new CloseUp("stage_night_rain", WeatherPreview.RAIN, 18000, 0.5, 1.7, -14.0, -5, 12),
			new CloseUp("stage_night_fog", WeatherPreview.FOG, 18000, 0.5, 1.7, -16.0, -12, 4),
			new CloseUp("stage_garden_clear", WeatherPreview.CLEAR, 5000, -7.0, 1.8, -20.0, 48, 8)
	);

	@Override
	public void runTest(ClientGameTestContext context) {
		List<String> filter = Arrays.stream(System.getProperty("stratus.scenes", "").split(",")).filter(s -> !s.isBlank()).toList();
		context.runOnClient(client -> {
			client.options.cloudStatus().set(CloudStatus.FANCY);
			client.options.renderDistance().set(Integer.getInteger("stratus.distance", 8));
			client.options.simulationDistance().set(5);
			client.options.hideGui = true;
			client.options.enableVsync().set(false);
			StratusConfig.get().adaptiveQuality = false;
			StratusConfig.get().reflections = StratusConfig.ReflectionMode.SCREEN_SPACE;
		});

		if (!filter.isEmpty() && filter.stream().allMatch(word -> word.startsWith("systems"))) {
			return;
		}

		List<CloseUp> closeUps = CLOSE_UPS.stream().filter(shot -> matches(filter, shot.name)).toList();
		if (!closeUps.isEmpty() || filter.stream().anyMatch(word -> word.startsWith("stage"))) {
			this.runStage(context, closeUps, filter);
		}

		List<Scene> scenes = SCENES.stream().filter(scene -> matches(filter, scene.name)).toList();
		if (!scenes.isEmpty()) {
			this.runLandscapes(context, scenes);
		}
	}

	private static boolean matches(List<String> filter, String name) {
		return filter.isEmpty() || filter.stream().anyMatch(name::contains);
	}

	private void runStage(ClientGameTestContext context, List<CloseUp> shots, List<String> filter) {
		try (TestSingleplayerContext game = context.worldBuilder().create()) {
			game.getServer().runOnServer(server -> Stage.build(server.overworld()));
			game.getServer().runCommand("gamemode spectator @a");
			game.getServer().runCommand("tp @a 0 -50 0");
			context.waitTicks(20);
			game.getClientWorld().waitForChunksDownload(CHUNK_TIMEOUT);
			for (CloseUp shot : shots) {
				game.getServer().runCommand("time set " + shot.time);
				// Commands place the feet, the picture is taken from the eyes.
				game.getServer().runCommand(String.format(Locale.ROOT, "tp @a %.2f %.2f %.2f %d %d", shot.x, Stage.FLOOR + shot.eye - 1.62, shot.z, shot.yaw, shot.pitch));
				this.capture(context, game, shot.name, shot.preview);
			}

			if (matches(filter, "stage_lightning")) {
				this.lightning(context, game);
			}

			if (matches(filter, "stage_footprints")) {
				this.footprints(context, game);
			}

			if (matches(filter, "stage_options")) {
				context.runOnClient(client -> client.setScreen(new StratusOptionsScreen(null)));
				context.waitTicks(5);
				context.takeScreenshot("stage_options");
				context.runOnClient(client -> client.setScreen(null));
			}
		}
	}

	private void lightning(ClientGameTestContext context, TestSingleplayerContext game) {
		game.getServer().runCommand("time set 18000");
		game.getServer().runCommand(String.format(Locale.ROOT, "tp @a 0.5 %d -14 5 -8", Stage.FLOOR));
		context.runOnClient(client -> StratusClient.get().simulator().setPreview(WeatherPreview.STORM));
		context.waitTicks(20);
		settle(game);
		game.getServer().runCommand(String.format(Locale.ROOT, "summon lightning_bolt 12 %d 62", Stage.FLOOR));
		context.waitFor(client -> StratusClient.get().lightning().strikes().stream().anyMatch(strike -> strike.strength() == 1.0F));
		context.takeScreenshot("stage_lightning");
	}

	private void footprints(ClientGameTestContext context, TestSingleplayerContext game) {
		game.getServer().runCommand("time set 6000");
		game.getServer().runCommand("gamemode survival @a");
		game.getServer().runCommand(String.format(Locale.ROOT, "fill -8 %d -24 -4 %d 24 mud", Stage.FLOOR - 1, Stage.FLOOR - 1));
		game.getServer().runCommand(String.format(Locale.ROOT, "tp @a -6 %d 0 0 0", Stage.FLOOR));
		context.runOnClient(client -> StratusClient.get().simulator().setPreview(WeatherPreview.AFTER_RAIN));
		context.waitTicks(20);
		context.getInput().holdKeyFor(options -> options.keyUp, 40);
		context.waitTicks(5);
		context.runOnClient(client -> {
			client.player.setYRot(180.0F);
			client.player.setXRot(38.0F);
		});
		context.waitTicks(5);
		if (context.computeOnClient(client -> StratusClient.get().footprints().isEmpty())) {
			throw new AssertionError("Walking through mud left no footprints");
		}

		context.takeScreenshot("stage_footprints");
		game.getServer().runCommand("gamemode spectator @a");
	}

	private void runLandscapes(ClientGameTestContext context, List<Scene> scenes) {
		try (TestSingleplayerContext game = context.worldBuilder().setUseConsistentSettings(false).adjustSettings(settings -> {
			settings.setSeed("8675309");
			settings.setGameMode(WorldCreationUiState.SelectedGameMode.CREATIVE);
			settings.setAllowCommands(true);
		}).create()) {
			game.getServer().runCommand("gamerule advance_time false");
			game.getServer().runCommand("gamerule advance_weather false");
			game.getServer().runCommand("gamerule spawn_mobs false");
			game.getServer().runCommand("weather clear");
			game.getServer().runCommand("gamemode spectator @a");
			String biome = null;
			BlockPos anchor = BlockPos.ZERO;
			for (Scene scene : scenes) {
				if (!scene.biome.equals(biome)) {
					biome = scene.biome;
					String wanted = biome;
					BlockPos found = game.getServer().computeOnServer(server -> locate(server.overworld(), wanted));
					game.getServer().runCommand(String.format(Locale.ROOT, "tp @a %d 160 %d", found.getX(), found.getZ()));
					context.waitTicks(20);
					game.getClientWorld().waitForChunksDownload(CHUNK_TIMEOUT);
					anchor = game.getServer().computeOnServer(server -> wanted.endsWith("caves") ? cavern(server.overworld(), found) : clearing(server.overworld(), found));
				}

				game.getServer().runCommand("time set " + scene.time);
				game.getServer().runCommand(String.format(Locale.ROOT, "tp @a %d %d %d %d %d", anchor.getX(), anchor.getY() + scene.above, anchor.getZ(), scene.yaw,
						scene.pitch));
				this.capture(context, game, scene.name, scene.preview);
			}
		}
	}

	private void capture(ClientGameTestContext context, TestSingleplayerContext game, String name, WeatherPreview preview) {
		context.runOnClient(client -> StratusClient.get().simulator().setPreview(preview));
		context.waitTicks(20);
		settle(game);
		long start = System.nanoTime();
		context.waitTicks(20);
		Stratus.LOGGER.info("Scene {}: {} ms per tick and frame, {} particles", name, (System.nanoTime() - start) / 20_000_000L,
				context.computeOnClient(client -> client.particleEngine.countParticles()));
		context.takeScreenshot(name);
	}

	/** Waits for the meshes. Villagers and flowing water can keep single sections busy forever, which is fine for a picture. */
	private static void settle(TestSingleplayerContext game) {
		try {
			game.getClientWorld().waitForChunksRender(false, 300);
		} catch (AssertionError e) {
			Stratus.LOGGER.info("Some chunk sections are still being rebuilt");
		}
	}

	private static BlockPos locate(ServerLevel level, String biome) {
		if (biome.equals("village")) {
			BlockPos village = level.findNearestMapStructure(StructureTags.VILLAGE, BlockPos.ZERO, 60, false);
			if (village == null) {
				throw new AssertionError("No village near the origin");
			}

			return village;
		}

		ResourceKey<Biome> key = ResourceKey.create(Registries.BIOME, Identifier.withDefaultNamespace(biome));
		if (biome.endsWith("caves")) {
			Pair<BlockPos, Holder<Biome>> result = level.findClosestBiome3d(holder -> holder.is(key), BlockPos.ZERO.atY(-10), 3000, 64, 32);
			if (result == null || result.getFirst().getY() >= 40) {
				throw new AssertionError("No " + biome + " found");
			}

			return result.getFirst();
		}

		// The first hit is usually on a border. Continue until the biome also surrounds the spot, else take the best one.
		BlockPos best = null;
		int bestCount = -1;
		for (int attempt = 0; attempt < 64; attempt++) {
			BlockPos start = new BlockPos((attempt % 8 - 4) * 1300, 70, (attempt / 8 - 4) * 1300);
			Pair<BlockPos, Holder<Biome>> result = level.findClosestBiome3d(holder -> holder.is(key), start, 1000, 64, 64);
			if (result != null) {
				BlockPos center = result.getFirst().atY(70);
				int inland = 0;
				for (int i = 0; i < 8; i++) {
					double angle = i * Math.PI / 4.0;
					inland += level.getUncachedNoiseBiome((int) (center.getX() + Math.cos(angle) * 56.0) >> 2, 17, (int) (center.getZ() + Math.sin(angle) * 56.0) >> 2).is(key) ? 1 : 0;
				}

				if (inland > bestCount) {
					bestCount = inland;
					best = center;
				}
			}

			if (bestCount == 8) {
				break;
			}
		}

		if (best == null) {
			throw new AssertionError("No " + biome + " found");
		}

		return best;
	}

	/** Finds a column near the centre whose surroundings are free of leaves at eye level. */
	private static BlockPos clearing(ServerLevel level, BlockPos center) {
		BlockPos best = center;
		int bestScore = -1;
		for (int dx = -24; dx <= 24; dx += 2) {
			for (int dz = -24; dz <= 24; dz += 2) {
				int x = center.getX() + dx;
				int z = center.getZ() + dz;
				int ground = level.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, x, z);
				int score = 0;
				for (int ox = -3; ox <= 3; ox++) {
					for (int oz = -3; oz <= 3; oz++) {
						if (level.getHeight(Heightmap.Types.MOTION_BLOCKING, x + ox, z + oz) <= ground + 1) {
							score++;
						}
					}
				}

				if (score > bestScore && !level.getBlockState(new BlockPos(x, ground - 1, z)).liquid()) {
					bestScore = score;
					best = new BlockPos(x, ground, z);
				}
			}
		}

		return best;
	}

	/** Finds the floor of the roomiest air pocket around the centre, looking south, and lights it. */
	private static BlockPos cavern(ServerLevel level, BlockPos center) {
		BlockPos best = center;
		int bestScore = -1;
		for (BlockPos pos : BlockPos.betweenClosed(center.offset(-40, -24, -40), center.offset(40, 24, 40))) {
			if (level.getBlockState(pos).isAir() && level.getBlockState(pos.below()).isSolidRender()) {
				int score = 0;
				while (score < 16 && level.getBlockState(pos.offset(0, 2, score)).isAir()) {
					score++;
				}

				if (score > bestScore) {
					bestScore = score;
					best = pos.immutable();
				}
			}
		}

		level.setBlock(best.offset(2, 0, 5), Blocks.GLOWSTONE.defaultBlockState(), Block.UPDATE_ALL);
		return best;
	}

	private record CloseUp(String name, WeatherPreview preview, int time, double x, double eye, double z, int yaw, int pitch) {
	}

	private record Scene(String name, String biome, WeatherPreview preview, int time, int above, int yaw, int pitch) {
	}
}
