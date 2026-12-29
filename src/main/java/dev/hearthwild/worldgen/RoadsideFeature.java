package dev.hearthwild.worldgen;

import static dev.hearthwild.block.HwBlocks.state;

import dev.hearthwild.block.LampBlock;
import dev.hearthwild.landscape.Column;
import dev.hearthwild.landscape.Hash;
import dev.hearthwild.landscape.Landscape;
import dev.hearthwild.landscape.Roads;
import dev.hearthwild.landscape.Tile;
import net.minecraft.core.Direction;
import net.minecraft.world.level.block.HorizontalDirectionalBlock;
import net.minecraft.world.level.block.PipeBlock;
import net.minecraft.world.level.block.state.BlockState;

/** Everything that belongs to a road: bridge parapets, lamps, signs, milestones, kerbside clutter and fences. */
final class RoadsideFeature extends ChunkFeature {
	private final BlockState steelRail = state("steel_railing");
	private final BlockState timberRail = state("wooden_railing");
	private final BlockState balustrade = state("stone_balustrade");
	private final BlockState splitRail = state("split_rail_fence");

	@Override
	void generate(Canvas canvas, Landscape land, Tile tile) {
		if (!tile.hasRoad) {
			return;
		}
		for (int z = 0; z < 16; z++) {
			for (int x = 0; x < 16; x++) {
				float edge = tile.roadEdge(x, z);
				Roads.Road road = tile.road(x, z);
				if (road == null || edge > 3.5F || edge < -1.2F || tile.site(x, z) > 0.95F) {
					continue;
				}
				int wx = (tile.chunkX << 4) + x;
				int wz = (tile.chunkZ << 4) + z;
				if (parapet(tile, x, z)) {
					BlockState rail = switch (road.surface) {
						case ASPHALT -> steelRail;
						case COBBLE -> balustrade;
						case DIRT -> timberRail;
					};
					canvas.set(wx, deck(tile, x, z) + 1, wz, connect(tile, x, z, rail));
					continue;
				}
				if (bridge(tile, x, z) || edge < 0.4F) {
					continue;
				}
				furniture(canvas, land, tile, road, x, z, wx, wz, edge);
			}
		}
	}

	private static int deck(Tile t, int x, int z) {
		return Math.round(t.roadY(x, z)) - 1;
	}

	/** Matches SurfacePainter's decision to build a bridge deck. */
	private static boolean bridge(Tile t, int x, int z) {
		return t.road(x, z) != null && t.roadEdge(x, z) <= 0.6F && t.site(x, z) <= 0.97F && (t.ground(x, z) - 1 < deck(t, x, z) - 1 || t.water(x, z) != Column.DRY);
	}

	private static boolean parapet(Tile t, int x, int z) {
		if (x < -1 || z < -1 || x > 16 || z > 16 || !bridge(t, x, z)) {
			return false;
		}
		// The outermost deck cells: at least one neighbour is off the deck, on the side away from the centre line.
		return t.roadEdge(x, z) > -0.35F;
	}

	private static BlockState connect(Tile t, int x, int z, BlockState s) {
		for (Direction d : Direction.Plane.HORIZONTAL) {
			boolean joined = parapet(t, x + d.getStepX(), z + d.getStepZ()) && Math.abs(deck(t, x + d.getStepX(), z + d.getStepZ()) - deck(t, x, z)) <= 0;
			s = s.setValue(PipeBlock.PROPERTY_BY_DIRECTION.get(d), joined);
		}
		return s;
	}

	/** True for exactly one column per interval, at a given offset from the kerb. */
	private static boolean station(Tile t, int x, int z, double period, double phase, double offset) {
		return at(t, x, z, period, phase, offset) && !at(t, x - 1, z, period, phase, offset) && !at(t, x, z - 1, period, phase, offset);
	}

	private static boolean at(Tile t, int x, int z, double period, double phase, double offset) {
		double a = t.roadAlong(x, z) + phase;
		a -= Math.floor(a / period) * period;
		return a < 1.2 && t.roadEdge(x, z) >= offset && t.roadEdge(x, z) < offset + 1.05;
	}

	/** Horizontal direction from this column towards the road. */
	private static Direction towards(Tile t, int x, int z) {
		double px = -t.roadDirZ(x, z), pz = t.roadDirX(x, z);
		if (t.roadLateral(x, z) > 0) {
			px = -px;
			pz = -pz;
		}
		return Direction.getApproximateNearest(px, 0, pz);
	}

