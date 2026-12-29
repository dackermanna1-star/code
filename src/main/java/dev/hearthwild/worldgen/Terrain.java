package dev.hearthwild.worldgen;

import dev.hearthwild.landscape.Column;
import dev.hearthwild.landscape.Geology;
import dev.hearthwild.landscape.Hash;
import dev.hearthwild.landscape.Landmarks;
import dev.hearthwild.landscape.Landscape;
import dev.hearthwild.landscape.Noise;
import dev.hearthwild.landscape.Tile;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.LiquidBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.chunk.LevelChunkSection;
import net.minecraft.world.level.levelgen.Heightmap;

/** Fills a chunk with rock, water and caves. */
final class Terrain {
	static final int MIN_Y = -64;
	static final int MAX_Y = 320;
	private static final int LAVA = -54;
	private static final int CELL = 4;
	private static final BlockState FALLING = Blocks.WATER.defaultBlockState().setValue(LiquidBlock.LEVEL, 8);

	private final Landscape land;
	private final Noise caveA;
	private final Noise caveB;
	private final Noise cavern;
	private final Strata strata;

	Terrain(Landscape land) {
		this.land = land;
		this.caveA = new Noise(Hash.mix(land.seed + 501));
		this.caveB = new Noise(Hash.mix(land.seed + 502));
		this.cavern = new Noise(Hash.mix(land.seed + 503));
		this.strata = new Strata(land.seed);
	}

	void fill(ChunkAccess chunk) {
		int cx = chunk.getPos().x;
		int cz = chunk.getPos().z;
		Tile t = land.tile(cx, cz);
		int x0 = cx << 4;
		int z0 = cz << 4;
		Caves caves = new Caves(x0, z0, t.maxGround);
		Landmarks.Landmark mark = land.landmarks().near(x0 + 8, z0 + 8);
		boolean arch = mark != null && mark.kind() == Landmarks.ARCH && Math.hypot(x0 + 8 - mark.x(), z0 + 8 - mark.z()) < mark.radius() + 26;
		Heightmap floor = chunk.getOrCreateHeightmapUnprimed(Heightmap.Types.OCEAN_FLOOR_WG);
		Heightmap surface = chunk.getOrCreateHeightmapUnprimed(Heightmap.Types.WORLD_SURFACE_WG);
		BlockState water = Blocks.WATER.defaultBlockState();
		for (int z = 0; z < 16; z++) {
			for (int x = 0; x < 16; x++) {
				int wx = x0 + x;
				int wz = z0 + z;
				int ground = t.ground(x, z);
				int level = t.water(x, z);
				double reach = t.overhang(x, z) / 6.5 * Math.min(2.6, Math.max(0, t.slope(x, z) - 0.7)) * 1.5;
				Geology geology = t.geology(x, z);
				long h = Hash.of(land.seed + 7, wx, wz);
				int cover = protection(t, x, z, wx, wz);
				int rockFloor = Math.max(6, ground - 34 - (int) (h & 3));
				int deep = (int) (h >> 8 & 7);
				double warp = strata.warp(wx, wz);
				int top = ground + (int) Math.ceil(reach);
				int solidTop = MIN_Y;
				for (int y = MIN_Y; y < top; y++) {
					double d = ground - y;
					// Hard beds stand proud of the slope and soft beds weather back, which makes ledges and overhangs.
					if (d <= reach && (reach > 0.3 ? d + reach * strata.push(y, warp) : d) <= 0) {
						continue;
					}
					if (y < MIN_Y + 5 && y - MIN_Y <= (h >> (12 + 3 * (y - MIN_Y)) & 7) * 5 / 8) {
						put(chunk, x, y, z, Blocks.BEDROCK.defaultBlockState());
						solidTop = y;
						continue;
					}
					if (y > MIN_Y + 4 && d > cover && caves.open(x, y, z)) {
						if (y < LAVA) {
							put(chunk, x, y, z, Blocks.LAVA.defaultBlockState());
						}
						continue;
					}
					BlockState rock;
					if (y < deep) {
						rock = Blocks.DEEPSLATE.defaultBlockState();
					} else if (y < rockFloor) {
						rock = Blocks.STONE.defaultBlockState();
					} else {
						rock = strata.rock(geology, y, warp);
					}
					put(chunk, x, y, z, rock);
					solidTop = y;
				}
				if (arch) {
					for (int y = ground; y < ground + 48; y++) {
						if (land.landmarks().arch(mark, wx + 0.5, y + 0.5, wz + 0.5) > 0) {
							put(chunk, x, y, z, strata.rock(geology, y, warp));
							solidTop = y;
						}
					}
				}
				floor.update(x, solidTop, z, Blocks.STONE.defaultBlockState());
				surface.update(x, solidTop, z, Blocks.STONE.defaultBlockState());
				if (level != Column.DRY) {
					for (int y = ground; y < level; y++) {
						put(chunk, x, y, z, water);
					}
					int fall = t.fall(x, z);
					int wet = Math.max(level, fall);
					for (int y = level; y < fall; y++) {
						put(chunk, x, y, z, FALLING);
					}
					surface.update(x, wet - 1, z, water);
				}
			}
		}
	}

