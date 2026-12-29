package dev.hearthwild.worldgen;

import static dev.hearthwild.block.HwBlocks.state;

import dev.hearthwild.landscape.Column;
import dev.hearthwild.landscape.Geology;
import dev.hearthwild.landscape.Hash;
import dev.hearthwild.landscape.Landmarks;
import dev.hearthwild.landscape.Landscape;
import dev.hearthwild.landscape.Noise;
import dev.hearthwild.landscape.Region;
import dev.hearthwild.landscape.Roads;
import dev.hearthwild.landscape.Tile;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.levelgen.Heightmap;

/**
 * Chooses soil, turf and exposed rock. Patches come from low-frequency noise so that neighbouring materials form
 * drifts, not speckle; slope, aspect, moisture and nearby water decide what can lie where.
 */
final class SurfacePainter {
	private final Landscape land;
	private final Noise patch;
	private final Noise fine;
	private final Noise drift;
	private final Strata strata;

	private final BlockState grass = Blocks.GRASS_BLOCK.defaultBlockState();
	private final BlockState dirt = Blocks.DIRT.defaultBlockState();
	private final BlockState coarse = Blocks.COARSE_DIRT.defaultBlockState();
	private final BlockState podzol = Blocks.PODZOL.defaultBlockState();
	private final BlockState gravel = Blocks.GRAVEL.defaultBlockState();
	private final BlockState sand = Blocks.SAND.defaultBlockState();
	private final BlockState redSand = Blocks.RED_SAND.defaultBlockState();
	private final BlockState sandstone = Blocks.SANDSTONE.defaultBlockState();
	private final BlockState clay = Blocks.CLAY.defaultBlockState();
	private final BlockState mud = Blocks.MUD.defaultBlockState();
	private final BlockState snow = Blocks.SNOW_BLOCK.defaultBlockState();
	private final BlockState ice = Blocks.PACKED_ICE.defaultBlockState();
	private final BlockState loam = state("loam");
	private final BlockState peat = state("peat");
	private final BlockState silt = state("silt");
	private final BlockState riverGravel = state("river_gravel");
	private final BlockState scree = state("scree");
	private final BlockState paleScree = state("limestone_scree");
	private final BlockState moss = state("mossy_ground");
	private final BlockState forest = state("forest_floor");
	private final BlockState autumn = state("autumn_floor");
	private final BlockState needles = state("needle_floor");
	private final BlockState jungle = state("jungle_floor");
	private final BlockState golden = state("golden_floor");
	private final BlockState blossom = state("blossom_floor");
	private final BlockState steppe = state("steppe_ground");
	private final BlockState tundra = state("tundra_ground");
	private final BlockState dryDirt = state("dirt_dry");
	private final BlockState crackedMud = state("mud_cracked");
	private final BlockState mossyRock = state("mossy_rock");
	private final BlockState mossyLime = state("mossy_limestone");
	private final BlockState lichenRock = state("lichen_granite");

	SurfacePainter(Landscape land) {
		this.land = land;
		this.patch = new Noise(Hash.mix(land.seed + 701));
		this.fine = new Noise(Hash.mix(land.seed + 702));
		this.drift = new Noise(Hash.mix(land.seed + 703));
		this.strata = new Strata(land.seed);
	}

	/** Slow patch noise shared with the vegetation, so undergrowth agrees with the soil beneath it. */
	double grove(double x, double z) {
		return patch.at(x / 46, z / 46) * 0.7 + patch.at(x / 17, z / 17) * 0.3;
	}

