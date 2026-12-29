package dev.criticality.test;

import dev.criticality.client.CriticalityClient;
import dev.criticality.client.config.ClientConfig;
import dev.criticality.detonation.BurstSite;
import dev.criticality.detonation.DetonationInfo;
import dev.criticality.registry.ModRegistries;
import dev.criticality.Criticality;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.fabricmc.fabric.api.client.gametest.v1.screenshot.TestScreenshotOptions;
import net.minecraft.client.Minecraft;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.phys.Vec3;

/**
 * Scriptable photo studio for tuning visuals. Idle unless the system property {@code criticality.studio} names a
 * directory; then it executes every {@code *.txt} script that appears there and writes pictures next to it.
 */
public final class Studio implements FabricClientGameTest {
	@Override
	public void runTest(ClientGameTestContext context) {
		String directory = System.getProperty("criticality.studio");
		if (directory == null) {
			return;
		}
		Path dir = Path.of(directory);
		context.runOnClient(mc -> mc.options.renderDistance().set(Integer.getInteger("criticality.studio.rd", 7)));
		try (TestSingleplayerContext world = context.worldBuilder().setUseConsistentSettings(false).adjustSettings(ui -> {
			ui.setSeed("criticality");
			ui.setGameMode(net.minecraft.client.gui.screens.worldselection.WorldCreationUiState.SelectedGameMode.CREATIVE);
			ui.setAllowCommands(true);
		}).create()) {
			world.getServer().runCommand("gamerule minecraft:advance_time false");
			world.getServer().runCommand("gamerule minecraft:advance_weather false");
			world.getServer().runCommand("gamerule minecraft:spawn_mobs false");
			world.getServer().runCommand("gamerule minecraft:send_command_feedback false");
			context.runOnClient(mc -> {
				mc.options.hideGui = true;
				mc.options.enableVsync().set(false);
			});
			while (true) {
				List<Path> scripts;
				try (var files = Files.list(dir)) {
					scripts = files.filter(f -> f.toString().endsWith(".txt")).sorted().toList();
				} catch (IOException e) {
					throw new UncheckedIOException(e);
				}
				for (Path script : scripts) {
					try {
						List<String> lines = Files.readAllLines(script);
						Files.delete(script);
						for (String line : lines) {
							if (line.equals("quit")) {
								return;
							}
							try {
								run(context, world, dir, line.trim().split("\\s+"));
							} catch (RuntimeException | AssertionError e) {
								Criticality.LOGGER.error("Studio: {}", line, e);
							}
						}
						Files.writeString(dir.resolve(script.getFileName().toString().replace(".txt", ".done")), "ok");
					} catch (IOException e) {
						throw new UncheckedIOException(e);
					}
				}
				context.waitTicks(2);
			}
		}
	}

