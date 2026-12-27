package dev.wherespaceexists.test;

import dev.wherespaceexists.client.planet.PlanetRenderer;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.minecraft.world.phys.Vec3;

import java.util.Locale;

/** Moves the player with real key presses and checks that nothing interrupts the journey. */
final class FlightCheck {
	private record Moment(double y, double speed, int serverChunks, boolean gliding, double serverY) {
	}

	private FlightCheck() {
	}

	private static Moment look(ClientGameTestContext context, TestSingleplayerContext world) {
		double[] server = world.getServer().computeOnServer(s -> new double[]{s.overworld().getChunkSource().getLoadedChunksCount(),
				s.getPlayerList().getPlayers().getFirst().getY()});
		return context.computeOnClient(client -> new Moment(client.player.getY(), client.player.getDeltaMovement().length(), (int) server[0],
				client.player.isFallFlying(), server[1]));
	}

	private static void print(String what, int tick, Moment now) {
		System.out.printf(Locale.ROOT, "ASCENT %s tick %d: y=%.1f server y=%.1f speed=%.3f gliding=%s server chunks=%d%n", what, tick, now.y, now.serverY,
				now.speed, now.gliding, now.serverChunks);
	}

	/** Holds the jump key in creative flight from one height to another. Every tick must move smoothly upwards. */
	static void climb(ClientGameTestContext context, TestSingleplayerContext world, int from, int to) {
		world.getServer().runCommand("gamemode creative @a");
		world.getServer().runCommand("tp @a 0 " + from + " 0 -60 30");
		context.waitTicks(3);
		context.runOnClient(client -> {
			client.player.getAbilities().flying = true;
			client.player.onUpdateAbilities();
		});
		Object level = context.computeOnClient(client -> client.level);
		context.getInput().holdKey(options -> options.keyJump);
		double previous = context.computeOnClient(client -> client.player.getY());
		double previousStep = 0.0;
		double worstJolt = 0.0;
		int tick = 0;
		while (previous < to && tick < 400) {
			context.waitTick();
			tick++;
			double y = context.computeOnClient(client -> client.player.getY());
			double step = y - previous;
			if (step < -1.0E-6) {
				throw new AssertionError("Pulled back down from " + previous + " to " + y);
			}
			if (tick > 12) {
				worstJolt = Math.max(worstJolt, Math.abs(step - previousStep) / step);
			}
			previous = y;
			previousStep = step;
			if (tick % 25 == 0) {
				print("climb", tick, look(context, world));
			}
		}
		context.getInput().releaseKey(options -> options.keyJump);
		if (context.computeOnClient(client -> client.level) != level || context.computeOnClient(client -> client.screen != null)) {
			throw new AssertionError("The world was swapped or a screen appeared");
		}
		System.out.printf(Locale.ROOT, "ASCENT climb reached y=%.1f in %d ticks, largest change of speed in one tick %.2f%%%n", previous, tick, worstJolt * 100.0);
		world.getServer().runCommand("gamemode spectator @a");
	}

	/** Lets go in space and falls until something solid or wet stops the player. */
	static void reentry(ClientGameTestContext context, TestSingleplayerContext world, int from) {
		world.getServer().runCommand("gamemode creative @a");
		world.getServer().runCommand("tp @a 0 " + from + " 0 -60 40");
		context.waitTicks(3);
		context.runOnClient(client -> {
			client.player.getAbilities().flying = false;
			client.player.onUpdateAbilities();
			client.player.setDeltaMovement(net.minecraft.world.phys.Vec3.ZERO);
		});
		Object level = context.computeOnClient(client -> client.level);
		double previous = context.computeOnClient(client -> client.player.getY());
		double fastest = 0.0;
		int waited = 0;
		int tick = 0;
		boolean landed = false;
		while (!landed && tick < 700) {
			context.waitTick();
			tick++;
			double y = context.computeOnClient(client -> client.player.getY());
			if (y > previous + 0.01) {
				throw new AssertionError("Thrown back up from " + previous + " to " + y);
			}
			fastest = Math.max(fastest, previous - y);
			landed = context.computeOnClient(client -> client.player.onGround() || client.player.isInWater());
			waited += !landed && previous - y < 0.2 && tick > 40 ? 1 : 0;
			previous = y;
			if (tick % 60 == 0) {
				print("reentry", tick, look(context, world));
			}
		}
		if (!landed || context.computeOnClient(client -> client.level) != level) {
			throw new AssertionError("Never landed: y=" + previous + " after " + tick + " ticks");
		}
		System.out.printf(Locale.ROOT, "ASCENT reentry landed at y=%.1f after %d ticks, fastest %.1f blocks a tick, %d ticks spent hanging, %s%n",
				previous, tick, fastest, waited, context.computeOnClient(client -> client.player.position() + " in water " + client.player.isInWater()));
		context.takeScreenshot("landed");
		world.getServer().runCommand("gamemode spectator @a");
	}

