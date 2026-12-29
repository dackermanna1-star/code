package dev.hearthwild.worldgen;

import dev.hearthwild.block.HwBlocks;
import dev.hearthwild.landscape.Column;
import dev.hearthwild.landscape.Hash;
import dev.hearthwild.landscape.Landscape;
import dev.hearthwild.landscape.Noise;
import dev.hearthwild.landscape.Region;
import dev.hearthwild.landscape.Tile;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.DoublePlantBlock;
import net.minecraft.world.level.block.LeavesBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.level.block.state.properties.DoubleBlockHalf;
import net.minecraft.world.level.levelgen.Heightmap;

/**
 * Ground flora in layers. Every entry owns a patch noise, so species gather into drifts with ragged edges, and each
 * prefers sun or shade, water or dry ground.
 */
final class UndergrowthFeature extends ChunkFeature {
	private enum Light {
		SUN, SHADE, ANY
	}

	private record Entry(BlockState state, boolean tall, double chance, double scale, double threshold, Light light, double shore, double slope, double offset) {
	}

	private final Map<Region, List<Entry>> flora = new EnumMap<>(Region.class);
	private volatile Seeded seeded;

	private record Seeded(long seed, Noise noise) {
	}

	private final class Bed {
		private final List<Entry> list = new ArrayList<>();

		Bed(Region... regions) {
			for (Region r : regions) {
				flora.computeIfAbsent(r, q -> new ArrayList<>());
			}
			this.regions = regions;
		}

		private final Region[] regions;

		Bed add(String id, double chance, double scale, double threshold, Light light) {
			return add(id, chance, scale, threshold, light, 1e9);
		}

		/** Only within {@code shore} blocks of fresh water. */
		Bed add(String id, double chance, double scale, double threshold, Light light, double shore) {
			BlockState s = HwBlocks.state(id);
			Entry e = new Entry(s, s.getBlock() instanceof DoublePlantBlock, chance, scale, threshold, light, shore, s.getBlock() instanceof LeavesBlock ? 9 : 1.0, 37.3 * Math.abs(id.hashCode() % 997));
			for (Region r : regions) {
				flora.get(r).add(e);
			}
			return this;
		}
	}