	private static void run(ClientGameTestContext context, TestSingleplayerContext world, Path dir, String[] a) {
		switch (a[0]) {
			case "", "#" -> {
			}
			case "wait" -> context.waitTicks(Integer.parseInt(a[1]));
			case "chunks" -> world.getClientWorld().waitForChunksRender(true);
			case "view" -> context.runOnClient(mc -> {
				mc.options.renderDistance().set(Integer.parseInt(a[1]));
				// The server only sends as many chunks as the client has asked for.
				mc.options.broadcastOptions();
			});
			case "cmd" -> world.getServer().runCommand(String.join(" ", a).substring(4));
			case "gui" -> context.runOnClient(mc -> mc.options.hideGui = a[1].equals("off"));
			case "size" -> context.runOnClient(mc -> mc.getWindow().setWindowed(Integer.parseInt(a[1]), Integer.parseInt(a[2])));
			case "reload" -> {
				context.runOnClient(mc -> mc.reloadResourcePacks());
				context.waitTicks(5);
				context.waitFor(mc -> mc.getOverlay() == null, 2400);
			}
			case "cfg" -> context.runOnClient(mc -> set(a[1], a[2]));
			case "clear" -> context.runOnClient(mc -> CriticalityClient.detonations().clear());
			// det <device> <age seconds> <burst height> <scale> <distance in front of the camera> [wind x] [wind z]
			case "det" -> context.runOnClient(mc -> stage(mc, a));
			case "shot" -> {
				context.waitTicks(a.length > 2 ? Integer.parseInt(a[2]) : 2);
				context.takeScreenshot(TestScreenshotOptions.of(a[1]).disableCounterPrefix().withDestinationDir(dir));
			}
			case "screen" -> context.runOnClient(mc -> {
				switch (a[1]) {
					case "config" -> mc.setScreen(new dev.criticality.client.gui.ConfigScreen(null));
					case "none" -> mc.setScreen(null);
					case "inventory" -> mc.setScreen(new net.minecraft.client.gui.screens.inventory.CreativeModeInventoryScreen(mc.player, mc.level.enabledFeatures(), true));
					case "device" -> dev.criticality.client.gui.DeviceScreen.open(mc, new dev.criticality.network.OpenDeviceScreenPayload(
							new net.minecraft.core.BlockPos(Integer.parseInt(a[2]), Integer.parseInt(a[3]), Integer.parseInt(a[4])),
							dev.criticality.block.DeviceSettings.of(ResourceKey.create(ModRegistries.DEVICE, Criticality.id(a[5]))), true));
					default -> throw new IllegalArgumentException(a[1]);
				}
			});
			case "scroll" -> context.runOnClient(mc -> mc.screen.mouseScrolled(mc.screen.width / 2.0, mc.screen.height / 2.0, 0.0, -Double.parseDouble(a[1])));
			case "camera" -> context.runOnClient(mc -> mc.options.setCameraType(net.minecraft.client.CameraType.valueOf(a[1])));
			case "fps" -> {
				// Mean frame time over 24 ticks. The first ones still belong to the previous setting.
				context.waitTicks(4);
				double total = 0.0;
				for (int i = 0; i < 24; i++) {
					context.waitTick();
					total += context.computeOnClient(mc -> mc.getFrameTimeNs() / 1.0e6);
				}
				Criticality.LOGGER.info("Studio: {} frame time {} ms, load level {}", a.length > 1 ? a[1] : "", Math.round(total / 24.0 * 10.0) / 10.0, CriticalityClient.renderer().adaptive().cost());
			}
			case "loop" -> {
				// Creates and drops detonations of every size, to look for objects that stay behind.
				String[] devices = {"davy_crockett", "little_boy", "fat_man", "castle_bravo", "tsar_bomba"};
				for (int i = 0; i < Integer.parseInt(a[1]); i++) {
					String device = devices[i % devices.length];
					String age = String.valueOf(i % 7 * 3);
					context.runOnClient(mc -> stage(mc, new String[]{"det", device, age, "-1", "1", "300"}));
					context.waitTicks(3);
					context.runOnClient(mc -> CriticalityClient.detonations().clear());
					context.waitTick();
				}
			}
			default -> Criticality.LOGGER.warn("Studio: unknown command {}", a[0]);
		}
	}

	/** Shows a detonation of any age without waiting for it. Client only: the world stays intact. */
	private static void stage(Minecraft mc, String[] a) {
		Vec3 eye = mc.gameRenderer.getMainCamera().position();
		double yaw = Math.toRadians(mc.player.getYRot());
		double distance = Double.parseDouble(a[5]);
		double x = eye.x - Math.sin(yaw) * distance;
		double z = eye.z + Math.cos(yaw) * distance;
		int y = mc.level.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, (int) x, (int) z);
		if (y <= mc.level.getMinY()) {
			y = 64;
		}
		ResourceKey<dev.criticality.profile.DetonationProfile> key = ResourceKey.create(ModRegistries.DEVICE, Criticality.id(a[1]));
		var profile = mc.level.registryAccess().lookupOrThrow(ModRegistries.DEVICE).getValueOrThrow(key);
		float scale = Float.parseFloat(a[4]);
		float burst = Float.parseFloat(a[3]);
		if (burst < 0.0F) {
			burst = profile.resolve(scale).burstHeight();
		}
		CriticalityClient.detonations().add(new DetonationInfo(mc.level.random.nextInt(), key, scale, new Vec3(x, y, z), burst,
				mc.level.getGameTime() - Math.round(Double.parseDouble(a[2]) * 20.0), 0.37F, a.length > 6 ? Float.parseFloat(a[6]) : 0.6F,
				a.length > 7 ? Float.parseFloat(a[7]) : 0.2F, 120.0F, new BurstSite(0.9F, 0x976D4D, 0.0F, 0.45F)));
	}

	private static void set(String name, String value) {
		try {
			var field = ClientConfig.class.getField(name);
			Object parsed = field.getType() == boolean.class ? (Object) Boolean.valueOf(value)
					: field.getType() == int.class ? (Object) Integer.valueOf(value)
					: field.getType() == float.class ? (Object) Float.valueOf(value)
					: dev.criticality.client.config.QualityPreset.Level.valueOf(value);
			field.set(ClientConfig.get(), parsed);
		} catch (ReflectiveOperationException e) {
			throw new IllegalArgumentException(name, e);
		}
	}
}