	void paint(ChunkAccess chunk) {
		int cx = chunk.getPos().x;
		int cz = chunk.getPos().z;
		Tile t = land.tile(cx, cz);
		BlockPos.MutableBlockPos p = new BlockPos.MutableBlockPos();
		for (int z = 0; z < 16; z++) {
			for (int x = 0; x < 16; x++) {
				int wx = (cx << 4) + x;
				int wz = (cz << 4) + z;
				Cover c = cover(t, x, z, wx, wz);
				int top = chunk.getHeight(Heightmap.Types.OCEAN_FLOOR_WG, x, z);
				int stop = Math.min(top, t.ground(x, z)) - 12;
				int depth = 0;
				for (int y = top; y > stop && y > Terrain.MIN_Y + 6; y--) {
					BlockState s = chunk.getBlockState(p.set(wx, y, wz));
					if (s.isAir() || !s.getFluidState().isEmpty()) {
						depth = 0;
						continue;
					}
					BlockState out = null;
					if (depth == 0) {
						out = y < top - 6 && y < t.ground(x, z) - 6 ? null : c.top;
					} else if (depth <= c.depth) {
						out = c.under;
					} else if (depth <= c.depth + 3) {
						out = c.base;
					}
					depth++;
					if (out != null && out != s) {
						if ((out == sand || out == redSand || out == gravel) && chunk.getBlockState(p.set(wx, y - 1, wz)).isAir()) {
							out = c.base == null ? s : c.base;
						}
						chunk.setBlockState(p.set(wx, y, wz), out);
					}
				}
				if (t.hasRoad) {
					road(chunk, t, x, z, wx, wz, p);
				}
			}
		}
	}

	private record Cover(BlockState top, BlockState under, int depth, BlockState base) {
	}

	private Cover cover(Tile t, int x, int z, int wx, int wz) {
		Region r = t.region(x, z);
		float slope = t.slope(x, z);
		double n = grove(wx, wz);
		double f = fine.at(wx / 6.5, wz / 6.5);
		double d = drift.at(wx / 120.0, wz / 120.0);
		int depth = 2 + (int) (Hash.of(land.seed + 9, wx, wz) >>> 62);
		Geology g = t.geology(x, z);
		boolean wet = t.water(x, z) != Column.DRY;
		byte mark = t.landmark(x, z);
		if (mark == Landmarks.BUTTE && slope > 0.7 || mark == Landmarks.CALDERA && slope > 0.95) {
			return new Cover(null, null, 0, null);
		}
		if (wet) {
			return bed(t, r, x, z, n, f, depth);
		}
		// Steep ground sheds its soil.
		double steep = slope + 0.18 * f + 0.10 * n - (r == Region.RAINFOREST || r == Region.CYPRESS_SWAMP ? 0.35 : 0) + (r == Region.CRAGS ? 0.45 : 0);
		if (r == Region.DUNE_SEA) {
			return steep > 1.5 ? new Cover(sandstone, sandstone, 3, sandstone) : new Cover(sand, sand, depth + 3, sandstone);
		}
		if (r == Region.PAINTED_CANYON) {
			return canyon(slope, n, f, depth);
		}
		if (steep > 1.12) {
			BlockState face = null;
			double damp = t.moisture(x, z) + 0.45 * t.north(x, z) + 0.5 * f;
			boolean cold = r == Region.GLACIAL_PEAKS || r == Region.FROZEN_BARRENS;
			if (cold && f > 0.15 && slope < 2) {
				face = snow;
			} else if (damp > 0.38 && !cold && g != Geology.RED_STRATA && g != Geology.SANDSTONE) {
				face = g == Geology.LIMESTONE ? mossyLime : mossyRock;
			} else if (g == Geology.GRANITE && f > 0.35) {
				face = lichenRock;
			}
			return new Cover(face, null, 0, null);
		}
		if (steep > 0.86) {
			BlockState loose = g == Geology.LIMESTONE ? paleScree : g == Geology.SANDSTONE || g == Geology.RED_STRATA ? coarse : scree;
			if (n + f * 0.6 > -0.05) {
				return new Cover(loose, loose, 1, null);
			}
			if (steep > 1.0) {
				return new Cover(r.isFrozen() ? snow : coarse, null, 0, null);
			}
		}
		float shore = t.shore(x, z);
		if (shore < 4.5 && !r.isOcean()) {
			double k = shore + 2.2 * n + 1.4 * f;
			if (k < 1.6 && slope < 0.7) {
				BlockState s = t.rapids(x, z) > 0.05 || t.temperature(x, z) < -0.1 ? riverGravel : d > 0.1 ? sand : r == Region.CYPRESS_SWAMP || r == Region.REED_MARSH ? mud : silt;
				return new Cover(s, s, 1, dirt);
			}
		}
		return soil(r, t, x, z, n, f, d, depth, g);
	}

