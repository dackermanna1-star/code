package dev.umbralight.test;

import java.awt.image.BufferedImage;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.lang.reflect.Field;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import javax.imageio.ImageIO;

import com.mojang.brigadier.StringReader;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.fabricmc.fabric.api.client.gametest.v1.screenshot.TestScreenshotOptions;
import net.fabricmc.fabric.api.client.gametest.v1.world.TestWorldBuilder;
import net.minecraft.client.CameraType;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.inventory.InventoryScreen;
import net.minecraft.client.gui.screens.worldselection.WorldCreationUiState;
import net.minecraft.commands.arguments.item.ItemParser;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.crafting.CraftingInput;
import net.minecraft.world.item.crafting.RecipeType;
import net.minecraft.world.phys.Vec3;

import dev.umbralight.client.config.Quality;
import dev.umbralight.client.config.UmbraConfig;
import dev.umbralight.client.config.UmbraConfigScreen;
import dev.umbralight.client.engine.LightingEngine;
import dev.umbralight.client.flashlight.FlashlightKeys;
import dev.umbralight.item.FlashlightItem;

/**
 * Drives the real game through a script, takes screenshots and checks their brightness.
 *
 * <p>The script is {@code tour.txt} in the test resources, or the file named by the environment variable
 * {@code UMBRALIGHT_TOUR}. One step per line, see {@link #run}.
 */
public final class TourTest implements FabricClientGameTest {
	private static final int WIDTH = 960;
	private static final int HEIGHT = 540;

	private TestSingleplayerContext world;
	private Path lastScreenshot;

	@Override
	public void runTest(ClientGameTestContext context) {
		try {
			for (String line : readScript()) {
				String step = line.strip();
				if (!step.isEmpty() && !step.startsWith("#")) {
					String[] parts = step.split("\\s+", 2);
					try {
						long start = System.nanoTime();
						this.run(context, parts[0], parts.length > 1 ? parts[1] : "");
						System.out.printf(Locale.ROOT, "TOUR %.1f s: %s%n", (System.nanoTime() - start) / 1.0E9, step);
					} catch (AssertionError | RuntimeException e) {
						throw new AssertionError("Step failed: " + step, e);
					}
				}
			}
		} finally {
			if (this.world != null) {
				this.world.close();
			}
		}
	}

