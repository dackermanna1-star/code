package dev.hearthwild.test;

import dev.hearthwild.Hearthwild;
import dev.hearthwild.worldgen.HwWorldgen;
import java.util.Locale;
import java.util.function.UnaryOperator;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.minecraft.client.gui.screens.worldselection.WorldCreationUiState;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.TicketType;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.chunk.status.ChunkStatus;
import net.minecraft.world.level.levelgen.presets.WorldPreset;
import net.minecraft.world.level.levelgen.presets.WorldPresets;

/** Compares how long full chunks take in a Hearthwild and in a vanilla world. Runs only when HW_BENCH is set. */
public final class Benchmark implements FabricClientGameTest {
	private static final int RADIUS = 8;

	@Override
	public void runTest(ClientGameTestContext ctx) {
		if (System.getenv("HW_BENCH") == null) {
			return;
		}
		ctx.runOnClient(mc -> mc.options.renderDistance().set(2));
		// The first world warms the virtual machine up; its numbers are printed but do not count.
		for (ResourceKey<WorldPreset> preset : java.util.List.of(HwWorldgen.PRESET, WorldPresets.NORMAL, HwWorldgen.PRESET)) {
			try (TestSingleplayerContext world = ctx.worldBuilder().setUseConsistentSettings(false).adjustSettings(ui -> {
				ui.setSeed("4");
				ui.setGameMode(WorldCreationUiState.SelectedGameMode.CREATIVE);
				ui.setAllowCommands(true);
				ui.setWorldType(new WorldCreationUiState.WorldTypeEntry(ui.getSettings().worldgenLoadContext().lookupOrThrow(Registries.WORLD_PRESET).getOrThrow(preset)));
			}).create()) {
				String line = world.getServer().computeOnServer(s -> measure(s, preset));
				Hearthwild.LOG.info("BENCH {}", line);
			}
		}
	}

	private static String measure(MinecraftServer server, ResourceKey<WorldPreset> preset) {
		ServerLevel level = server.overworld();
		StringBuilder out = new StringBuilder(preset.identifier().toString());
		double sum = 0;
		int[][] centres = {{120, 40}, {-150, 90}, {60, -170}};
		for (int[] c : centres) {
			long t0 = System.nanoTime();
			level.getChunkSource().addTicketWithRadius(TicketType.FORCED, new ChunkPos(c[0], c[1]), RADIUS);
			for (int x = -RADIUS; x <= RADIUS; x++) {
				for (int z = -RADIUS; z <= RADIUS; z++) {
					level.getChunk(c[0] + x, c[1] + z, ChunkStatus.FULL, true);
				}
			}
			double ms = (System.nanoTime() - t0) / 1e6 / ((2 * RADIUS + 1) * (2 * RADIUS + 1));
			sum += ms;
			out.append(String.format(Locale.ROOT, " %.1f", ms));
			level.getChunkSource().removeTicketWithRadius(TicketType.FORCED, new ChunkPos(c[0], c[1]), RADIUS);
		}
		out.append(String.format(Locale.ROOT, " ms per chunk, mean %.1f", sum / centres.length));
		if (preset == HwWorldgen.PRESET) {
			var structures = level.registryAccess().lookupOrThrow(Registries.STRUCTURE);
			structures.listElements().filter(h -> h.key().identifier().getNamespace().equals(Hearthwild.ID)).forEach(h -> {
				long t0 = System.nanoTime();
				var hit = level.getChunkSource().getGenerator().findNearestMapStructure(level, net.minecraft.core.HolderSet.direct(h), BlockPos.ZERO, 100, false);
				out.append(String.format(Locale.ROOT, "\n  %s: %s in %.0f ms", h.key().identifier(), hit == null ? "NOT FOUND" : hit.getFirst().toShortString(), (System.nanoTime() - t0) / 1e6));
			});
		}
		return out.toString();
	}
}
