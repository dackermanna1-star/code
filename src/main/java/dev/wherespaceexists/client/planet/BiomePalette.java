package dev.wherespaceexists.client.planet;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Holder;
import net.minecraft.core.IdMap;
import net.minecraft.core.RegistryAccess;
import net.minecraft.core.registries.Registries;
import net.minecraft.tags.BiomeTags;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;

/**
 * Turns a biome and a height into the ground you would find there. Built once on the render thread, then read freely
 * by the threads that prepare tiles.
 */
final class BiomePalette {
	/** What one biome looks like from above. Tree cover is the fraction of ground hidden under leaves. */
	private record Look(Biome biome, Ground ground, int grass, int leaves, float treeCover, int treeHeight, int water, int seabed, boolean mayFreeze) {
	}

	private enum Ground {
		GRASS, SAND, BADLANDS, WOODED_BADLANDS, SNOW, SNOWY_PEAK, STONE, GRAVEL, MYCELIUM, MUD, WINDSWEPT, PODZOL
	}

	/** Average alpha of the water texture. */
	private static final float WATER_OPACITY = 0.70F;

	private final Look[] looks;
	private final int sand;
	private final int redSand;
	private final int snow;
	private final int stone;
	private final int calcite;
	private final int gravel;
	private final int mycelium;
	private final int mud;
	private final int podzol;
	private final int dirt;
	private final int ice;
	private final int packedIce;
	private final int[] terracotta;

	BiomePalette(RegistryAccess registries, BlockColorSampler colors) {
		this.sand = color(colors, Blocks.SAND);
		this.redSand = color(colors, Blocks.RED_SAND);
		this.snow = color(colors, Blocks.SNOW_BLOCK);
		this.stone = color(colors, Blocks.STONE);
		this.calcite = color(colors, Blocks.CALCITE);
		this.gravel = color(colors, Blocks.GRAVEL);
		this.mycelium = color(colors, Blocks.MYCELIUM);
		this.mud = color(colors, Blocks.MUD);
		this.podzol = color(colors, Blocks.PODZOL);
		this.dirt = color(colors, Blocks.COARSE_DIRT);
		this.ice = color(colors, Blocks.ICE);
		this.packedIce = color(colors, Blocks.PACKED_ICE);
		int orange = color(colors, Blocks.ORANGE_TERRACOTTA);
		int plain = color(colors, Blocks.TERRACOTTA);
		this.terracotta = new int[]{orange, plain, orange, color(colors, Blocks.YELLOW_TERRACOTTA), plain, color(colors, Blocks.BROWN_TERRACOTTA),
				orange, color(colors, Blocks.RED_TERRACOTTA), plain, color(colors, Blocks.WHITE_TERRACOTTA), orange, color(colors, Blocks.LIGHT_GRAY_TERRACOTTA)};

		int grassTexture = color(colors, Blocks.GRASS_BLOCK);
		int waterTexture = color(colors, Blocks.WATER);
		IdMap<Holder<Biome>> biomes = registries.lookupOrThrow(Registries.BIOME).asHolderIdMap();
		this.looks = new Look[biomes.size()];
		for (int id = 0; id < this.looks.length; id++) {
			Holder<Biome> holder = biomes.byId(id);
			if (holder != null) {
				this.looks[id] = look(holder, colors, grassTexture, waterTexture);
			}
		}
	}

	private static int color(BlockColorSampler colors, Block block) {
		return colors.top(block.defaultBlockState()).color();
	}