	private Cover soil(Region r, Tile t, int x, int z, double n, double f, double d, int depth, Geology g) {
		double k = n + 0.35 * f;
		switch (r) {
			case BROADWOOD -> {
				return new Cover(k > 0.34 ? moss : k > -0.12 ? forest : k < -0.52 ? podzol : grass, k > -0.12 ? loam : dirt, depth, dirt);
			}
			case AMBERWOOD -> {
				return new Cover(k > 0.05 ? autumn : k > -0.18 ? forest : grass, loam, depth, dirt);
			}
			case ASPEN_GROVE -> {
				return new Cover(k > 0.12 ? golden : k < -0.5 ? moss : grass, dirt, depth, dirt);
			}
			case ROLLING_MEADOWS -> {
				return new Cover(k > 0.62 ? coarse : grass, dirt, depth, dirt);
			}
			case HEATHER_MOOR -> {
				return new Cover(k > 0.4 ? peat : k > 0.0 ? tundra : grass, k > 0.2 ? peat : dirt, depth, dirt);
			}
			case PINEWOOD -> {
				return new Cover(k > 0.0 ? needles : k < -0.45 ? moss : k < -0.3 ? podzol : grass, dirt, depth, coarse);
			}
			case CONIFER_FOREST -> {
				return new Cover(k > -0.05 ? moss : k > -0.4 ? needles : podzol, loam, depth, dirt);
			}
			case FROSTPINE -> {
				return new Cover(k > 0.25 ? snow : k > -0.1 ? needles : k > -0.4 ? tundra : grass, k > 0.25 ? snow : dirt, k > 0.25 ? 1 : depth, dirt);
			}
			case FROZEN_BARRENS -> {
				return new Cover(k > -0.1 ? snow : k > -0.35 ? tundra : k > -0.5 ? gravel : ice, k > -0.1 ? snow : dirt, 1, k > -0.5 ? dirt : ice);
			}
			case REED_MARSH -> {
				return new Cover(k > 0.42 ? mud : k > 0.1 ? moss : k < -0.5 ? peat : grass, k > 0.3 ? mud : peat, depth, clay);
			}
			case CYPRESS_SWAMP -> {
				return new Cover(k > 0.3 ? mud : k > -0.1 ? moss : k > -0.4 ? peat : grass, k > 0 ? mud : peat, depth, clay);
			}
			case OLIVE_COAST -> {
				return new Cover(k > 0.42 ? dryDirt : k > 0.12 ? steppe : k < -0.58 ? coarse : grass, dirt, depth, g == Geology.LIMESTONE ? paleScree : dirt);
			}
			case BLOSSOM_VALE -> {
				return new Cover(k > 0.22 ? blossom : k < -0.5 ? moss : grass, loam, depth, dirt);
			}
			case GOLDEN_STEPPE -> {
				return new Cover(k > 0.55 ? dryDirt : k > -0.25 ? steppe : k < -0.55 ? coarse : grass, dirt, depth, dirt);
			}
			case RAINFOREST -> {
				return new Cover(k > 0.35 ? moss : k > -0.35 ? jungle : k < -0.55 ? podzol : grass, loam, depth + 1, dirt);
			}
			case ALPINE_MEADOW -> {
				return new Cover(k > 0.5 ? scree : k > 0.22 ? tundra : grass, dirt, depth - 1, coarse);
			}
			case CRAGS -> {
				return k > 0.35 ? new Cover(tundra, dirt, 1, null) : k > -0.05 ? new Cover(scree, scree, 1, null) : new Cover(f > 0.2 ? lichenRock : null, null, 0, null);
			}
			case GLACIAL_PEAKS -> {
				return new Cover(snow, k < -0.45 ? ice : snow, depth, k < -0.2 ? ice : null);
			}
			case BEACH -> {
				return new Cover(sand, sand, depth + 1, sandstone);
			}
			case SHINGLE_SHORE -> {
				return new Cover(k > 0.35 ? sand : k > -0.35 ? riverGravel : gravel, gravel, depth, null);
			}
			case RIVER, FROZEN_RIVER -> {
				return new Cover(riverGravel, riverGravel, 1, dirt);
			}
			default -> {
				return new Cover(sand, sand, depth, sandstone);
			}
		}
	}