	private void define() {
		// Near fresh water almost everywhere.
		new Bed(Region.BROADWOOD, Region.AMBERWOOD, Region.ASPEN_GROVE, Region.ROLLING_MEADOWS, Region.BLOSSOM_VALE, Region.PINEWOOD, Region.REED_MARSH, Region.RIVER)
			.add("marsh_marigold", 0.25, 9, 0.35, Light.ANY, 3).add("sedge", 0.4, 10, 0.05, Light.ANY, 4).add("sugar_cane", 0.12, 14, 0.5, Light.SUN, 1.6);
		new Bed(Region.BROADWOOD)
			.add("bluebell", 0.62, 21, 0.42, Light.SHADE).add("wood_fern", 0.34, 16, 0.2, Light.SHADE).add("foxglove", 0.10, 11, 0.55, Light.ANY).add("hazel_bush", 0.05, 30, -0.2, Light.ANY)
			.add("bramble", 0.14, 13, 0.5, Light.ANY).add("primrose", 0.2, 10, 0.55, Light.ANY).add("ground_ivy", 0.4, 13, 0.4, Light.SHADE).add("snowdrop", 0.3, 9, 0.62, Light.SHADE)
			.add("bolete", 0.02, 24, 0.1, Light.SHADE).add("ink_cap", 0.015, 14, 0.2, Light.SHADE).add("fly_agaric", 0.012, 24, 0.2, Light.SHADE).add("moss_patch", 0.16, 9, 0.2, Light.SHADE)
			.add("twigs", 0.035, 9, -0.3, Light.SHADE).add("leaf_litter_brown", 0.34, 8, -0.1, Light.SHADE).add("daisy", 0.12, 12, 0.35, Light.SUN).add("tall_meadow_grass", 0.16, 18, 0.2, Light.SUN)
			.add("meadow_grass", 0.42, 14, -0.5, Light.SUN).add("fescue", 0.34, 7, -0.5, Light.ANY);
		new Bed(Region.AMBERWOOD)
			.add("russet_bracken", 0.32, 17, 0.15, Light.ANY).add("autumn_shrub", 0.07, 22, -0.1, Light.ANY).add("bramble", 0.1, 13, 0.5, Light.ANY).add("bolete", 0.03, 18, 0.1, Light.SHADE)
			.add("fly_agaric", 0.03, 18, 0.15, Light.SHADE).add("chanterelle", 0.05, 12, 0.45, Light.SHADE).add("twigs", 0.045, 9, -0.3, Light.ANY).add("leaf_litter_red", 0.55, 15, 0.05, Light.ANY)
			.add("leaf_litter_gold", 0.4, 12, 0.1, Light.ANY).add("leaf_litter_brown", 0.35, 9, -0.2, Light.ANY).add("yarrow", 0.1, 12, 0.4, Light.SUN).add("dry_grass", 0.3, 12, 0.1, Light.SUN)
			.add("meadow_grass", 0.36, 12, -0.5, Light.SUN).add("fescue", 0.24, 7, -0.3, Light.ANY).add("pumpkin", 0.004, 30, 0.4, Light.SUN);
		new Bed(Region.ASPEN_GROVE)
			.add("lupine", 0.3, 17, 0.4, Light.ANY).add("harebell", 0.2, 11, 0.4, Light.ANY).add("red_campion", 0.16, 12, 0.5, Light.ANY).add("juniper_shrub", 0.03, 25, 0.0, Light.ANY)
			.add("bracken", 0.2, 17, 0.35, Light.ANY).add("leaf_litter_gold", 0.42, 10, 0.05, Light.SHADE).add("twigs", 0.03, 9, 0, Light.SHADE).add("tall_meadow_grass", 0.14, 16, 0.2, Light.ANY)
			.add("meadow_grass", 0.5, 14, -0.5, Light.ANY).add("fescue", 0.35, 7, -0.6, Light.ANY);
		new Bed(Region.ROLLING_MEADOWS)
			.add("field_poppy", 0.4, 19, 0.5, Light.SUN).add("buttercup", 0.32, 17, 0.42, Light.SUN).add("daisy", 0.32, 15, 0.38, Light.SUN).add("black_eyed_susan", 0.3, 16, 0.55, Light.SUN)
			.add("red_clover", 0.3, 12, 0.45, Light.SUN).add("yarrow", 0.18, 13, 0.4, Light.SUN).add("delphinium", 0.18, 13, 0.6, Light.SUN).add("wild_rose", 0.05, 12, 0.5, Light.ANY)
			.add("clover_patch", 0.4, 11, 0.4, Light.SUN).add("gorse", 0.08, 16, 0.55, Light.SUN).add("tall_meadow_grass", 0.34, 24, 0.05, Light.SUN).add("small_rocks", 0.002, 20, 0, Light.ANY)
			.add("meadow_grass", 0.6, 18, -0.35, Light.ANY).add("fescue", 0.5, 8, -0.7, Light.ANY);
		new Bed(Region.HEATHER_MOOR)
			.add("heather", 0.78, 22, 0.02, Light.ANY).add("white_heather", 0.5, 16, 0.4, Light.ANY).add("gorse", 0.16, 15, 0.4, Light.ANY).add("juniper_shrub", 0.04, 25, 0.1, Light.ANY)
			.add("bracken", 0.18, 14, 0.4, Light.ANY).add("harebell", 0.08, 11, 0.3, Light.ANY).add("small_rocks", 0.012, 16, 0, Light.ANY).add("moss_patch", 0.12, 9, 0.2, Light.ANY).add("sedge", 0.2, 13, 0.1, Light.ANY).add("fescue", 0.4, 8, -0.6, Light.ANY);
		new Bed(Region.PINEWOOD)
			.add("bracken", 0.3, 18, 0.2, Light.ANY).add("heather", 0.45, 14, 0.42, Light.ANY).add("juniper_shrub", 0.05, 20, 0.0, Light.ANY).add("foxglove", 0.12, 12, 0.6, Light.ANY)
			.add("sweet_berry_bush", 0.03, 18, 0.35, Light.ANY).add("chanterelle", 0.025, 14, 0.2, Light.SHADE).add("bolete", 0.02, 20, 0.1, Light.SHADE).add("pine_needle_litter", 0.45, 9, -0.1, Light.SHADE)
			.add("twigs", 0.05, 9, -0.2, Light.ANY).add("fireweed", 0.2, 15, 0.52, Light.SUN).add("meadow_grass", 0.3, 12, -0.1, Light.ANY).add("fescue", 0.38, 7, -0.5, Light.ANY);
		new Bed(Region.CONIFER_FOREST)
			.add("sword_fern", 0.42, 17, -0.05, Light.ANY).add("wood_fern", 0.3, 13, 0.1, Light.ANY).add("moss_patch", 0.42, 10, -0.1, Light.ANY).add("ground_ivy", 0.2, 12, 0.35, Light.SHADE)
			.add("sweet_berry_bush", 0.03, 18, 0.3, Light.ANY).add("fly_agaric", 0.02, 16, 0.2, Light.SHADE).add("glowcap", 0.02, 13, 0.55, Light.SHADE).add("ink_cap", 0.02, 13, 0.2, Light.SHADE)
			.add("foxglove", 0.1, 12, 0.6, Light.SUN).add("pine_needle_litter", 0.3, 8, 0, Light.SHADE).add("twigs", 0.05, 9, -0.2, Light.SHADE).add("fescue", 0.2, 7, -0.2, Light.ANY);
		new Bed(Region.FROSTPINE)
			.add("juniper_shrub", 0.05, 18, 0.0, Light.ANY).add("sweet_berry_bush", 0.03, 18, 0.3, Light.ANY).add("pine_needle_litter", 0.2, 8, 0.1, Light.SHADE).add("snowdrop", 0.06, 13, 0.4, Light.ANY)
			.add("twigs", 0.03, 9, 0, Light.SHADE).add("fescue", 0.12, 8, 0, Light.ANY);
		new Bed(Region.FROZEN_BARRENS).add("small_rocks", 0.01, 18, 0, Light.ANY).add("dry_grass", 0.05, 13, 0.3, Light.ANY);
		new Bed(Region.REED_MARSH)
			.add("common_reed", 0.55, 15, 0.12, Light.SUN).add("cattail", 0.3, 12, 0.25, Light.SUN).add("sedge", 0.55, 13, -0.2, Light.ANY).add("moss_patch", 0.12, 9, 0.1, Light.ANY)
			.add("wild_orchid", 0.08, 11, 0.45, Light.SUN).add("tall_meadow_grass", 0.25, 14, 0.1, Light.SUN).add("meadow_grass", 0.4, 10, -0.5, Light.ANY);
		new Bed(Region.CYPRESS_SWAMP)
			.add("sword_fern", 0.24, 14, 0.1, Light.ANY).add("sedge", 0.34, 12, 0.0, Light.ANY).add("cattail", 0.25, 12, 0.3, Light.ANY).add("moss_patch", 0.35, 9, -0.1, Light.ANY).add("glowcap", 0.03, 12, 0.4, Light.SHADE)
			.add("wild_orchid", 0.07, 10, 0.45, Light.ANY).add("leaf_litter_green", 0.2, 8, 0.1, Light.SHADE).add("twigs", 0.04, 9, 0, Light.SHADE).add("meadow_grass", 0.25, 10, 0, Light.ANY);
		new Bed(Region.OLIVE_COAST)
			.add("lavender", 0.66, 17, 0.42, Light.SUN).add("desert_marigold", 0.14, 13, 0.4, Light.SUN).add("field_poppy", 0.2, 14, 0.5, Light.SUN).add("boxwood", 0.04, 18, 0.1, Light.ANY).add("sagebrush", 0.05, 16, 0.1, Light.ANY)
			.add("agave", 0.012, 18, 0.1, Light.SUN).add("limestone_rocks", 0.012, 14, 0, Light.ANY).add("pale_pebbles", 0.03, 10, 0, Light.ANY).add("tall_dry_grass", 0.24, 18, 0.15, Light.SUN)
			.add("dry_grass", 0.4, 12, -0.3, Light.ANY).add("fescue", 0.25, 8, -0.3, Light.ANY);
		new Bed(Region.BLOSSOM_VALE)
			.add("hydrangea", 0.05, 16, 0.25, Light.ANY).add("wild_orchid", 0.14, 13, 0.45, Light.ANY).add("primrose", 0.2, 12, 0.45, Light.ANY).add("delphinium", 0.12, 13, 0.5, Light.SUN).add("red_campion", 0.2, 13, 0.4, Light.ANY)
			.add("fallen_petals", 0.6, 11, -0.2, Light.SHADE).add("daisy", 0.18, 14, 0.35, Light.SUN).add("clover_patch", 0.3, 11, 0.35, Light.ANY).add("tall_meadow_grass", 0.12, 16, 0.25, Light.SUN)
			.add("meadow_grass", 0.42, 14, -0.5, Light.ANY).add("fescue", 0.4, 7, -0.6, Light.ANY);
		new Bed(Region.GOLDEN_STEPPE)
			.add("tall_dry_grass", 0.5, 25, -0.05, Light.SUN).add("sagebrush", 0.05, 15, 0.1, Light.ANY).add("dry_shrub", 0.05, 14, 0.2, Light.ANY).add("desert_marigold", 0.1, 13, 0.45, Light.SUN)
			.add("desert_rocks", 0.004, 14, 0, Light.ANY).add("dry_grass", 0.55, 13, -0.5, Light.ANY);
		new Bed(Region.DUNE_SEA)
			.add("dry_grass", 0.3, 9, 0, Light.ANY, 9).add("common_reed", 0.4, 9, 0, Light.ANY, 2).add("dry_shrub", 0.012, 24, 0.2, Light.ANY).add("dry_grass", 0.03, 20, 0.35, Light.ANY).add("barrel_cactus", 0.003, 30, 0.2, Light.ANY);
		new Bed(Region.PAINTED_CANYON)
			.add("sagebrush", 0.07, 15, 0.05, Light.ANY).add("barrel_cactus", 0.012, 16, 0.1, Light.ANY).add("prickly_pear", 0.02, 16, 0.1, Light.ANY).add("agave", 0.014, 16, 0.2, Light.ANY).add("yucca", 0.014, 16, 0.2, Light.ANY)
			.add("desert_marigold", 0.07, 13, 0.4, Light.ANY).add("desert_rocks", 0.02, 13, 0, Light.ANY).add("dry_shrub", 0.05, 13, 0.1, Light.ANY).add("dry_grass", 0.22, 12, 0, Light.ANY);
		new Bed(Region.RAINFOREST)
			.add("monstera", 0.18, 15, 0.1, Light.ANY).add("banana_plant", 0.06, 17, 0.25, Light.ANY).add("heliconia", 0.12, 13, 0.35, Light.ANY).add("sword_fern", 0.4, 14, -0.1, Light.ANY).add("wood_fern", 0.24, 11, 0, Light.ANY)
			.add("wild_orchid", 0.06, 12, 0.3, Light.ANY).add("glowcap", 0.015, 13, 0.4, Light.SHADE).add("moss_patch", 0.24, 9, 0, Light.ANY).add("leaf_litter_green", 0.24, 8, 0, Light.SHADE).add("melon", 0.003, 24, 0.3, Light.ANY)
			.add("twigs", 0.03, 9, 0, Light.SHADE).add("meadow_grass", 0.3, 11, -0.3, Light.ANY);
		new Bed(Region.ALPINE_MEADOW)
			.add("edelweiss", 0.16, 12, 0.4, Light.ANY).add("alpine_gentian", 0.26, 13, 0.36, Light.ANY).add("harebell", 0.22, 13, 0.35, Light.ANY).add("buttercup", 0.26, 14, 0.42, Light.ANY).add("lupine", 0.2, 16, 0.5, Light.ANY)
			.add("juniper_shrub", 0.05, 16, 0.25, Light.ANY).add("small_rocks", 0.014, 13, 0, Light.ANY).add("moss_patch", 0.08, 9, 0.2, Light.ANY).add("fescue", 0.62, 9, -0.6, Light.ANY).add("meadow_grass", 0.2, 11, 0, Light.ANY);
		new Bed(Region.CRAGS).add("small_rocks", 0.03, 12, 0, Light.ANY).add("edelweiss", 0.04, 12, 0.3, Light.ANY).add("moss_patch", 0.1, 9, 0.1, Light.ANY).add("pebbles", 0.06, 9, 0, Light.ANY).add("fescue", 0.24, 9, 0, Light.ANY);
		new Bed(Region.BEACH).add("seashells", 0.02, 10, 0, Light.ANY).add("pale_pebbles", 0.012, 10, 0, Light.ANY).add("tall_dry_grass", 0.3, 14, 0.4, Light.SUN).add("dry_grass", 0.34, 12, 0.25, Light.SUN);
		new Bed(Region.SHINGLE_SHORE).add("pebbles", 0.09, 9, -0.2, Light.ANY).add("small_rocks", 0.02, 10, 0, Light.ANY).add("seashells", 0.012, 10, 0, Light.ANY).add("dry_grass", 0.14, 12, 0.3, Light.SUN);
		new Bed(Region.RIVER, Region.FROZEN_RIVER).add("pebbles", 0.08, 8, 0, Light.ANY).add("fescue", 0.3, 8, 0, Light.ANY);
	}

