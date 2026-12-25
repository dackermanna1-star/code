package dev.crumplezone.gametest;

import dev.crumplezone.client.CarCamera;
import dev.crumplezone.client.ClientCar;
import dev.crumplezone.world.CarEntity;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestDedicatedServerContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestServerContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestServerConnection;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.fabricmc.fabric.api.client.gametest.v1.screenshot.TestScreenshotOptions;
import net.fabricmc.fabric.api.client.gametest.v1.world.TestWorldSave;
import dev.crumplezone.net.Payloads;
import io.netty.buffer.Unpooled;
import net.minecraft.client.CameraType;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.ConnectScreen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.client.multiplayer.resolver.ServerAddress;
import net.minecraft.core.RegistryAccess;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.chat.Component;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.world.entity.Entity;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Locale;

/** Plays the scenes in a small script: spawning, driving and wrecking cars in a real client, with screenshots. */
public class DrivingTest implements FabricClientGameTest {
	private ClientGameTestContext context;
	private TestServerContext server;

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
		if (lines.contains("dedicated")) {
			try (TestDedicatedServerContext d = context.worldBuilder().createServer(); TestServerConnection c = d.connect()) {
				server = d;
				c.getClientWorld().waitForChunksDownload();
				play(lines);
			}
			return;
		}
		// "connect host:port" plays on a server that is already running; this player has to be an operator there.
		if (!lines.isEmpty() && lines.get(0).startsWith("connect ")) {
			String address = lines.get(0).substring(8).trim();
			context.runOnClient(mc -> ConnectScreen.startConnecting(mc.screen, mc, ServerAddress.parseString(address), new ServerData("test", address, ServerData.Type.OTHER), false, null));
			context.waitFor(mc -> mc.level != null && mc.player != null && mc.screen == null, 1200);
			context.waitTicks(40);
			play(lines.subList(1, lines.size()));
			context.runOnClient(mc -> mc.disconnectFromWorld(Component.literal("Done")));
			context.setScreen(TitleScreen::new);
			return;
		}
		// "reload" leaves the world and comes back to it.
		TestWorldSave save = null;
		int from = 0;
		while (from <= lines.size()) {
			int to = from;
			while (to < lines.size() && !lines.get(to).equals("reload")) {
				to++;
			}
			try (TestSingleplayerContext w = save == null ? context.worldBuilder().create() : save.open()) {
				server = w.getServer();
				save = w.getWorldSave();
				w.getClientWorld().waitForChunksDownload();
				play(lines.subList(from, to));
			}
			from = to + 1;
		}
	}

	private void play(List<String> lines) {
		context.getInput().resizeWindow(1280, 720);
		context.waitTicks(5);
		for (String line : lines) {
			if (!line.isBlank() && !line.startsWith("#") && !line.equals("dedicated")) {
				System.out.println("[scene] " + line);
				run(line.trim());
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
			case "cmd" -> {
				if (server != null) {
					server.runCommand(rest);
				} else {
					context.runOnClient(mc -> mc.player.connection.sendCommand(rest));
					context.waitTicks(2);
				}
			}
			case "await" -> {
				// Lets clients that share a server wait for each other: a player who holds the named item, or a car.
				String[] v = rest.split(" ");
				context.waitFor(mc -> switch (v[0]) {
					case "players" -> mc.getConnection().getOnlinePlayers().size() >= Integer.parseInt(v[1]);
					case "car" -> near(mc) != null;
					case "nocar" -> near(mc) == null;
					case "speed" -> near(mc) != null && Math.abs(near(mc).speed()) * 3.6 > Double.parseDouble(v[1]);
					case "broken" -> near(mc) != null && count(near(mc)) >= Integer.parseInt(v[1]);
					case "intact" -> near(mc) != null && count(near(mc)) == 0;
					case "riders" -> near(mc) != null && near(mc).entity.getPassengers().size() >= Integer.parseInt(v[1]);
					case "aboard" -> CarCamera.car(mc.player) != null;
					case "alone" -> CarCamera.car(mc.player) == null;
					default -> throw new IllegalArgumentException(rest);
				}, 1200);
			}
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
			case "codecs" -> context.runOnClient(mc -> codecs(mc.level.registryAccess()));
			case "click" -> context.getInput().pressMouse(Integer.parseInt(rest));
			case "view" -> context.runOnClient(mc -> mc.options.setCameraType(CameraType.values()[Integer.parseInt(rest)]));
			case "scale" -> context.runOnClient(mc -> {
				mc.options.guiScale().set(Integer.parseInt(rest));
				mc.resizeDisplay();
			});
			case "gui" -> context.runOnClient(mc -> mc.options.hideGui = rest.equals("off"));
			case "ride" -> {
				int id = context.computeOnClient(mc -> near(mc).entity.getId());
				server.runOnServer(s -> {
					var p = s.getPlayerList().getPlayers().get(0);
					p.startRiding(p.level().getEntity(id), true, true);
				});
				context.waitFor(mc -> CarCamera.car(mc.player) != null);
			}
			case "leave" -> server.runOnServer(s -> s.getPlayerList().getPlayers().get(0).stopRiding());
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
				if (broken() < Integer.parseInt(rest)) {
					throw new AssertionError("Expected at least " + rest + " broken beams, found " + broken());
				}
				System.out.println("[scene] broken beams: " + broken());
			}
			case "below" -> {
				double y = context.computeOnClient(mc -> near(mc).pose()[1]);
				if (y > Double.parseDouble(rest)) {
					throw new AssertionError("The car is up at " + y);
				}
			}
			case "intact" -> {
				if (broken() > 0) {
					throw new AssertionError("Still " + broken() + " broken beams");
				}
			}
			default -> throw new IllegalArgumentException(line);
		}
	}

	private int broken() {
		return context.computeOnClient(mc -> count(near(mc)));
	}

	private static int count(ClientCar c) {
		int n = 0;
		for (boolean b : c.broken) {
			n += b ? 1 : 0;
		}
		return n;
	}

	/** Single player hands packets over as objects, so write them out and read them back here. */
	private static void codecs(RegistryAccess registries) {
		for (Payloads.Drive d : new Payloads.Drive[] {new Payloads.Drive(1, 0, -1, true, false), new Payloads.Drive(0, 1, 1, false, true)}) {
			same(d, Payloads.Drive.CODEC, registries);
		}
		for (Payloads.Action.Kind k : Payloads.Action.Kind.values()) {
			same(new Payloads.Action(k), Payloads.Action.CODEC, registries);
		}
		RegistryFriendlyByteBuf b = new RegistryFriendlyByteBuf(Unpooled.buffer(), registries);
		Payloads.CarData.CODEC.encode(b, new Payloads.CarData(77, 123456, true, new byte[] {1, 2, -3}));
		Payloads.CarData c = Payloads.CarData.CODEC.decode(b);
		if (c.entity() != 77 || c.tick() != 123456 || !c.full() || !java.util.Arrays.equals(c.data(), new byte[] {1, 2, -3}) || b.isReadable()) {
			throw new AssertionError("Car data was garbled: " + c);
		}
		System.out.println("[scene] codecs fine");
	}

	private static <T> void same(T value, StreamCodec<RegistryFriendlyByteBuf, T> codec, RegistryAccess registries) {
		RegistryFriendlyByteBuf b = new RegistryFriendlyByteBuf(Unpooled.buffer(), registries);
		codec.encode(b, value);
		T back = codec.decode(b);
		if (!value.equals(back) || b.isReadable()) {
			throw new AssertionError(value + " came back as " + back);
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
