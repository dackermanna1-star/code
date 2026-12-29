package dev.terraphonic.stage;

import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestServerContext;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.level.levelgen.Heightmap;

import java.util.Set;

/** Travels a naturally generated world and records each kind of place at several times and in several weathers. */
final class Expedition {
	private final ClientGameTestContext context;
	private final TestServerContext server;
	private final Recorder recorder;
	private final Set<String> only = Set.of(System.getProperty("terraphonic.places", "forest,plains,jungle,swamp,ocean,snow,cave,savanna").split(","));

	Expedition(ClientGameTestContext context, TestServerContext server, Recorder recorder) {
		this.context = context;
		this.server = server;
		this.recorder = recorder;
	}

	void run() {
		if (only.contains("forest") && surface("minecraft:forest")) {
			scene("forest dawn", 23200, "clear", 260);
			scene("forest noon", 6000, "clear", 200);
			scene("forest night", 17000, "clear", 200);
			scene("forest rain", 6000, "rain", 240);
			scene("forest storm", 6000, "thunder", 300);
			build("fill ~-4 ~-1 ~-4 ~4 ~5 ~4 oak_planks hollow");
			scene("storm in house", 6000, "thunder", 200);
			build("fill ~ ~ ~4 ~ ~1 ~4 air");
			scene("storm in house, door open", 6000, "thunder", 200);
			build("fill ~-6 ~-3 ~-6 ~6 ~7 ~6 stone outline", "fill ~-5 ~-2 ~-5 ~5 ~6 ~5 stone outline", "fill ~-4 ~-1 ~-4 ~4 ~5 ~4 stone outline");
			scene("storm in stone keep", 6000, "thunder", 200);
		}
		if (only.contains("plains") && surface("minecraft:plains")) {
			scene("plains noon", 6000, "clear", 200);
			scene("plains night", 17000, "clear", 200);
		}
		if (only.contains("jungle") && surface("minecraft:jungle")) {
			scene("jungle morning", 1000, "clear", 200);
			scene("jungle night", 17000, "clear", 200);
		}
		if (only.contains("swamp") && surface("minecraft:swamp")) {
			scene("swamp night", 16000, "clear", 240);
		}
		if (only.contains("ocean") && surface("minecraft:beach")) {
			scene("beach noon", 6000, "clear", 240);
		}
		if (only.contains("snow") && surface("minecraft:snowy_plains")) {
			scene("snow calm", 6000, "clear", 160);
			scene("snow storm", 6000, "thunder", 240);
		}
		if (only.contains("cave") && cave()) {
			scene("cave", 6000, "clear", 400);
		}
	}

	/** Commands relative to where the player stands. */
	private void build(String... commands) {
		for (String command : commands) {
			server.runCommand("execute as @p at @s run " + command);
		}
	}

	private void scene(String name, int time, String weather, int ticks) {
		server.runCommand("time set " + time);
		server.runCommand("weather " + weather);
		context.waitTicks(140); // weather fades in over five seconds, voices over one or two
		context.takeScreenshot(name.replace(' ', '-'));
		recorder.record(name, ticks);
	}

	/** Stands the player on the ground in the nearest biome of this kind. */
	private boolean surface(String biome) {
		BlockPos at = server.computeOnServer(s -> {
			ServerPlayer player = s.getPlayerList().getPlayers().getFirst();
			ServerLevel level = player.level();
			var found = level.findClosestBiome3d(b -> b.is(net.minecraft.resources.Identifier.parse(biome)), new BlockPos(0, 70, 0), 6400, 32, 64);
			if (found == null) {
				return null;
			}
			BlockPos p = found.getFirst();
			level.getChunk(p);
			// A clearing or shore nearby reads better than the inside of a trunk.
			for (int r = 0; r < 24; r++) {
				BlockPos q = p.offset(r % 5 * 3 - 6, 0, r / 5 * 3 - 6);
				int y = level.getHeight(Heightmap.Types.MOTION_BLOCKING, q.getX(), q.getZ());
				if (level.getBlockState(new BlockPos(q.getX(), y - 1, q.getZ())).canOcclude()) {
					return new BlockPos(q.getX(), y, q.getZ());
				}
			}
			return new BlockPos(p.getX(), level.getHeight(Heightmap.Types.MOTION_BLOCKING, p.getX(), p.getZ()), p.getZ());
		});
		if (at == null) {
			return false;
		}
		go(at);
		return true;
	}

	/** Finds a dark, roomy pocket of air well below the surface. */
	private boolean cave() {
		BlockPos at = server.computeOnServer(s -> {
			ServerLevel level = s.getPlayerList().getPlayers().getFirst().level();
			for (int r = 0; r < 400; r++) {
				int x = (r * 37 % 160) - 80;
				int z = (r * 61 % 160) - 80;
				for (int y = -20; y < 40; y += 3) {
					BlockPos p = new BlockPos(x, y, z);
					if (level.getBlockState(p).isAir() && level.getBlockState(p.above(3)).isAir() && level.getBlockState(p.offset(3, 1, 0)).isAir()
							&& level.getBlockState(p.offset(0, 1, 3)).isAir() && level.getBlockState(p.offset(-3, 1, 0)).isAir()
							&& level.getHeight(Heightmap.Types.WORLD_SURFACE, x, z) > y + 25) {
						while (level.getBlockState(p.below()).isAir() && p.getY() > -60) {
							p = p.below();
						}
						if (level.getFluidState(p.below()).isEmpty()) {
							return p;
						}
					}
				}
			}
			return null;
		});
		if (at == null) {
			return false;
		}
		go(at);
		return true;
	}

	private void go(BlockPos p) {
		server.runCommand("tp @a " + (p.getX() + 0.5) + " " + p.getY() + " " + (p.getZ() + 0.5) + " 0 0");
		context.waitTicks(120);
	}
}