	private final BlockState reed = HwBlocks.state("common_reed");
	private final BlockState cattail = HwBlocks.state("cattail");
	private final BlockState duckweed = HwBlocks.state("duckweed");
	private final BlockState lily = Blocks.LILY_PAD.defaultBlockState();
	private final BlockState seagrass = Blocks.SEAGRASS.defaultBlockState();
	private final BlockState tallSeagrass = Blocks.TALL_SEAGRASS.defaultBlockState();

	UndergrowthFeature() {
		define();
	}

	private Noise noise(long seed) {
		Seeded s = seeded;
		if (s == null || s.seed != seed) {
			s = new Seeded(seed, new Noise(Hash.mix(seed + 901)));
			seeded = s;
		}
		return s.noise;
	}

	@Override
	void generate(Canvas canvas, Landscape land, Tile tile) {
		Noise noise = noise(land.seed);
		double dense = Math.min(1.6, land.settings.vegetationDensity());
		for (int z = 0; z < 16; z++) {
			for (int x = 0; x < 16; x++) {
				int wx = (tile.chunkX << 4) + x;
				int wz = (tile.chunkZ << 4) + z;
				long h = Hash.of(land.seed + 77, wx, wz);
				if (tile.water(x, z) != Column.DRY) {
					aquatic(canvas, tile, noise, x, z, wx, wz, h, dense);
					continue;
				}
				if (tile.site(x, z) > 0.97 || tile.roadEdge(x, z) < 0.2) {
					continue;
				}
				int y = canvas.floor(wx, wz);
				if (!canvas.empty(wx, y, wz) && !canvas.get(wx, y, wz).canBeReplaced()) {
					continue;
				}
				List<Entry> list = flora.get(tile.region(x, z));
				if (list == null) {
					continue;
				}
				boolean shade = canvas.level.getHeight(Heightmap.Types.MOTION_BLOCKING, wx, wz) > y + 2;
				double trampled = tile.site(x, z) > 0.4 ? 0.45 : 1;
				double shore = tile.shore(x, z);
				float slope = tile.slope(x, z);
				for (Entry e : list) {
					h = Hash.mix(h);
					double u = (h >>> 11) * 0x1.0p-53;
					if (u >= e.chance * dense * trampled || shore > e.shore || slope > e.slope || e.light == Light.SUN && shade || e.light == Light.SHADE && !shade) {
						continue;
					}
					double n = noise.at(wx / e.scale + e.offset, wz / e.scale - e.offset);
					if (n < e.threshold && !(n > e.threshold - 0.3 && u < e.chance * dense * 0.12)) {
						continue;
					}
					if (place(canvas, e, wx, y, wz)) {
						break;
					}
				}
			}
		}
	}