	private Look look(Holder<Biome> holder, BlockColorSampler colors, int grassTexture, int waterTexture) {
		Biome biome = holder.value();
		String name = holder.unwrapKey().map(key -> key.identifier().getPath()).orElse("");
		int grass = BlockColorSampler.multiply(grassTexture, biome.getGrassColor(0.0, 0.0));

		Block leafBlock = Blocks.OAK_LEAVES;
		int leafTint = biome.getFoliageColor();
		if (name.contains("cherry")) {
			leafBlock = Blocks.CHERRY_LEAVES;
			leafTint = 0xFFFFFF;
		} else if (name.contains("pale_garden")) {
			leafBlock = Blocks.PALE_OAK_LEAVES;
			leafTint = 0xFFFFFF;
		} else if (name.contains("birch")) {
			leafBlock = Blocks.BIRCH_LEAVES;
			leafTint = 0x80A755;
		} else if (holder.is(BiomeTags.IS_TAIGA) || name.contains("grove") || name.contains("snowy") || name.contains("windswept")) {
			leafBlock = Blocks.SPRUCE_LEAVES;
			leafTint = 0x619961;
		} else if (name.contains("mangrove")) {
			leafBlock = Blocks.MANGROVE_LEAVES;
			leafTint = 0x92C648;
		} else if (name.contains("dark_forest")) {
			leafBlock = Blocks.DARK_OAK_LEAVES;
		} else if (holder.is(BiomeTags.IS_JUNGLE)) {
			leafBlock = Blocks.JUNGLE_LEAVES;
		} else if (holder.is(BiomeTags.IS_SAVANNA)) {
			leafBlock = Blocks.ACACIA_LEAVES;
		}
		// Gaps between leaves let the darkness beneath show through.
		int leaves = BlockColorSampler.scale(BlockColorSampler.multiply(color(colors, leafBlock), leafTint), 0.86F);

		Ground ground = Ground.GRASS;
		if (name.contains("badlands")) {
			ground = name.contains("wooded") ? Ground.WOODED_BADLANDS : Ground.BADLANDS;
		} else if (name.contains("desert") || holder.is(BiomeTags.IS_BEACH) && !name.contains("stony")) {
			ground = Ground.SAND;
		} else if (name.contains("frozen_peaks") || name.contains("jagged_peaks")) {
			ground = Ground.SNOWY_PEAK;
		} else if (name.contains("snowy_slopes") || name.contains("grove") && biome.getBaseTemperature() < 0.15F || name.contains("ice_spikes")) {
			ground = Ground.SNOW;
		} else if (name.contains("stony")) {
			ground = Ground.STONE;
		} else if (name.contains("gravelly")) {
			ground = Ground.GRAVEL;
		} else if (name.contains("windswept") && !holder.is(BiomeTags.IS_SAVANNA)) {
			ground = Ground.WINDSWEPT;
		} else if (name.contains("mushroom")) {
			ground = Ground.MYCELIUM;
		} else if (name.contains("mangrove")) {
			ground = Ground.MUD;
		} else if (name.contains("old_growth") && holder.is(BiomeTags.IS_TAIGA) || name.contains("bamboo")) {
			ground = Ground.PODZOL;
		}

		float cover = 0.02F;
		int height = 6;
		if (name.contains("dark_forest") || name.contains("pale_garden")) {
			cover = 0.86F;
			height = 8;
		} else if (holder.is(BiomeTags.IS_JUNGLE)) {
			cover = name.contains("sparse") ? 0.16F : 0.82F;
			height = name.contains("sparse") ? 7 : 12;
		} else if (name.contains("mangrove")) {
			cover = 0.78F;
			height = 9;
		} else if (name.contains("old_growth")) {
			cover = 0.60F;
			height = 14;
		} else if (name.contains("windswept_forest")) {
			cover = 0.42F;
		} else if (name.contains("grove")) {
			cover = name.contains("cherry") ? 0.32F : 0.30F;
		} else if (holder.is(BiomeTags.IS_FOREST)) {
			cover = name.contains("flower") ? 0.36F : 0.58F;
		} else if (holder.is(BiomeTags.IS_TAIGA)) {
			cover = 0.44F;
			height = 8;
		} else if (name.contains("swamp")) {
			cover = 0.24F;
		} else if (ground == Ground.WOODED_BADLANDS) {
			cover = 0.28F;
		} else if (holder.is(BiomeTags.IS_SAVANNA)) {
			cover = 0.07F;
		} else if (ground != Ground.GRASS || biome.getBaseTemperature() < 0.0F || name.contains("meadow")) {
			cover = 0.0F;
		}

		int water = BlockColorSampler.multiply(waterTexture, biome.getWaterColor());
		boolean warm = name.contains("warm") || name.contains("beach");
		int seabed = warm ? this.sand : name.contains("ocean") ? this.gravel : this.dirt;
		return new Look(biome, ground, grass, leaves, cover, height, water, seabed, biome.getBaseTemperature() < 0.15F || name.contains("frozen"));
	}

	/** Tile samples are written here, ready for upload. */
	static final class Result {
		float height;
		int color;
		/** 0 for land, up to 1 for open water. */
		float water;
		int base;
	}

