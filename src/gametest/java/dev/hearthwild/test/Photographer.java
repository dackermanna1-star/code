package dev.hearthwild.test;

import dev.hearthwild.Hearthwild;
import dev.hearthwild.landscape.Column;
import dev.hearthwild.landscape.Landscape;
import dev.hearthwild.landscape.Region;
import dev.hearthwild.landscape.Site;
import dev.hearthwild.landscape.SiteKind;
import dev.hearthwild.worldgen.HearthwildGenerator;
import dev.hearthwild.worldgen.build.PlotPiece;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Locale;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.fabricmc.fabric.api.client.gametest.v1.screenshot.TestScreenshotOptions;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.MinecraftServer;
import net.minecraft.world.Difficulty;

/**
 * Creates a Hearthwild world and photographs a list of places in it. The list comes from the file named by the
 * HW_SHOTS environment variable; without it a short default tour runs, which doubles as a smoke test.
 *
 * <pre>name | place | eye height above ground | yaw | pitch | command; command | ticks to wait</pre>
 * where place is {@code x z}, {@code region:broadwood}, {@code site:village}, or {@code landmark:arch}, optionally
 * followed by {@code +dx,dz}. {@code front:hospital+0,-60} instead counts from the middle of a site as seen from its
 * front, with the yaw measured from looking straight at it. {@code room:hospital:ward:1} is the second ward of a hospital, seen
 * from a corner; use an eye height of 0.
 */
public final class Photographer implements FabricClientGameTest {
	@Override
	public void runTest(ClientGameTestContext ctx) {
		if (System.getenv("HW_BENCH") != null || System.getenv("HW_REOPEN") != null) {
			return;
		}
		String seed = System.getenv().getOrDefault("HW_SEED", "1");
		int view = Integer.parseInt(System.getenv().getOrDefault("HW_VIEW", "10"));
		Path out = Path.of(System.getenv().getOrDefault("HW_OUT", "screenshots"));
		int width = Integer.parseInt(System.getenv().getOrDefault("HW_WIDTH", "1280"));
		ctx.runOnClient(mc -> {
			mc.options.renderDistance().set(view);
			mc.options.simulationDistance().set(5);
			mc.options.hideGui = true;
			mc.options.fov().set(75);
			mc.options.cloudStatus().set(net.minecraft.client.CloudStatus.OFF);
			mc.options.enableVsync().set(false);
		});
		try (TestSingleplayerContext world = ctx.worldBuilder().setUseConsistentSettings(false).adjustSettings(ui -> {
			ui.setSeed(seed);
			ui.setGameMode(net.minecraft.client.gui.screens.worldselection.WorldCreationUiState.SelectedGameMode.CREATIVE);
			ui.setDifficulty(Difficulty.PEACEFUL);
			ui.setAllowCommands(true);
			String type = System.getenv().getOrDefault("HW_PRESET", "hearthwild:hearthwild");
			var preset = ui.getSettings().worldgenLoadContext().lookupOrThrow(Registries.WORLD_PRESET).getOrThrow(ResourceKey.create(Registries.WORLD_PRESET, net.minecraft.resources.Identifier.parse(type)));
			ui.setWorldType(new net.minecraft.client.gui.screens.worldselection.WorldCreationUiState.WorldTypeEntry(preset));
		}).create()) {
			for (String c : List.of("gamerule advance_time false", "gamerule advance_weather false", "gamerule spawn_mobs false", "gamemode spectator @a", "time set 3500", "weather clear")) {
				world.getServer().runCommand(c);
			}
			for (String line : shots()) {
				if (line.isBlank() || line.startsWith("#")) {
					continue;
				}
				String[] f = line.split("\\|");
				String name = f[0].trim();
				double up = Double.parseDouble(f[2].trim());
				double yaw = Double.parseDouble(f[3].trim());
				double[] at = world.getServer().computeOnServer(s -> locate(s, f[1].trim()));
				if (at == null) {
					Hearthwild.LOG.warn("PHOTO {} not found: {}", name, f[1]);
					continue;
				}
				yaw += at[3];
				int wait = f.length > 6 ? Integer.parseInt(f[6].trim()) : 0;
				if (wait == 0) {
					commands(world, f);
				}
				long t0 = System.nanoTime();
				world.getServer().runCommand(String.format(Locale.ROOT, "tp @a %.2f %.2f %.2f %.1f %s", at[0], at[1] + up, at[2], yaw, f[4].trim()));
				settle(ctx);
				if (wait > 0) {
					// Changes that need time, such as rain, start once the place is there.
					commands(world, f);
					ctx.waitTicks(wait);
				}
				ctx.runOnClient(mc -> mc.options.cloudStatus().set(net.minecraft.client.CloudStatus.FAST));
				ctx.waitTick();
				ctx.takeScreenshot(TestScreenshotOptions.of(name).disableCounterPrefix().withSize(width, width * 9 / 16).withDestinationDir(out));
				Hearthwild.LOG.info(String.format(Locale.ROOT, "PHOTO %s at %.0f %.0f %.0f took %.1fs", name, at[0], at[1] + up, at[2], (System.nanoTime() - t0) / 1e9));
				ctx.runOnClient(mc -> mc.options.cloudStatus().set(net.minecraft.client.CloudStatus.OFF));
				if (System.getenv("HW_FRAMES") != null) {
					ctx.waitTicks(5);
					long t1 = System.nanoTime();
					ctx.waitTicks(20);
					Hearthwild.LOG.info(String.format(Locale.ROOT, "PHOTO frame %s %.0f ms", name, (System.nanoTime() - t1) / 2e7));
				}
			}
		}
	}