	private static boolean place(Canvas canvas, Entry e, int x, int y, int z) {
		if (e.tall) {
			if (!canvas.empty(x, y + 1, z) || !canvas.plant(x, y, z, e.state)) {
				return false;
			}
			canvas.set(x, y + 1, z, e.state.setValue(DoublePlantBlock.HALF, DoubleBlockHalf.UPPER));
			return true;
		}
		BlockState s = e.state;
		if (s.hasProperty(LeavesBlock.PERSISTENT)) {
			s = s.setValue(LeavesBlock.PERSISTENT, true);
		}
		return canvas.plant(x, y, z, s);
	}

	private void aquatic(Canvas canvas, Tile tile, Noise noise, int x, int z, int wx, int wz, long h, double dense) {
		Region r = tile.region(x, z);
		if (r.isOcean() || r.isFrozen() || tile.fall(x, z) > 0 || tile.rapids(x, z) > 0.05) {
			return;
		}
		int ground = tile.ground(x, z);
		int level = tile.water(x, z);
		int depth = level - ground;
		double u = (Hash.mix(h) >>> 11) * 0x1.0p-53;
		double n = noise.at(wx / 13.0 + 500, wz / 13.0);
		boolean swampy = r == Region.REED_MARSH || r == Region.CYPRESS_SWAMP;
		if (depth == 1 && u < (swampy ? 0.4 : n > 0.0 ? 0.6 : 0.05) * dense) {
			BlockState s = noise.at(wx / 17.0, wz / 17.0 + 90) > 0.25 ? cattail : reed;
			if (canvas.empty(wx, level, wz) && canvas.get(wx, ground - 1, wz).isSolidRender()) {
				canvas.set(wx, ground, wz, s.setValue(BlockStateProperties.WATERLOGGED, true));
				canvas.set(wx, level, wz, s.setValue(DoublePlantBlock.HALF, DoubleBlockHalf.UPPER));
			}
			return;
		}
		double calm = swampy ? 0.35 : tile.rapids(x, z) < 0.01 ? 0.12 : 0;
		double m = noise.at(wx / 9.0, wz / 9.0 + 230);
		if (depth <= 5 && canvas.empty(wx, level, wz)) {
			if (m > 0.35 && u < calm * 1.6) {
				canvas.set(wx, level, wz, lily);
			} else if (m < -0.3 && swampy && u < 0.7) {
				canvas.set(wx, level, wz, duckweed);
			}
		}
		if (depth >= 2 && n > 0.05 && u > 0.6) {
			if (depth >= 3 && u > 0.85) {
				canvas.set(wx, ground, wz, tallSeagrass);
				canvas.set(wx, ground + 1, wz, tallSeagrass.setValue(DoublePlantBlock.HALF, DoubleBlockHalf.UPPER));
			} else {
				canvas.set(wx, ground, wz, seagrass);
			}
		}
	}
}