	/** Glides on an elytra at the given height, then fires a rocket and coasts. */
	static void elytra(ClientGameTestContext context, TestSingleplayerContext world, int height) {
		world.getServer().runCommand("gamemode survival @a");
		world.getServer().runCommand("item replace entity @a armor.chest with minecraft:elytra");
		world.getServer().runCommand("item replace entity @a weapon.mainhand with minecraft:firework_rocket 64");
		world.getServer().runCommand("tp @a 0 " + height + " 0 -60 -60");
		context.waitTicks(4);
		context.getInput().holdKeyFor(options -> options.keyJump, 3);
		context.waitTicks(2);
		print("elytra " + height, 0, look(context, world));
		context.getInput().holdKeyFor(options -> options.keyUse, 2);
		for (int tick = 1; tick <= 100; tick++) {
			context.waitTick();
			if (tick == 20 || tick == 60 || tick == 100) {
				print("elytra " + height, tick, look(context, world));
			}
		}
		world.getServer().runCommand("gamemode spectator @a");
	}

	/** Photographs evenly spaced moments of an ascent, so that any sudden change between two of them can be measured. */
	static void sweep(ClientGameTestContext context, TestSingleplayerContext world, double from, double to, int count, int pitch) {
		for (int i = 0; i < count; i++) {
			double y = from * Math.pow(to / from, i / (count - 1.0));
			world.getServer().runCommand(String.format(Locale.ROOT, "tp @a 0 %.3f 0 -60 %d", y, pitch));
			context.waitTicks(i == 0 ? 12 : 5);
			context.takeScreenshot(String.format(Locale.ROOT, "sweep_%07.1f", y));
			System.out.printf(Locale.ROOT, "ASCENT sweep y=%.1f %s%n", y, context.computeOnClient(client -> PlanetRenderer.get().stats()));
		}
	}

	/** Races sideways over land that has never been loaded, photographing each step. */
	static void cross(ClientGameTestContext context, TestSingleplayerContext world, int height, int blocksPerStep, int steps) {
		world.getServer().runCommand("tp @a 0 " + height + " 0 -90 25");
		context.waitFor(client -> PlanetRenderer.get().stats().settled(), 260);
		int unsettled = 0;
		for (int i = 0; i < steps; i++) {
			world.getServer().runCommand("tp @a " + i * blocksPerStep + " " + height + " 0 -90 25");
			context.waitTicks(3);
			unsettled += context.computeOnClient(client -> PlanetRenderer.get().stats().settled()) ? 0 : 1;
			context.takeScreenshot(String.format(Locale.ROOT, "sweep_%07d", i * blocksPerStep));
		}
		System.out.println("ASCENT crossed " + (steps - 1) * blocksPerStep + " blocks; some terrain still sharpening in " + unsettled + " of " + steps + " pictures; "
				+ context.computeOnClient(client -> PlanetRenderer.get().stats()));
	}

	private static Object field(Object owner, String name) {
		try {
			var field = owner.getClass().getDeclaredField(name);
			field.setAccessible(true);
			return field.get(owner);
		} catch (ReflectiveOperationException e) {
			throw new AssertionError(e);
		}
	}