	private static List<String> readScript() {
		String file = System.getenv("UMBRALIGHT_TOUR");
		try (InputStream stream = file != null ? Files.newInputStream(Path.of(file)) : TourTest.class.getResourceAsStream("/tour.txt")) {
			return new String(stream.readAllBytes(), StandardCharsets.UTF_8).lines().toList();
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	private void run(ClientGameTestContext context, String step, String arguments) {
		String[] words = arguments.split("\\s+");
		switch (step) {
			// world flat | world normal <seed>
			case "world" -> this.createWorld(context, words);
			// Any server command, run at the player
			case "cmd" -> this.world.getServer().runCommand("execute as @p at @s run " + arguments);
			// A command of a client-side mod
			case "client" -> {
				context.runOnClient(minecraft -> minecraft.player.connection.sendCommand(arguments));
				context.waitTicks(3);
			}
			case "tp" -> {
				this.world.getServer().runCommand("tp @p " + arguments);
				context.waitTicks(3);
			}
			case "wait" -> context.waitTicks(Integer.parseInt(arguments));
			// Waits until chunks are built and light is traced
			case "settle" -> {
				context.getInput().resizeWindow(320, 240);
				this.settle(context);
				context.getInput().resizeWindow(WIDTH, HEIGHT);
				context.waitTicks(words[0].isEmpty() ? 20 : Integer.parseInt(words[0]));
			}
			case "shot" -> this.lastScreenshot = context.takeScreenshot(TestScreenshotOptions.of(arguments).disableCounterPrefix());
			// expect <min> <max> [<x0> <y0> <x1> <y1>]: mean brightness (0..255) of the last screenshot, or of a part given in percent
			case "expect" -> this.expect(words);
			case "key" -> {
				context.getInput().pressKey(arguments.equals("mode") ? FlashlightKeys.MODE : FlashlightKeys.TOGGLE);
				context.waitTicks(4);
			}
			case "use" -> {
				context.getInput().pressKey(options -> options.keyUse);
				context.waitTicks(4);
			}
			case "camera" -> context.runOnClient(minecraft -> minecraft.options.setCameraType(CameraType.valueOf(arguments.toUpperCase(Locale.ROOT))));
			case "hud" -> context.runOnClient(minecraft -> minecraft.options.hideGui = arguments.equals("off"));
			case "config" -> setConfig(words[0], words[1]);
			case "option" -> context.runOnClient(minecraft -> {
				switch (words[0]) {
					case "distance" -> minecraft.options.renderDistance().set(Integer.parseInt(words[1]));
					case "gamma" -> minecraft.options.gamma().set(Double.parseDouble(words[1]));
					default -> throw new IllegalArgumentException(words[0]);
				}
			});
			case "size" -> context.getInput().resizeWindow(Integer.parseInt(words[0]), Integer.parseInt(words[1]));
			case "screen" -> context.setScreen(() -> switch (arguments) {
				case "config" -> new UmbraConfigScreen(null);
				case "inventory" -> new InventoryScreen(Minecraft.getInstance().player);
				default -> null;
			});
			// item <text>: checks that the held item's data contains the text
			case "item" -> {
				String data = this.world.getServer().computeOnServer(server -> {
					ServerPlayer player = server.getPlayerList().getPlayers().getFirst();
					return player.getMainHandItem() + " " + player.getMainHandItem().getComponentsPatch();
				});
				System.out.println("TOUR held item: " + data);
				if (!data.contains(arguments)) {
					throw new AssertionError("Held item is " + data);
				}
			}
			// craft <nine items, - for an empty slot> = <text>: checks that the recipe's result contains the text, or is "nothing"
			case "craft" -> {
				String[] sides = arguments.split(" = ", 2);
				String result = this.world.getServer().computeOnServer(server -> craft(server, sides[0].split("\\s+")));
				System.out.println("TOUR crafted: " + result);
				if (!result.contains(sides[1])) {
					throw new AssertionError("Crafted " + result);
				}
			}
			case "assert" -> this.check(arguments);
			// bench <seconds> <name>: logs the mean frame time
			case "bench" -> {
				context.runOnClient(minecraft -> {
					minecraft.options.framerateLimit().set(260);
					minecraft.options.enableVsync().set(false);
				});
				context.waitTicks(30);
				int seconds = Integer.parseInt(words[0]);
				double frames = 0.0;
				for (int i = 0; i < seconds; i++) {
					// The counter covers the last full second.
					long start = System.nanoTime();
					while (System.nanoTime() - start < 1_000_000_000L) {
						context.waitTick();
					}
					frames += context.computeOnClient(Minecraft::getFps);
				}
				System.out.printf(Locale.ROOT, "TOUR bench %s: %.1f ms per frame, %s%n", words[1], 1000.0 * seconds / frames, LightingEngine.get().describe());
			}
			case "print" -> {
				Vec3 at = this.world.getServer().computeOnServer(server -> server.getPlayerList().getPlayers().getFirst().position());
				System.out.println("TOUR " + arguments + " at " + at + ", engine: " + LightingEngine.get().describe());
			}
			default -> throw new IllegalArgumentException("Unknown step " + step);
		}
	}

	private static String craft(MinecraftServer server, String[] grid) {
		ItemParser parser = new ItemParser(server.registryAccess());
		List<ItemStack> items = new ArrayList<>();
		for (String name : grid) {
			if (name.equals("-")) {
				items.add(ItemStack.EMPTY);
			} else {
				try {
					ItemParser.ItemResult parsed = parser.parse(new StringReader(name));
					items.add(new ItemStack(parsed.item(), 1, parsed.components()));
				} catch (CommandSyntaxException e) {
					throw new IllegalArgumentException(name, e);
				}
			}
		}
		CraftingInput input = CraftingInput.of(3, 3, items);
		return server.getRecipeManager().getRecipeFor(RecipeType.CRAFTING, input, server.overworld())
			.map(recipe -> recipe.value().assemble(input, server.registryAccess()))
			.map(result -> result + " " + result.getComponentsPatch())
			.orElse("nothing");
	}

	private void createWorld(ClientGameTestContext context, String[] words) {
		if (this.world != null) {
			this.world.close();
		}
		// The test runner locks server ticks to client frames, and a server that runs late does not load chunks.
		// Tiny frames keep it on time, even with a software renderer.
		context.runOnClient(minecraft -> minecraft.options.menuBackgroundBlurriness().set(0));
		context.getInput().resizeWindow(320, 240);
		TestWorldBuilder builder = context.worldBuilder();
		if (words[0].equals("normal")) {
			builder.setUseConsistentSettings(false).adjustSettings(creator -> {
				creator.setSeed(words[1]);
				creator.setGameMode(WorldCreationUiState.SelectedGameMode.CREATIVE);
				creator.setAllowCommands(true);
			});
		}
		this.world = builder.create();
		this.world.getServer().runCommand("gamerule advance_time false");
		this.world.getServer().runCommand("gamerule advance_weather false");
		this.world.getServer().runCommand("gamerule spawn_mobs false");
		context.getInput().resizeWindow(WIDTH, HEIGHT);
	}

	/** Waits until every visible section is built and all light is traced, for ten frames in a row. */
	private void settle(ClientGameTestContext context) {
		// Longer server ticks leave time for generating chunks.
		this.world.getServer().runCommand("tick rate 8");
		int quiet = 0;
		long start = System.nanoTime();
		for (int i = 0; quiet < 10 && System.nanoTime() - start < 60_000_000_000L; i++) {
			context.waitTick();
			boolean done = context.computeOnClient(minecraft -> minecraft.levelRenderer.hasRenderedAllSections()
				&& (LightingEngine.get().isSettled() || !LightingEngine.get().isActive()));
			quiet = done && i > 20 ? quiet + 1 : 0;
			if (done && System.nanoTime() - start > 20_000_000_000L) {
				break; // Flowing lava keeps changing the Nether, so it is never quiet for long.
			}
		}
		this.world.getServer().runCommand("tick rate 20");
		if (quiet == 0) {
			boolean sections = context.computeOnClient(minecraft -> minecraft.levelRenderer.hasRenderedAllSections());
			throw new AssertionError("Not settled. Sections built: " + sections + ", engine: " + LightingEngine.get().describe());
		}
	}

	private void check(String what) {
		boolean ok = switch (what) {
			case "active" -> LightingEngine.get().isActive();
			case "inactive" -> !LightingEngine.get().isActive();
			case "lit" -> this.isFlashlightLit();
			case "unlit" -> !this.isFlashlightLit();
			default -> throw new IllegalArgumentException(what);
		};
		if (!ok) {
			throw new AssertionError("Expected " + what + ", engine: " + LightingEngine.get().describe());
		}
	}

	private boolean isFlashlightLit() {
		return this.world.getServer().computeOnServer(server -> {
			ServerPlayer player = server.getPlayerList().getPlayers().getFirst();
			return FlashlightItem.isLit(player.getMainHandItem()) || FlashlightItem.isLit(player.getOffhandItem());
		});
	}

	private void expect(String[] words) {
		double min = Double.parseDouble(words[0]);
		double max = Double.parseDouble(words[1]);
		double mean;
		try {
			BufferedImage image = ImageIO.read(this.lastScreenshot.toFile());
			boolean part = words.length > 2;
			int x0 = part ? Integer.parseInt(words[2]) * image.getWidth() / 100 : 0;
			int y0 = part ? Integer.parseInt(words[3]) * image.getHeight() / 100 : 0;
			int x1 = part ? Integer.parseInt(words[4]) * image.getWidth() / 100 : image.getWidth();
			int y1 = part ? Integer.parseInt(words[5]) * image.getHeight() / 100 : image.getHeight();
			long sum = 0;
			for (int y = y0; y < y1; y++) {
				for (int x = x0; x < x1; x++) {
					int rgb = image.getRGB(x, y);
					sum += (rgb >> 16 & 255) + (rgb >> 8 & 255) + (rgb & 255);
				}
			}
			mean = sum / 3.0 / ((long) (x1 - x0) * (y1 - y0));
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
		System.out.printf(Locale.ROOT, "TOUR %s: mean brightness %.2f, expected %.2f to %.2f%n", this.lastScreenshot.getFileName(), mean, min, max);
		if (mean < min || mean > max) {
			throw new AssertionError("Mean brightness " + mean + " is outside of " + min + " to " + max);
		}
	}

	private static void setConfig(String name, String value) {
		try {
			Field field = UmbraConfig.class.getField(name);
			Class<?> type = field.getType();
			Object parsed;
			if (type == boolean.class) {
				parsed = Boolean.parseBoolean(value);
			} else if (type == float.class) {
				parsed = Float.parseFloat(value);
			} else if (type == int.class) {
				parsed = Integer.parseInt(value);
			} else {
				parsed = Quality.valueOf(value);
			}
			field.set(UmbraConfig.get(), parsed);
		} catch (ReflectiveOperationException e) {
			throw new IllegalArgumentException("Unknown setting " + name, e);
		}
	}
}
