package dev.hearthwild.test;

import dev.hearthwild.Hearthwild;
import dev.hearthwild.HearthwildConfig;
import dev.hearthwild.worldgen.HearthwildGenerator;
import java.util.List;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.fabricmc.fabric.api.client.gametest.v1.world.TestWorldSave;
import net.minecraft.client.gui.screens.worldselection.WorldCreationUiState;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.Registries;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.tags.StructureTags;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.levelgen.presets.WorldPresets;
import net.minecraft.world.level.levelgen.structure.BuiltinStructures;
import net.minecraft.world.level.levelgen.structure.Structure;
import net.minecraft.world.level.levelgen.structure.StructurePiece;
import net.minecraft.world.level.levelgen.structure.structures.StrongholdPieces;

/**
 * Creates a world without choosing a type, saves it, changes the options and opens it again. The preselected type must be
 * Hearthwild, and the terrain and the recorded densities must be the same as before. The world needs a stronghold with an end
 * portal, and a normal world with the same seed must not receive any structure of the mod. Runs when {@code HW_REOPEN} is set.
 */
public final class Reopening implements FabricClientGameTest {
	private record Look(String generator, String settings, long saved, long fresh) {
	}

	@Override
	public void runTest(ClientGameTestContext ctx) {
		if (System.getenv("HW_REOPEN") == null) {
			return;
		}
		ctx.runOnClient(mc -> {
			mc.options.renderDistance().set(3);
			mc.options.simulationDistance().set(5);
		});
		HearthwildConfig config = HearthwildConfig.get();
		double usual = config.vegetationDensity;
		config.vegetationDensity = 0.5;
		TestWorldSave save;
		Look before, after;
		try {
			try (TestSingleplayerContext world = ctx.worldBuilder().setUseConsistentSettings(false).adjustSettings(ui -> ui.setSeed("7")).create()) {
				before = world.getServer().computeOnServer(Reopening::look);
				save = world.getWorldSave();
			}
			config.vegetationDensity = 2;
			try (TestSingleplayerContext world = save.open()) {
				after = world.getServer().computeOnServer(Reopening::look);
				int frames = world.getServer().computeOnServer(Reopening::portalFrames);
				Hearthwild.LOG.info("CHECK end portal frames in the nearest stronghold: {}", frames);
				if (frames != 12) {
					throw new AssertionError("No complete end portal: " + frames + " frames");
				}
			}
			try (TestSingleplayerContext world = ctx.worldBuilder().setUseConsistentSettings(false).adjustSettings(ui -> {
				ui.setSeed("7");
				var presets = ui.getSettings().worldgenLoadContext().lookupOrThrow(Registries.WORLD_PRESET);
				ui.setWorldType(new WorldCreationUiState.WorldTypeEntry(presets.getOrThrow(WorldPresets.NORMAL)));
			}).create()) {
				List<String> sets = world.getServer().computeOnServer(Reopening::structureSets);
				Hearthwild.LOG.info("CHECK structure sets of a normal world: {}", sets);
				if (sets.stream().anyMatch(s -> s.startsWith(Hearthwild.ID)) || !sets.contains("minecraft:strongholds")) {
					throw new AssertionError("A normal world is not left alone: " + sets);
				}
			}
		} finally {
			config.vegetationDensity = usual;
		}
		Hearthwild.LOG.info("CHECK before {}", before);
		Hearthwild.LOG.info("CHECK after  {}", after);
		if (!before.equals(after) || !before.generator.equals("HearthwildGenerator") || !before.settings.contains("vegetationDensity=0.5")) {
			throw new AssertionError("The world changed when it was opened again: " + before + " / " + after);
		}
	}

	private static List<String> structureSets(MinecraftServer server) {
		return server.overworld().getChunkSource().getGeneratorState().possibleStructureSets().stream().map(h -> h.unwrapKey().orElseThrow().identifier().toString()).sorted().toList();
	}

	/** Goes where an eye of ender leads and counts the portal frames there. */
	private static int portalFrames(MinecraftServer server) {
		ServerLevel level = server.overworld();
		BlockPos at = level.findNearestMapStructure(StructureTags.EYE_OF_ENDER_LOCATED, BlockPos.ZERO, 100, false);
		if (at == null) {
			return -1;
		}
		Structure stronghold = level.registryAccess().lookupOrThrow(Registries.STRUCTURE).getValueOrThrow(BuiltinStructures.STRONGHOLD);
		var start = level.getChunk(at.getX() >> 4, at.getZ() >> 4).getStartForStructure(stronghold);
		int n = 0;
		for (var piece : start == null ? List.<StructurePiece>of() : start.getPieces()) {
			if (piece instanceof StrongholdPieces.PortalRoom) {
				var b = piece.getBoundingBox();
				for (BlockPos p : BlockPos.betweenClosed(b.minX(), b.minY(), b.minZ(), b.maxX(), b.maxY(), b.maxZ())) {
					n += level.getBlockState(p).is(Blocks.END_PORTAL_FRAME) ? 1 : 0;
				}
			}
		}
		return n;
	}

	private static Look look(MinecraftServer server) {
		ServerLevel level = server.overworld();
		var generator = level.getChunkSource().getGenerator();
		String settings = generator instanceof HearthwildGenerator g ? g.settings().toString() : "";
		long heights = 0;
		// Land that is never saved: only the seed and the recorded settings decide what is there.
		for (int i = 0; i < 400; i++) {
			heights = heights * 31 + generator.getBaseHeight(3000 + i * 37, -2000 + i * 53, Heightmap.Types.WORLD_SURFACE_WG, level, level.getChunkSource().randomState());
		}
		return new Look(generator.getClass().getSimpleName(), settings, blocks(level), heights);
	}

	/** Ground and rock of a few finished chunks away from the player, without the plants that may have grown since. */
	private static long blocks(ServerLevel level) {
		long h = 0;
		for (int cx = 20; cx < 23; cx++) {
			ChunkAccess chunk = level.getChunk(cx, 20);
			BlockPos.MutableBlockPos p = new BlockPos.MutableBlockPos();
			for (int x = 0; x < 16; x++) {
				for (int z = 0; z < 16; z++) {
					int top = chunk.getHeight(Heightmap.Types.OCEAN_FLOOR, x, z);
					for (int y = level.getMinY(); y <= top; y++) {
						h = h * 31 + Block.getId(chunk.getBlockState(p.set(cx * 16 + x, y, 320 + z)));
					}
				}
			}
		}
		return h;
	}
}