	private static void commands(TestSingleplayerContext world, String[] f) {
		if (f.length > 5) {
			for (String c : f[5].split(";")) {
				world.getServer().runCommand(c.trim());
			}
		}
	}

	/** Waits until the chunks around the camera have arrived and every visible section is meshed. */
	private static void settle(ClientGameTestContext ctx) {
		int last = -1;
		int quiet = 0;
		for (int i = 0; i < 1500 && quiet < 15; i++) {
			ctx.waitTick();
			int now = ctx.computeOnClient(mc -> {
				int r = Math.max(2, (int) (mc.options.renderDistance().get() * 0.7));
				net.minecraft.world.level.ChunkPos at = mc.player.chunkPosition();
				for (int x = -r; x <= r; x++) {
					for (int z = -r; z <= r; z++) {
						if (!mc.level.getChunkSource().hasChunk(at.x + x, at.z + z)) {
							return -1;
						}
					}
				}
				return mc.levelRenderer.hasRenderedAllSections() ? mc.level.getChunkSource().getLoadedChunksCount() : -1;
			});
			quiet = now >= 0 && now == last ? quiet + 1 : 0;
			last = now;
		}
	}

	private static List<String> shots() {
		String file = System.getenv("HW_SHOTS");
		try {
			return file != null ? Files.readAllLines(Path.of(file)) : List.of("smoke | region:rolling_meadows | 12 | 30 | 15");
		} catch (IOException e) {
			throw new IllegalStateException(e);
		}
	}