	private void furniture(Canvas c, Landscape land, Tile t, Roads.Road road, int x, int z, int wx, int wz, float edge) {
		int y = c.floor(wx, wz);
		if (!c.empty(wx, y, wz) || t.water(x, z) != Column.DRY) {
			return;
		}
		boolean right = t.roadLateral(x, z) > 0;
		long section = Hash.of(road.seed + (right ? 5 : 9), (int) Math.floor(t.roadAlong(x, z) / 60), 3);
		double u = Hash.unit(section);
		Direction in = towards(t, x, z);
		double detail = land.settings.detailDensity();
		switch (road.surface) {
			case ASPHALT -> {
				if (station(t, x, z, 44, right ? 0 : 22, 0.7)) {
					lamp(c, wx, y, wz, in, Hash.unit(land.seed + 3, wx, wz));
				} else if (station(t, x, z, 180, right ? 30 : 120, 0.6)) {
					sign(c, wx, y, wz, in, Hash.unit(land.seed + 4, wx, wz));
				} else if (u < 0.10 * detail && edge < 1.6F && Hash.unit(land.seed + 5, wx, wz) < 0.05) {
					String id = Hash.unit(land.seed + 6, wx, wz) < 0.5 ? "traffic_cone" : Hash.unit(land.seed + 6, wx, wz) < 0.75 ? "road_barrier" : "old_tyre";
					c.plant(wx, y, wz, facing(id, in));
				} else if (u > 0.55 && at(t, x, z, 1, 0, 1.6) && t.slope(x, z) > 0.55F) {
					c.plant(wx, y, wz, connectLine(t, x, z, state("steel_railing"), 1.6));
				}
			}
			case COBBLE -> {
				if (station(t, x, z, 96, right ? 0 : 48, 0.6)) {
					if (u < 0.45) {
						lanternPost(c, wx, y, wz, in);
					} else {
						c.plant(wx, y, wz, facing("milestone", in));
					}
				} else if (u > 0.7 && at(t, x, z, 1, 0, 1.4) && Hash.unit(land.seed + 5, wx, wz) > 0.08) {
					c.plant(wx, y, wz, state("drystone_wall[up=true]"));
				}
			}
			case DIRT -> {
				if (station(t, x, z, 230, right ? 0 : 110, 0.6)) {
					c.set(wx, y, wz, facing("sign_post", in));
				} else if (u > 0.72 && at(t, x, z, 1, 0, 1.3) && Hash.unit(land.seed + 5, wx, wz) > 0.1) {
					c.plant(wx, y, wz, connectLine(t, x, z, splitRail, 1.3));
				}
			}
		}
	}

	private static BlockState connectLine(Tile t, int x, int z, BlockState s, double offset) {
		for (Direction d : Direction.Plane.HORIZONTAL) {
			int nx = x + d.getStepX(), nz = z + d.getStepZ();
			boolean joined = at(t, nx, nz, 1, 0, offset) && t.ground(nx, nz) == t.ground(x, z) && Math.signum(t.roadLateral(nx, nz)) == Math.signum(t.roadLateral(x, z));
			s = s.setValue(PipeBlock.PROPERTY_BY_DIRECTION.get(d), joined);
		}
		return s;
	}

	static BlockState facing(String id, Direction d) {
		return state(id).setValue(HorizontalDirectionalBlock.FACING, d);
	}

	/** A tall highway lamp whose arm reaches over the carriageway. A third of them no longer work. */
	private static void lamp(Canvas c, int x, int y, int z, Direction in, double luck) {
		if (luck < 0.12) {
			return;
		}
		c.set(x, y, z, facing("highway_lamp_base", in));
		int h = luck < 0.2 ? 2 : 6;
		for (int i = 1; i < h; i++) {
			c.set(x, y + i, z, facing("highway_lamp_post", in));
		}
		if (h == 6) {
			c.set(x, y + 6, z, facing("highway_lamp_head", in).setValue(LampBlock.LIT, luck > 0.45));
		}
	}

	private static void lanternPost(Canvas c, int x, int y, int z, Direction in) {
		c.set(x, y, z, facing("street_lamp_base", in));
		c.set(x, y + 1, z, facing("street_lamp_post", in));
		c.set(x, y + 2, z, facing("street_lamp_post", in));
		c.set(x, y + 3, z, facing("street_lantern", in));
	}

	private static void sign(Canvas c, int x, int y, int z, Direction in, double u) {
		String id = u < 0.4 ? "road_sign_speed" : u < 0.8 ? "road_sign_warning" : "road_sign_no_entry";
		Direction face = in.getClockWise();
		c.set(x, y, z, facing("road_post", face));
		c.set(x, y + 1, z, facing(id, face));
	}
}