	private Cover canyon(float slope, double n, double f, int depth) {
		if (slope > 0.75 + 0.2 * f) {
			return new Cover(null, null, 0, null);
		}
		if (n > 0.3) {
			return new Cover(redSand, redSand, depth, null);
		}
		return n > -0.1 ? new Cover(coarse, dryDirt, 1, null) : n > -0.45 ? new Cover(crackedMud, dryDirt, 1, null) : new Cover(steppe, dryDirt, 1, null);
	}

	/** River, lake and sea floors. */
	private Cover bed(Tile t, Region r, int x, int z, double n, double f, int depth) {
		int water = t.water(x, z) - t.ground(x, z);
		double k = n + 0.3 * f;
		if (r.isOcean()) {
			boolean rocky = t.geology(x, z) == Geology.SLATE && water < 12;
			BlockState s = water < 14 ? rocky ? riverGravel : k > 0.45 ? gravel : sand : k > 0.35 ? clay : k > -0.2 ? gravel : r == Region.WARM_OCEAN ? sand : silt;
			return new Cover(s, s == clay ? clay : sand, depth, s == sand ? sandstone : null);
		}
		if (r == Region.CYPRESS_SWAMP || r == Region.REED_MARSH) {
			return new Cover(k > 0.3 ? clay : mud, mud, depth, clay);
		}
		if (t.rapids(x, z) > 0.06) {
			return new Cover(k > 0.35 ? null : riverGravel, riverGravel, 1, null);
		}
		BlockState s = k > 0.48 ? clay : k > 0.1 ? silt : k > -0.25 ? sand : riverGravel;
		return new Cover(s, s, 1, dirt);
	}

	// ------------------------------------------------------------------ roads

	private final BlockState asphalt = state("asphalt");
	private final BlockState asphaltWorn = state("asphalt_worn");
	private final BlockState asphaltMossy = state("asphalt_mossy");
	private final BlockState setts = state("cobble_setts");
	private final BlockState settsMossy = state("mossy_cobble_setts");
	private final BlockState trodden = state("trodden_path");
	private final BlockState rut = state("wheel_rut");
	private final BlockState gravelPath = state("gravel_path");
	private final BlockState yellowZ = state("asphalt_line_yellow[facing=north]");
	private final BlockState yellowX = state("asphalt_line_yellow[facing=east]");
	private final BlockState whiteZ = state("asphalt_line_white[facing=north]");
	private final BlockState whiteX = state("asphalt_line_white[facing=east]");
	private final BlockState concrete = state("concrete_stained");
	private final BlockState ashlar = state("mossy_limestone_ashlar");
	private final BlockState timber = Blocks.STRIPPED_SPRUCE_LOG.defaultBlockState();
	private final BlockState deck = Blocks.SPRUCE_PLANKS.defaultBlockState();

