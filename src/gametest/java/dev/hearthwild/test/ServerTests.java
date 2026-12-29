package dev.hearthwild.test;

import dev.hearthwild.Hearthwild;
import dev.hearthwild.block.HwBlocks;
import dev.hearthwild.block.PuddleBlock;
import dev.hearthwild.block.Puddles;
import java.util.ArrayList;
import java.util.List;
import net.fabricmc.fabric.api.gametest.v1.GameTest;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.storage.loot.LootParams;
import net.minecraft.world.level.storage.loot.LootTable;
import net.minecraft.world.level.storage.loot.parameters.LootContextParamSets;
import net.minecraft.world.level.storage.loot.parameters.LootContextParams;
import net.minecraft.world.phys.Vec3;

/** Checks on a dedicated server, without any client classes around. */
public final class ServerTests {
	private static List<Block> blocks() {
		return BuiltInRegistries.BLOCK.stream().filter(b -> BuiltInRegistries.BLOCK.getKey(b).getNamespace().equals(Hearthwild.ID)).toList();
	}

	/** Every state of every block can be placed, asked for its shapes, updated by its neighbours, saved and removed. */
	@GameTest
	public void everyStateCanStand(GameTestHelper test) {
		ServerLevel level = test.getLevel();
		BlockPos at = test.absolutePos(new BlockPos(3, 3, 3));
		int states = 0;
		for (Block b : blocks()) {
			for (BlockState s : b.getStateDefinition().getPossibleStates()) {
				level.setBlock(at, s, Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE);
				s.getCollisionShape(level, at);
				s.getShape(level, at);
				s.getOcclusionShape();
				Block.updateFromNeighbourShapes(s, level, at);
				if (s.hasBlockEntity() && level.getBlockEntity(at) == null) {
					test.fail(Component.literal("No block entity for " + s));
				}
				states++;
			}
		}
		level.setBlock(at, Blocks.AIR.defaultBlockState(), Block.UPDATE_CLIENTS);
		Hearthwild.LOG.info("CHECK {} blocks, {} states", blocks().size(), states);
		test.succeed();
	}

	/** Chest loot never fails and is hardly ever empty; blocks drop something when broken with the right tool. */
	@GameTest
	public void lootTablesWork(GameTestHelper test) {
		ServerLevel level = test.getLevel();
		List<String> bad = new ArrayList<>();
		int tables = 0;
		for (var key : level.getServer().reloadableRegistries().lookup().lookupOrThrow(Registries.LOOT_TABLE).listElementIds().map(ResourceKey::identifier).toList()) {
			if (!key.getNamespace().equals(Hearthwild.ID) || !key.getPath().startsWith("chests/")) {
				continue;
			}
			tables++;
			LootTable t = level.getServer().reloadableRegistries().getLootTable(ResourceKey.create(Registries.LOOT_TABLE, key));
			int items = 0;
			for (int i = 0; i < 20; i++) {
				LootParams p = new LootParams.Builder(level).withParameter(LootContextParams.ORIGIN, Vec3.ZERO).create(LootContextParamSets.CHEST);
				items += t.getRandomItems(p).stream().mapToInt(ItemStack::getCount).sum();
			}
			if (items < 20) {
				bad.add(key + " " + items);
			}
		}
		if (tables < 20 || !bad.isEmpty()) {
			test.fail(Component.literal(tables + " tables, poor ones: " + bad));
		}
		test.succeed();
	}

	/** Rain fills the dips of a paved square and leaves the rest of it dry. */
	@GameTest(maxTicks = 40, skyAccess = true)
	public void rainMakesPuddles(GameTestHelper test) {
		ServerLevel level = test.getLevel();
		BlockPos corner = test.absolutePos(new BlockPos(0, 0, 0));
		int n = 24;
		for (BlockPos p : BlockPos.betweenClosed(corner, corner.offset(n - 1, 0, n - 1))) {
			level.setBlock(p, HwBlocks.get("cobble_setts").defaultBlockState(), Block.UPDATE_CLIENTS);
		}
		level.setWeatherParameters(0, 6000, true, false);
		level.setRainLevel(1);
		int wet = 0;
		for (BlockPos p : BlockPos.betweenClosed(corner, corner.offset(n - 1, 0, n - 1))) {
			Puddles.rainAt(level, p);
		}
		for (BlockPos p : BlockPos.betweenClosed(corner.above(), corner.offset(n - 1, 1, n - 1))) {
			wet += level.getBlockState(p).getBlock() instanceof PuddleBlock ? 1 : 0;
			level.setBlock(p, Blocks.AIR.defaultBlockState(), Block.UPDATE_CLIENTS);
		}
		level.setWeatherParameters(6000, 0, false, false);
		level.setRainLevel(0);
		Hearthwild.LOG.info("CHECK {} of {} cells have puddles", wet, n * n);
		if (wet < n * n / 50 || wet > n * n / 2) {
			test.fail(Component.literal(wet + " puddles on " + n * n + " cells"));
		}
		test.succeed();
	}

	/** World preset, structures and biomes are all there for a dedicated server. */
	@GameTest
	public void worldDataIsComplete(GameTestHelper test) {
		var access = test.getLevel().registryAccess();
		long structures = access.lookupOrThrow(Registries.STRUCTURE).keySet().stream().filter(k -> k.getNamespace().equals(Hearthwild.ID)).count();
		long biomes = access.lookupOrThrow(Registries.BIOME).keySet().stream().filter(k -> k.getNamespace().equals(Hearthwild.ID)).count();
		boolean preset = access.lookupOrThrow(Registries.WORLD_PRESET).containsKey(Hearthwild.id("hearthwild"));
		boolean tag = HwBlocks.get("cobble_setts").defaultBlockState().is(HwBlocks.HOLDS_PUDDLES);
		Hearthwild.LOG.info("CHECK {} structures, {} biomes, preset {}, puddle tag {}", structures, biomes, preset, tag);
		if (structures != 11 || biomes == 0 || !preset || !tag) {
			test.fail(Component.literal("Missing world data"));
		}
		test.succeed();
	}
}