	private static void put(ChunkAccess chunk, int x, int y, int z, BlockState s) {
		LevelChunkSection section = chunk.getSection(chunk.getSectionIndex(y));
		section.setBlockState(x, y & 15, z, s, false);
	}

	/** Rock that must stay above a cave here, so that water, roads and buildings are not undermined. */
	private int protection(Tile t, int x, int z, int wx, int wz) {
		if (t.water(x, z) != Column.DRY || t.shore(x, z) < 9) {
			return 13;
		}
		if (t.site(x, z) > 0 || t.roadEdge(x, z) < 7) {
			return 15;
		}
		boolean mouth = t.slope(x, z) > 0.32 && cavern.at(wx / 90.0, wz / 90.0) > 0.1;
		return mouth ? 0 : 7;
	}

	/** Cave noise sampled on a coarse lattice and interpolated. */
	private final class Caves {
		private static final int W = 16 / CELL + 1;
		private final int layers;
		private final float[] a;
		private final float[] b;
		private final float[] c;

		Caves(int x0, int z0, int top) {
			layers = (top + 14 - MIN_Y) / CELL + 2;
			a = new float[W * W * layers];
			b = new float[a.length];
			c = new float[a.length];
			int i = 0;
			for (int k = 0; k < layers; k++) {
				double y = MIN_Y + k * CELL;
				for (int q = 0; q < W; q++) {
					double z = z0 + q * CELL;
					for (int p = 0; p < W; p++) {
						double x = x0 + p * CELL;
						a[i] = (float) (caveA.at(x / 62, y / 38, z / 62) + 0.28 * caveA.at(x / 23, y / 17, z / 23));
						b[i] = (float) (caveB.at(x / 62, y / 38, z / 62) + 0.28 * caveB.at(x / 23, y / 17, z / 23));
						c[i] = (float) (cavern.at(x / 88, y / 44, z / 88) + 0.22 * cavern.at(x / 24, y / 15, z / 24));
						i++;
					}
				}
			}
		}

		boolean open(int x, int y, int z) {
			int p = x >> 2;
			int q = z >> 2;
			int k = y - MIN_Y >> 2;
			float fx = (x & 3) / 4F;
			float fz = (z & 3) / 4F;
			float fy = (y - MIN_Y & 3) / 4F;
			int i = (k * W + q) * W + p;
			double width = 0.052 + 0.03 * Math.min(1, Math.max(0, (40 - y) / 70.0));
			float u = lerp(a, i, fx, fy, fz);
			if (Math.abs(u) < width && Math.abs(lerp(b, i, fx, fy, fz)) < width) {
				return true;
			}
			if (y > 34) {
				return false;
			}
			double need = 0.62 + 0.4 * Math.max(0, (y - 14) / 20.0) + 0.5 * Math.max(0, (MIN_Y + 12 - y) / 8.0);
			return lerp(c, i, fx, fy, fz) > need;
		}

		private static float lerp(float[] f, int i, float fx, float fy, float fz) {
			float l0 = mix(mix(f[i], f[i + 1], fx), mix(f[i + W], f[i + W + 1], fx), fz);
			i += W * W;
			float l1 = mix(mix(f[i], f[i + 1], fx), mix(f[i + W], f[i + W + 1], fx), fz);
			return mix(l0, l1, fy);
		}

		private static float mix(float p, float q, float t) {
			return p + (q - p) * t;
		}
	}
}