	private void road(ChunkAccess chunk, Tile t, int x, int z, int wx, int wz, BlockPos.MutableBlockPos p) {
		float edge = t.roadEdge(x, z);
		Roads.Road road = t.road(x, z);
		if (road == null || edge > 1.6F || t.site(x, z) > 0.97F) {
			return;
		}
		int ground = t.ground(x, z);
		int deckY = Math.round(t.roadY(x, z)) - 1;
		boolean bridge = ground - 1 < deckY - 1 || t.water(x, z) != Column.DRY;
		double wear = fine.at(wx / 9.0, wz / 9.0) + 0.6 * patch.at(wx / 40.0, wz / 40.0);
		float lateral = t.roadLateral(x, z);
		if (bridge) {
			if (edge > 0.6F) {
				return;
			}
			bridge(chunk, t, road, x, z, wx, wz, deckY, lateral, edge, wear, p);
			return;
		}
		int y = ground - 1;
		boolean alongX = Math.abs(t.roadDirX(x, z)) > Math.abs(t.roadDirZ(x, z));
		BlockState s = switch (road.surface) {
			case ASPHALT -> {
				if (edge > 0) {
					yield edge < 0.9F && wear > -0.4 ? gravel : null;
				}
				boolean line = Math.abs(lateral) < 0.5F && Math.floorMod((int) t.roadAlong(x, z), 9) < 5;
				boolean side = edge > -1.05F && edge < -0.05F;
				if (line && wear < 0.5) {
					yield alongX ? yellowX : yellowZ;
				}
				if (side && wear < 0.15) {
					yield alongX ? whiteX : whiteZ;
				}
				yield wear > 0.75 ? grass : wear > 0.42 ? asphaltMossy : wear > 0 ? asphaltWorn : asphalt;
			}
			case COBBLE -> edge > 0 ? edge < 0.8F && wear > 0.2 ? gravelPath : null : wear > 0.25 ? settsMossy : wear < -0.7 ? gravelPath : setts;
			case DIRT -> {
				if (edge > 0.2F) {
					yield null;
				}
				float a = Math.abs(lateral);
				yield a > 0.55F && a < 1.55F ? rut : a <= 0.55F ? wear > 0.1 ? null : trodden : wear > 0.3 ? null : wear > -0.2 ? trodden : gravelPath;
			}
		};
		if (s != null) {
			chunk.setBlockState(p.set(wx, y, wz), s);
			if (s != grass && s != gravel) {
				chunk.setBlockState(p.set(wx, y - 1, wz), road.surface == Roads.Surface.DIRT ? dirt : gravel);
			}
		}
	}

	private void bridge(ChunkAccess chunk, Tile t, Roads.Road road, int x, int z, int wx, int wz, int y, float lateral, float edge, double wear, BlockPos.MutableBlockPos p) {
		int ground = t.ground(x, z);
		int along = Math.floorMod((int) Math.floor(t.roadAlong(x, z)), 14);
		boolean rim = edge > -1.1F;
		switch (road.surface) {
			case ASPHALT -> {
				put(chunk, p, wx, y, wz, rim ? concrete : wear > 0.4 ? asphaltMossy : asphaltWorn);
				put(chunk, p, wx, y - 1, wz, concrete);
				if (rim || Math.abs(lateral) < 0.6F) {
					put(chunk, p, wx, y - 2, wz, concrete);
				}
				if (along < 3) {
					pier(chunk, p, wx, wz, ground, y - 2, concrete);
				}
			}
			case COBBLE -> {
				put(chunk, p, wx, y, wz, rim ? ashlar : wear > 0.2 ? settsMossy : setts);
				// Shallow masonry arches between the piers.
				double u = (along - 1) / 12.0;
				int soffit = along < 2 ? Integer.MAX_VALUE : (int) Math.round(1 + 4.5 * Math.pow(Math.abs(2 * u - 1), 2.4));
				if (soffit == Integer.MAX_VALUE) {
					pier(chunk, p, wx, wz, ground, y, ashlar);
				} else {
					for (int i = 1; i <= soffit && y - i >= ground; i++) {
						put(chunk, p, wx, y - i, wz, ashlar);
					}
				}
			}
			case DIRT -> {
				put(chunk, p, wx, y, wz, deck);
				if (rim) {
					boolean alongX = Math.abs(t.roadDirX(x, z)) > Math.abs(t.roadDirZ(x, z));
					put(chunk, p, wx, y - 1, wz, timber.setValue(net.minecraft.world.level.block.RotatedPillarBlock.AXIS, alongX ? net.minecraft.core.Direction.Axis.X : net.minecraft.core.Direction.Axis.Z));
					if (along % 5 == 0) {
						pier(chunk, p, wx, wz, ground, y - 1, timber);
					}
				}
			}
		}
	}

	private static void pier(ChunkAccess chunk, BlockPos.MutableBlockPos p, int x, int z, int from, int to, BlockState s) {
		for (int y = from - 2; y < to; y++) {
			put(chunk, p, x, y, z, s);
		}
	}

	private static void put(ChunkAccess chunk, BlockPos.MutableBlockPos p, int x, int y, int z, BlockState s) {
		chunk.setBlockState(p.set(x, y, z), s);
	}
}