	/** Maps which nearby chunks the planet leaves out, beside which ones the game has built. */
	static void describeCoverage(ClientGameTestContext context) {
		System.out.println("ASCENT coverage: # = left to real chunks, u = never surveyed; then the built surface section\n" + context.computeOnClient(client -> {
			Object planet = PlanetRenderer.get();
			var pixels = (java.nio.ByteBuffer) field(field(field(planet, "gpu"), "coverage"), "pixels");
			var snapshots = (java.util.Map<?, ?>) field(field(planet, "explored"), "snapshots");
			StringBuilder out = new StringBuilder();
			int centerX = client.player.chunkPosition().x;
			int centerZ = client.player.chunkPosition().z;
			for (int z = centerZ - 5; z <= centerZ + 5; z++) {
				out.append("ASCENT   ");
				for (int x = centerX - 5; x <= centerX + 5; x++) {
					Object snapshot = snapshots.get(net.minecraft.world.level.ChunkPos.asLong(x, z));
					out.append(pixels.getInt(((x & 127) + (z & 127) * 128) * 4) == -1 ? '#' : snapshot == null ? 'u' : '.');
				}
				out.append("   ");
				for (int x = centerX - 5; x <= centerX + 5; x++) {
					Object snapshot = snapshots.get(net.minecraft.world.level.ChunkPos.asLong(x, z));
					int height = snapshot == null ? 62 : (int) field(snapshot, "highest");
					out.append(client.levelRenderer.isSectionCompiledAndVisible(new net.minecraft.core.BlockPos(x * 16 + 8, height, z * 16 + 8)) ? '#'
							: client.level.getChunkSource().getChunkNow(x, z) == null ? ' ' : '.');
				}
				out.append('\n');
			}
			for (int[] spot : new int[][]{{3, -3}, {4, -3}, {5, -3}, {3, -2}, {4, -2}, {5, -2}, {4, -1}, {5, -1}}) {
				Object snapshot = snapshots.get(net.minecraft.world.level.ChunkPos.asLong(spot[0], spot[1]));
				out.append("ASCENT   chunk ").append(spot[0]).append(' ').append(spot[1]).append(": ");
				if (snapshot != null) {
					out.append("surface ").append(field(snapshot, "lowest")).append("..").append(field(snapshot, "highest")).append(" sections from y=48 ");
					for (int y = 56; y < 200; y += 16) {
						out.append(client.levelRenderer.isSectionCompiledAndVisible(new net.minecraft.core.BlockPos(spot[0] * 16 + 8, y, spot[1] * 16 + 8)) ? '#' : '.');
					}
					short[] heights = (short[]) field(snapshot, "heights");
					out.append(" heights");
					for (int z = 0; z < 8; z++) {
						out.append(" | ");
						for (int x = 0; x < 8; x++) {
							out.append(heights[x + z * 8] / 32).append(' ');
						}
					}
				}
				out.append('\n');
			}
			return out.toString();
		}));
	}

	/** Reports what the sea is made of at a spot, to compare its real colour with the planet's. */
	static void describeSea(ClientGameTestContext context, int x, int z) {
		System.out.println("ASCENT sea at " + x + "," + z + ": " + context.computeOnClient(client -> {
			var pos = new net.minecraft.core.BlockPos.MutableBlockPos(x, 62, z);
			String top = client.level.getBlockState(pos).toString();
			String biome = client.level.getBiome(pos).getRegisteredName();
			int color = client.getBlockColors().getColor(net.minecraft.world.level.block.Blocks.WATER.defaultBlockState(), client.level, pos, 0);
			while (client.level.getBlockState(pos).getFluidState().isSource() && pos.getY() > 0) {
				pos.move(0, -1, 0);
			}
			return top + " in " + biome + ", tint " + Integer.toHexString(color) + ", depth " + (62 - pos.getY()) + " over " + client.level.getBlockState(pos)
					+ ", light on it " + client.level.getBrightness(net.minecraft.world.level.LightLayer.SKY, pos.above());
		}));
	}

	/** Looks at the sky, which is quick to draw, while real chunks arrive. */
	static void waitForChunks(ClientGameTestContext context, TestSingleplayerContext world, int renderDistance, int seconds) {
		world.getServer().runCommand("tp @a 0 120 0 0 -90");
		context.runOnClient(client -> PlanetRenderer.get().setEnabled(false));
		long deadline = System.nanoTime() + seconds * 1_000_000_000L;
		int wanted = (renderDistance * 2 + 1) * (renderDistance * 2 + 1);
		while (System.nanoTime() < deadline && context.computeOnClient(client -> client.level.getChunkSource().getLoadedChunksCount()) < wanted) {
			context.waitTick();
		}
		context.waitTicks(20);
		context.runOnClient(client -> PlanetRenderer.get().setEnabled(true));
		System.out.println("ASCENT chunks loaded: " + context.computeOnClient(client -> client.level.getChunkSource().getLoadedChunksCount()) + " of " + wanted);
	}
}
