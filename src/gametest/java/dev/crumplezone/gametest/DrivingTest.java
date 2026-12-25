package dev.crumplezone.gametest;

import dev.crumplezone.client.CarCamera;
import dev.crumplezone.client.ClientCar;
import dev.crumplezone.world.CarEntity;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.fabricmc.fabric.api.client.gametest.v1.screenshot.TestScreenshotOptions;
import net.minecraft.client.CameraType;
import net.minecraft.client.Minecraft;
import net.minecraft.world.entity.Entity;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Locale;

/** Plays the scenes in a small script: spawning, driving and wrecking cars in a real client, with screenshots. */
public class DrivingTest implements FabricClientGameTest {
	private ClientGameTestContext context;
	private TestSingleplayerContext world;

	@Override
	public void runTest(ClientGameTestContext context) {
		this.context = context;
		String script = System.getenv("CRUMPLE_SCRIPT");
		List<String> lines;
		try {
			lines = script != null ? Files.readAllLines(Path.of(script)) : new String(DrivingTest.class.getResourceAsStream("/scenes.txt").readAllBytes()).lines().toList();
		} catch (IOException e) {
			throw new IllegalStateException(e);
		}
		context.runOnClient(mc -> {
			mc.options.renderDistance().set(6);
			mc.options.simulationDistance().set(5);
			mc.options.fov().set(75);
			mc.options.pauseOnLostFocus = false;
		});
		try (TestSingleplayerContext w = context.worldBuilder().create()) {
			world = w;
			w.getClientWorld().waitForChunksDownload();
			context.getInput().resizeWindow(1280, 720);
			context.waitTicks(5);
			for (String line : lines) {
				if (!line.isBlank() && !line.startsWith("#")) {
					System.out.println("[scene] " + line);
					run(line.trim());
				}
			}
		}
	}

	private static ClientCar near(Minecraft mc) {
		ClientCar c = CarCamera.car(mc.player);
		if (c != null) {
			return c;
		}
		double best = Double.MAX_VALUE;
		for (Entity e : mc.level.entitiesForRendering()) {
			if (e instanceof CarEntity k && k.view instanceof ClientCar v && !v.debris() && e.distanceToSqr(mc.player) < best) {
				best = e.distanceToSqr(mc.player);
				c = v;
			}
		}
		return c;
	}

	private void run(String line) {
		String[] a = line.split(" ", 2);
		String rest = a.length > 1 ? a[1] : "";
		switch (a[0]) {
			case "cmd" -> world.getServer().runCommand(rest);
			case "wait" -> context.waitTicks(Integer.parseInt(rest));
			case "shot" -> context.takeScreenshot(TestScreenshotOptions.of(rest).disableCounterPrefix());
			case "hold" -> context.getInput().holdKey(key(rest));
			case "release" -> context.getInput().releaseKey(key(rest));
			case "press" -> context.getInput().pressKey(key(rest));
			case "look" -> context.runOnClient(mc -> {
				String[] v = rest.split(" ");
				mc.player.setYRot(Float.parseFloat(v[0]));
				mc.player.yRotO = mc.player.getYRot();
				mc.player.setXRot(Float.parseFloat(v[1]));
				mc.player.xRotO = mc.player.getXRot();
			});
			case "view" -> context.runOnClient(mc -> mc.options.setCameraType(CameraType.values()[Integer.parseInt(rest)]));
			case "scale" -> context.runOnClient(mc -> {
				mc.options.guiScale().set(Integer.parseInt(rest));
				mc.resizeDisplay();
			});
			case "gui" -> context.runOnClient(mc -> mc.options.hideGui = rest.equals("off"));
			case "ride" -> {
				int id = context.computeOnClient(mc -> near(mc).entity.getId());
				world.getServer().runOnServer(s -> {
					var p = s.getPlayerList().getPlayers().get(0);
					p.startRiding(p.level().getEntity(id), true, true);
				});
				context.waitFor(mc -> CarCamera.car(mc.player) != null);
			}
			case "leave" -> world.getServer().runOnServer(s -> s.getPlayerList().getPlayers().get(0).stopRiding());
			case "info" -> context.runOnClient(mc -> {
				ClientCar c = near(mc);
				if (c == null) {
					System.out.println("[scene] no car");
					return;
				}
				var s = c.status();
				System.out.printf(Locale.ROOT, "[scene] %s pos %.2f %.2f %.2f speed %.1f km/h rpm %.0f gear %d health %.2f temp %.0f g %.0f wheels %d%d%d%d fps %d entities %d%n", c.model.spec().id, c.pose()[0], c.pose()[1], c.pose()[2], c.speed() * 3.6, s.rpm, s.gear, s.health,
						s.temperature, s.g, s.wheelFlags[0], s.wheelFlags[1], s.wheelFlags[2], s.wheelFlags[3], mc.getFps(), mc.level.getEntityCount());
			});
			case "faster" -> {
				double min = Double.parseDouble(rest) / 3.6;
				boolean ok = context.computeOnClient(mc -> Math.abs(near(mc).speed()) > min);
				if (!ok) {
					throw new AssertionError("Expected the car to do more than " + rest + " km/h");
				}
			}
			case "slower" -> {
				double max = Double.parseDouble(rest) / 3.6;
				boolean ok = context.computeOnClient(mc -> Math.abs(near(mc).speed()) < max);
				if (!ok) {
					throw new AssertionError("Expected the car to do less than " + rest + " km/h");
				}
			}
			case "damaged" -> {
				int broken = context.computeOnClient(mc -> {
					int n = 0;
					for (boolean b : near(mc).broken) {
						n += b ? 1 : 0;
					}
					return n;
				});
				if (broken < Integer.parseInt(rest)) {
					throw new AssertionError("Expected at least " + rest + " broken beams, found " + broken);
				}
				System.out.println("[scene] broken beams: " + broken);
			}
			default -> throw new IllegalArgumentException(line);
		}
	}

	private static int key(String name) {
		return switch (name) {
			case "space" -> 32;
			case "shift" -> 340;
			case "f3" -> 292;
			default -> name.toUpperCase(Locale.ROOT).charAt(0);
		};
	}
}