	private static double[] locate(MinecraftServer server, String place) {
		if (!(server.overworld().getChunkSource().getGenerator() instanceof HearthwildGenerator own)) {
			String[] d = place.split("\\s+");
			int x = Integer.parseInt(d[0]), z = Integer.parseInt(d[1]);
			return new double[] {x, server.overworld().getChunk(x >> 4, z >> 4).getHeight(net.minecraft.world.level.levelgen.Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, x & 15, z & 15), z, 0};
		}
		Landscape land = own.landscape();
		double dx = 0, dz = 0;
		int plus = place.indexOf('+');
		if (plus > 0) {
			String[] d = place.substring(plus + 1).split(",");
			dx = Double.parseDouble(d[0].trim());
			dz = Double.parseDouble(d[1].trim());
			place = place.substring(0, plus).trim();
		}
		double[] p = null;
		if (place.startsWith("front:")) {
			// Site coordinates: across the frontage and into the depth from the centre; heights count from its platform.
			Site s = find(land, SiteKind.valueOf(place.substring(6).toUpperCase(Locale.ROOT)));
			if (s == null) {
				return null;
			}
			int c = s.facing == 0 ? 1 : s.facing == 2 ? -1 : 0, k = s.facing == 1 ? 1 : s.facing == 3 ? -1 : 0;
			return new double[] {s.x + c * dx - k * dz, s.y, s.z + k * dx + c * dz, s.facing * 90};
		}
		if (place.startsWith("room:")) {
			String[] f = place.split(":");
			return room(land, SiteKind.valueOf(f[1].toUpperCase(Locale.ROOT)), f[2], f.length > 3 ? Integer.parseInt(f[3]) : 0);
		}
		if (place.startsWith("region:")) {
			p = region(land, place.substring(7));
		} else if (place.startsWith("site:")) {
			Site s = find(land, SiteKind.valueOf(place.substring(5).toUpperCase(Locale.ROOT)));
			p = s == null ? null : new double[] {s.x, s.z};
		} else if (place.startsWith("landmark:")) {
			byte kind = switch (place.substring(9)) {
				case "butte" -> 1;
				case "caldera" -> 2;
				case "cenote" -> 3;
				case "arch" -> 4;
				default -> 5;
			};
			for (int r = 0; r < 12 && p == null; r++) {
				for (int i = -r; i <= r && p == null; i++) {
					for (int j = -r; j <= r && p == null; j++) {
						var m = Math.max(Math.abs(i), Math.abs(j)) == r ? land.landmarks().inCell(i, j) : null;
						if (m != null && m.kind() == kind) {
							p = new double[] {m.x(), m.z()};
						}
					}
				}
			}
		} else {
			String[] d = place.split("\\s+");
			p = new double[] {Double.parseDouble(d[0]), Double.parseDouble(d[1])};
		}
		if (p == null) {
			return null;
		}
		p[0] += dx;
		p[1] += dz;
		Column c = new Column();
		land.column(p[0], p[1], c);
		return new double[] {p[0], c.submerged() ? c.water : c.ground, p[1], 0};
	}

	/** The free cell nearest to a corner of a room, facing its far corner. */
	private static double[] room(Landscape land, SiteKind kind, String use, int skip) {
		Site site = find(land, kind);
		for (var plot : site.plots()) {
			var plan = PlotPiece.draw(new PlotPiece.Brief(site.kind, plot, site.region, site.geology));
			for (var r : plan.rooms()) {
				if (!r.use.equals(use) || skip-- > 0) {
					continue;
				}
				for (int k = 0; k < r.w() + r.l(); k++) {
					for (int i = Math.max(0, k - r.l() + 1); i <= Math.min(k, r.w() - 1); i++) {
						int x = r.x0 + i, z = r.z0 + k - i;
						int a = r.d.wx(x, z), b = r.d.wy(r.y), c = r.d.wz(x, z);
						if (plan.isAir(a, b, c) && plan.isAir(a, b + 1, c)) {
							double tx = r.d.wx(r.x1, r.z1) - a, tz = r.d.wz(r.x1, r.z1) - c;
							return new double[] {a + 0.5, b, c + 0.5, Math.toDegrees(Math.atan2(-tx, tz))};
						}
					}
				}
			}
		}
		return null;
	}

	/** Nearest place whose surroundings all belong to the region. */
	private static double[] region(Landscape land, String id) {
		Column c = new Column();
		for (int r = 0; r < 140; r++) {
			for (int i = 0; i < Math.max(1, r * 8); i++) {
				double a = i * Math.PI * 2 / Math.max(1, r * 8);
				double x = Math.cos(a) * r * 60, z = Math.sin(a) * r * 60;
				land.natural(x, z, c);
				if (!c.region.id.equals(id)) {
					continue;
				}
				int same = 0;
				for (int k = 0; k < 8; k++) {
					land.natural(x + 45 * Math.cos(k * Math.PI / 4), z + 45 * Math.sin(k * Math.PI / 4), c);
					same += c.region == Region.valueOf(c.region.name()) && c.region.id.equals(id) ? 1 : 0;
				}
				if (same >= (id.contains("river") ? 2 : 7)) {
					return new double[] {x, z};
				}
			}
		}
		return null;
	}

	private static Site find(Landscape land, SiteKind kind) {
		for (int r = 0; r < 16; r++) {
			for (int i = -r; i <= r; i++) {
				for (int j = -r; j <= r; j++) {
					Site s = Math.max(Math.abs(i), Math.abs(j)) == r ? land.sites().inCell(i, j) : null;
					if (s != null && s.kind == kind) {
						return s;
					}
				}
			}
		}
		return null;
	}
}