	/**
	 * @param slope steepness of the ground, as rise over run
	 * @param spacing blocks between samples; when trees are smaller than that, they are blended in instead of placed
	 */
	void describe(int biomeId, int x, int z, float height, int seaLevel, float slope, int spacing, Result out) {
		Look look = biomeId >= 0 && biomeId < this.looks.length ? this.looks[biomeId] : null;
		if (look == null) {
			look = this.looks[0];
		}
		float grain = random(x, z, 1) - 0.5F;
		if (height < seaLevel - 0.5F) {
			this.describeWater(look, height, seaLevel, x, z, spacing, out);
			return;
		}

		float cover = look.treeCover;
		int color = switch (look.ground) {
			case GRASS -> look.grass;
			case SAND -> this.sand;
			case BADLANDS -> this.badlands(height, slope);
			case WOODED_BADLANDS -> height > 96.0F ? BlockColorSampler.mix(look.grass, this.dirt, 0.45F) : this.badlands(height, slope);
			case SNOW -> slope > 1.6F ? this.stone : this.snow;
			case SNOWY_PEAK -> slope > 1.15F ? this.stone : height > 200.0F && grain > 0.30F ? this.packedIce : this.snow;
			case STONE -> slope < 0.5F && grain > 0.3F ? this.calcite : this.stone;
			case GRAVEL -> grain > 0.15F ? this.stone : this.gravel;
			case MYCELIUM -> this.mycelium;
			case MUD -> BlockColorSampler.mix(this.mud, look.grass, 0.35F);
			case WINDSWEPT -> grain > 0.12F || slope > 1.2F ? this.stone : look.grass;
			case PODZOL -> grain > 0.0F ? this.podzol : look.grass;
		};
		if (look.ground == Ground.GRASS && slope > 1.7F) {
			color = this.stone;
		}
		if (look.ground == Ground.WOODED_BADLANDS && height <= 96.0F) {
			cover = 0.0F;
		}

		boolean snowy = look.ground != Ground.SAND || look.biome.getBaseTemperature() < 0.15F;
		snowy = snowy && slope < 2.2F && look.biome.coldEnoughToSnow(new BlockPos(x, (int) height, z), seaLevel);
		if (snowy) {
			color = BlockColorSampler.mix(color, this.snow, 0.94F);
		}
		int leaves = snowy ? BlockColorSampler.mix(look.leaves, this.snow, 0.55F) : look.leaves;

		out.height = (float) Math.floor(height);
		out.water = 0.0F;
		out.base = look.ground == Ground.GRASS || look.ground == Ground.SNOW || look.ground == Ground.SNOWY_PEAK || look.ground == Ground.WINDSWEPT
				|| look.ground == Ground.PODZOL || look.ground == Ground.MYCELIUM || snowy ? Tile.ROCK : Tile.SAME;
		color = BlockColorSampler.scale(color, 1.0F + grain * 0.05F);
		if (cover > 0.0F) {
			if (spacing <= 4) {
				float tree = treeAt(x, z, cover, look.treeHeight);
				if (tree > 0.0F) {
					out.height += tree;
					out.base = Tile.TREE;
					color = BlockColorSampler.scale(leaves, 0.90F + 0.14F * random(x, z, 2));
				}
			} else {
				out.height += cover * look.treeHeight * 0.75F;
				color = BlockColorSampler.mix(color, leaves, Math.min(1.0F, cover * (1.05F + grain * 0.5F)));
			}
		}
		out.color = color;
	}

	private void describeWater(Look look, float floor, int seaLevel, int x, int z, int spacing, Result out) {
		float depth = seaLevel - floor;
		out.height = seaLevel - 0.11F;
		out.base = Tile.SAME;
		float frozen = 0.0F;
		if (look.mayFreeze) {
			// The generator's own rule for sea ice. Coarse samples average it, or floes would alias into speckles.
			int count = spacing > 8 ? 3 : 1;
			for (int j = 0; j < count; j++) {
				for (int i = 0; i < count; i++) {
					frozen += look.biome.coldEnoughToSnow(new BlockPos(x + i * spacing / count, seaLevel, z + j * spacing / count), seaLevel) ? 1.0F : 0.0F;
				}
			}
			frozen /= count * count;
		}
		out.water = Math.min(1.0F, 0.55F + depth * 0.06F) * (1.0F - frozen);
		out.color = BlockColorSampler.mix(waterColor(look.water, look.seabed, depth), this.ice, frozen);
	}

	/** One translucent layer of water over a bed that loses a level of sky light with every block of depth. */
	static int waterColor(int water, int bed, float depth) {
		float level = Math.clamp(1.0F - depth / 15.0F, 0.0F, 1.0F);
		float light = 0.05F + 0.95F * level / (4.0F - 3.0F * level);
		return BlockColorSampler.mix(BlockColorSampler.scale(bed, light), water, WATER_OPACITY);
	}

	private int badlands(float height, float slope) {
		if (height < 74.0F && slope < 0.8F) {
			return this.redSand;
		}
		return this.terracotta[Math.floorMod((int) (height * 0.5F), this.terracotta.length)];
	}

	/** Height of the tree standing over this spot, or 0. Trees grow on a loose grid, so neighbours agree on them. */
	private static float treeAt(int x, int z, float cover, int height) {
		int grid = 6;
		int cellX = Math.floorDiv(x, grid);
		int cellZ = Math.floorDiv(z, grid);
		float best = 0.0F;
		for (int j = -1; j <= 1; j++) {
			for (int i = -1; i <= 1; i++) {
				int cx = cellX + i;
				int cz = cellZ + j;
				if (random(cx, cz, 3) > cover * 1.9F) {
					continue;
				}
				float dx = cx * grid + random(cx, cz, 4) * grid - x;
				float dz = cz * grid + random(cx, cz, 5) * grid - z;
				float radius = 2.3F + random(cx, cz, 6) * 1.2F;
				float distance = dx * dx + dz * dz;
				if (distance < radius * radius) {
					float tall = height * (0.8F + 0.45F * random(cx, cz, 9));
					best = Math.max(best, tall - (distance > radius * radius * 0.45F ? 2.0F : 0.0F));
				}
			}
		}
		return best;
	}

	private static float random(int x, int z, int salt) {
		int hash = x * 374761393 + z * 668265263 + salt * 1442695040;
		hash = (hash ^ hash >>> 13) * 1274126177;
		return ((hash ^ hash >>> 16) & 0xFFFF) / 65535.0F;
	}
}
