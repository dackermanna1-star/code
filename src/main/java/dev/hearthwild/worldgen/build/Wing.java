package dev.hearthwild.worldgen.build;

import dev.hearthwild.landscape.Rng;
import net.minecraft.core.Direction;
import net.minecraft.world.level.block.PipeBlock;
import net.minecraft.world.level.block.state.BlockState;

/**
 * A multi-storey block with a central corridor and rooms on both sides: the common skeleton of hospitals, schools,
 * barracks and housing. The frame's x axis runs along the corridor. Each storey is five blocks from floor to floor:
 * three of headroom, a ceiling and a slab.
 */
final class Wing {
	static final int RISE = 5;

	/** A room whose place does not vary: stairs and lifts must line up on every storey. */
	private record Fixed(boolean front, int x, String type, int from, int to) {
	}

	/** Chooses what the next room is. {@code left} is the length still free on this side. */
	interface Programme {
		String room(int storey, boolean front, int x, int left);
	}

	final Draft d;
	final Look look;
	final Rng rng;
	final int storeys;
	final int cellars;
	final Programme programme;
	/** Inner faces of the corridor. */
	final int c0, c1;
	private final java.util.List<Fixed> fixed = new java.util.ArrayList<>();
	/** Corridor continues through the end wall to a neighbouring block. */
	boolean openWest, openEast;
	boolean roofAccess = true;

	Wing(Draft d, Look look, int storeys, int cellars, Programme programme) {
		this.d = d;
		this.look = look;
		this.rng = d.rng;
		this.storeys = storeys;
		this.cellars = cellars;
		this.programme = programme;
		this.c0 = (d.d - 3) / 2;
		this.c1 = c0 + 2;
	}

	/** Puts a room at the same place on all storeys. */
	Wing fix(boolean front, int x, String type) {
		return fix(front, x, type, -99, 99);
	}

	Wing fix(boolean front, int x, String type, int from, int to) {
		fixed.add(new Fixed(front, x, type, from, to));
		return this;
	}

	/** Interior size of a room type along the corridor. */
	static int width(String type) {
		return switch (type) {
			case "stairs" -> 4;
			case "lift" -> 3;
			case "store", "isolation", "darkroom" -> 3;
			case "toilets", "nurse", "office", "showers", "archive" -> 5;
			case "flat" -> 10;
			case "ward", "classroom", "dormitory", "canteen", "library", "science", "openoffice", "gym" -> 9;
			case "lobby" -> 9;
			default -> 7;
		};
	}

	void build() {
		int top = storeys * RISE;
		int low = -cellars * RISE;
		int w = d.w, dp = d.d;
		// Solid floors, then clear storeys, then partitions and rooms.
		d.fill(0, low - 1, 0, w - 1, low - 1, dp - 1, Look.CONCRETE);
		if (cellars == 0) {
			d.foot(0, 0, w - 1, dp - 1, Look.CONCRETE);
		}
		for (int s = -cellars; s < storeys; s++) {
			int y = s * RISE;
			d.walls(0, y, 0, w - 1, y + 4, dp - 1, s < 0 ? Look.CONCRETE : look.wall());
			d.clear(1, y, 1, w - 2, y + 2, dp - 2);
			d.fill(1, y + 3, 1, w - 2, y + 3, dp - 2, s < 0 ? Look.CONCRETE : look.ceiling());
			d.fill(1, y + 4, 1, w - 2, y + 4, dp - 2, Look.CONCRETE);
			d.fill(1, y - 1, 1, w - 2, y - 1, dp - 2, s < 0 ? "concrete_raw*3|concrete_stained*2|concrete_cracked" : look.room());
			if (s >= 0) {
				facade(y);
			}
		}
		if (storeys > 0) {
			roof(top);
		}
		// All slabs exist before the first stairwell is cut through them.
		for (int s = -cellars; s < storeys; s++) {
			int y = s * RISE;
			corridor(s, y);
			side(s, y, true);
			side(s, y, false);
			dress(s, y);
		}
		if (storeys > 0) {
			rooftop(top);
		}
	}

	private void facade(int y) {
		Mat pier = Draft.mat(look.pier()), band = Draft.mat(look.band()), glass = Draft.mat(look.window());
		int w = d.w, dp = d.d;
		for (int side = 0; side < 4; side++) {
			int n = side < 2 ? w : dp;
			int bays = Math.max(1, Math.round((n - 1) / (float) look.period()));
			for (int i = 0; i < n; i++) {
				int x = side < 2 ? i : side == 2 ? 0 : w - 1, z = side == 0 ? 0 : side == 1 ? dp - 1 : i;
				int bay = Math.min(bays - 1, i * bays / Math.max(1, n - 1));
				boolean column = i == Math.round(bay * (n - 1) / (float) bays) || i == n - 1;
				for (int h = 0; h < 5; h++) {
					if (column) {
						d.set(x, y + h, z, pier);
					} else if (h == 4) {
						d.set(x, y + h, z, band);
					} else if (side < 2 && h >= look.sill() && h < look.sill() + look.tall()) {
						d.set(x, y + h, z, glass);
					}
				}
			}
		}
	}

	private void corridor(int s, int y) {
		int w = d.w;
		partition(1, c0 - 1, w - 2, c0 - 1, y);
		partition(1, c1 + 1, w - 2, c1 + 1, y);
		d.fill(1, y - 1, c0, w - 2, y - 1, c1, s < 0 ? "concrete_stained*2|concrete_raw" : look.hall());
		d.room("corridor", 1, c0, w - 2, c1, y, 3);
		// Services run exposed along one side of the ceiling.
		BlockState pipe = pipe(s < 0 ? "rusted_pipe" : rng.pick("steel_pipe", "lagged_pipe", "cable_bundle"), Draft.E, Draft.W);
		for (int x = 1; x < w - 1; x++) {
			d.set(x, y + 2, c0, pipe);
		}
		for (int x = 4; x < w - 2; x += 6) {
			String l = rng.chance(0.42) ? "fluorescent_light" : rng.chance(0.5) ? "dead_fluorescent_light" : "hanging_fluorescent_light";
			d.hang(x, y + 2, (c0 + c1) / 2, Draft.face(l, Draft.E));
		}
		int mz = (c0 + c1) / 2;
		for (int e = 0; e < 2; e++) {
			int x = e == 0 ? 0 : w - 1;
			boolean open = e == 0 ? openWest : openEast;
			Direction out = e == 0 ? Draft.W : Draft.E;
			if (open) {
				d.gap(x, y, mz, out);
				d.set(x, y + 2, mz, look.upper());
			} else if (s == 0) {
				d.worn(x, y, mz, "steel_door", out);
				d.mount(x == 0 ? 1 : w - 2, y + 2, mz, "exit_sign", out.getOpposite());
			} else if (s > 0) {
				d.set(x, y + 1, mz, look.window());
				d.set(x, y + 1, mz - 1, look.window());
				d.set(x, y + 1, mz + 1, look.window());
			}
		}
	}

	/** Furniture goes in last, once every door along the corridor is known. */
	private void dress(int s, int y) {
		int w = d.w;
		Room r = new Room(d, "corridor", 1, c0, w - 2, c1, y, 3);
		r.along(rng.pick("dead_potted_plant", "waste_bin", "water_cooler"), 1 + w / 24);
		r.along("radiator", w / 16);
		r.mount("fire_extinguisher", 1 + w / 30);
		r.mount("notice_board", 1);
	}

	static BlockState pipe(String id, Direction... to) {
		BlockState p = Draft.s(id);
		for (Direction q : to) {
			p = p.setValue(PipeBlock.PROPERTY_BY_DIRECTION.get(q), true);
		}
		return p;
	}

	void partition(int x0, int z0, int x1, int z1, int y) {
		d.fill(x0, y, z0, x1, y, z1, y < 0 ? Look.CONCRETE : look.lower());
		d.fill(x0, y + 1, z0, x1, y + 1, z1, y < 0 ? Look.CONCRETE : look.dado());
		d.fill(x0, y + 2, z0, x1, y + 2, z1, y < 0 ? Look.CONCRETE : look.upper());
		d.fill(x0, y + 3, z0, x1, y + 3, z1, Look.CONCRETE);
	}

	private void side(int s, int y, boolean front) {
		// Interior depth range of this side, and the partition towards the corridor.
		int za = front ? 1 : c1 + 2, zb = front ? c0 - 2 : d.d - 2;
		int door = front ? c0 - 1 : c1 + 1;
		Direction in = front ? Draft.S : Draft.N;
		int x = 1;
		int end = d.w - 2;
		while (x <= end) {
			int left = end - x + 1;
			String type = null;
			for (Fixed f : fixed) {
				if (f.front == front && s >= f.from && s <= f.to) {
					if (f.x == x) {
						type = f.type;
					} else if (f.x > x) {
						left = Math.min(left, f.x - 1 - x);
					}
				}
			}
			boolean stairsHere = "stairs".equals(type);
			boolean set = type != null;
			if (!set) {
				type = programme.room(s, front, x, left);
			}
			int rw = width(type);
			if (rw > left || !set && left - rw - 1 < 3) {
				rw = left;
			}
			if (rw < 1) {
				x++;
				continue;
			}
			int xe = x + rw - 1;
			if (xe < end) {
				partition(xe + 1, za, xe + 1, zb, y);
			}
			if (stairsHere) {
				stairs(s, y, x, front);
			} else if (type.equals("lift") && rw >= 3) {
				lift(s, y, x, xe, za, zb, door, in);
			} else {
				Room r = d.room(type, x, za, xe, zb, y, 3);
				if (type.equals("lobby")) {
					d.clear(x, y, door, xe, y + 2, door);
					d.fill(x, y - 1, za, xe, y - 1, zb, look.hall());
					entrance(x, xe, y, front);
				} else {
					int dx = x + (rw > 4 ? 1 + rng.below(rw - 2) : rw / 2);
					d.worn(dx, y, door, look.door(), in);
					if (rw >= 8 && rng.chance(0.4)) {
						int d2 = dx > x + rw / 2 ? x + 1 : xe - 1;
						d.worn(d2, y, door, look.door(), in);
					}
				}
				Fitout.fit(r, s, front, look);
			}
			x = xe + 2;
		}
	}

	private void entrance(int x0, int x1, int y, boolean front) {
		int z = front ? 0 : d.d - 1;
		int m = (x0 + x1) / 2;
		Direction out = front ? Draft.N : Draft.S;
		for (int k = -2; k <= 2; k++) {
			for (int h = 0; h < 3; h++) {
				d.set(m + k, y + h, z, Math.abs(k) == 2 || h == 2 ? "curtain_wall_glass_pane" : "air");
			}
		}
		d.door(m - 1, y, z, "glazed_door", out, rng.chance(0.5), true);
		d.gap(m, y, z, out);
		d.door(m + 1, y, z, "glazed_door", out, rng.chance(0.5), false);
		// Canopy on steel posts.
		int a = front ? -3 : d.d, b = front ? -1 : d.d + 2;
		d.fill(m - 4, y + 3, a, m + 4, y + 3, b, "concrete_formed_slab[type=bottom]");
		for (int px : new int[] {m - 4, m + 4}) {
			int pz = front ? a : b;
			for (int h = 0; h < 3; h++) {
				d.set(px, y + h, pz, "steel_post");
			}
			d.set(px, y - 1, pz, "concrete_raw");
		}
		d.fill(m - 4, y - 1, a, m + 4, y - 1, b, "paving_slabs*3|cracked_paving_slabs*2");
	}

	/** Dog-leg stairs: three steps up, a landing, two steps back. */
	private void stairs(int s, int y, int x, boolean front) {
		int za = front ? c0 - 2 : c1 + 2;
		int depth = front ? c0 - 2 : d.d - 2 - (c1 + 2) + 1;
		int dir = front ? -1 : 1;
		Direction up = front ? Draft.N : Draft.S;
		int door = front ? c0 - 1 : c1 + 1;
		d.worn(x + 1, y, door, "steel_door", up);
		boolean more = s < storeys - 1 || roofAccess;
		if (!more) {
			return;
		}
		dogleg(d, x, y, za, dir, depth);
		// Shaft walls carry on past the ceilings.
		int zz = front ? 1 : c1 + 2, zy = front ? c0 - 2 : d.d - 2;
		d.fill(x - 1, y + 3, zz, x - 1, y + 4, zy, Look.CONCRETE);
		if (x + 4 < d.w - 1) {
			d.fill(x + 4, y + 3, zz, x + 4, y + 4, zy, Look.CONCRETE);
		}
		d.mount(x, y + 1, za, rng.chance(0.5) ? "fire_extinguisher" : "electrical_panel", Draft.E);
		if (s == storeys - 1) {
			// Stair head on the roof.
			int ry = y + RISE;
			int a = Math.min(za, za + dir * (depth - 1)), b = Math.max(za, za + dir * (depth - 1));
			d.walls(x - 1, ry, a - 1, x + 4, ry + 3, b + 1, look.wall());
			d.clear(x, ry, a, x + 3, ry + 2, b);
			d.fill(x - 1, ry + 3, a - 1, x + 4, ry + 3, b + 1, "tar_roofing");
			d.worn(x + 1, ry, za - dir, "steel_door", up);
			d.set(x + 1, ry + 1, za - dir * 2, Draft.AIR);
		}
	}

	/** One storey of stairs in a well four wide: from a row at {@code za} away in direction {@code dir}, and back. */
	static void dogleg(Draft d, int x, int y, int za, int dir, int depth) {
		Direction up = dir < 0 ? Draft.N : Draft.S;
		String st = "concrete_raw_stairs";
		// Shaft through the ceiling and the slab above.
		for (int i = 0; i < 4; i++) {
			for (int k = 0; k < depth; k++) {
				int z = za + dir * k;
				d.plan.keep(d.wx(x + i, z), d.wz(x + i, z));
				boolean floorAbove = k == 0 || k == 1 && i > 1;
				for (int h = 0; h < 5; h++) {
					d.set(x + i, y + h, z, h == 4 && floorAbove ? Draft.s("concrete_raw") : h == 3 && floorAbove ? Draft.s("concrete_stained") : Draft.AIR);
					if (h < 3 || !floorAbove) {
						d.reserve(x + i, y + h, z);
					}
				}
			}
		}
		for (int i = 0; i < 2; i++) {
			for (int k = 0; k < 3; k++) {
				int z = za + dir * (1 + k);
				d.set(x + i, y + k, z, Draft.stair(st, up));
				if (k > 0) {
					d.fill(x + i, y, z, x + i, y + k - 1, z, "concrete_raw*3|concrete_stained");
				}
			}
			for (int k = 0; k < 2; k++) {
				d.set(x + 2 + i, y + 3 + k, za + dir * (3 - k), Draft.stair(st, up.getOpposite()));
				d.set(x + 2 + i, y + 2 + k, za + dir * (3 - k), Draft.stairTop(st, up));
			}
		}
		for (int i = 0; i < 4; i++) {
			for (int k = 4; k < depth; k++) {
				d.set(x + i, y + 2, za + dir * k, "concrete_raw");
			}
		}
	}

	private void lift(int s, int y, int x, int xe, int za, int zb, int door, Direction in) {
		d.walls(x, y - 1, za, xe, y + 4, zb, Look.CONCRETE);
		int m = (x + xe) / 2;
		// Shafts are a three by three well next to the corridor.
		int z0 = in == Draft.S ? zb - 3 : za + 1;
		d.fill(x, y, za, xe, y + 4, zb, Look.CONCRETE);
		d.clear(m - 1 < x ? x : m - 1, s == -cellars ? y : y - 1, z0, m + 1 > xe ? xe : m + 1, y + 4, z0 + 2);
		int dz = in == Draft.S ? zb : za;
		d.set(m, y, dz, Draft.AIR);
		d.set(m, y + 1, dz, Draft.AIR);
		if (rng.chance(0.55)) {
			d.door(m, y, door, "blast_door", in, rng.chance(0.25), false);
		} else {
			d.gap(m, y, door, in);
			d.set(m, y, dz, "road_barrier", in.getOpposite());
		}
		d.set(m, y + 2, z0 + 1, "iron_chain");
		d.set(m, y + 3, z0 + 1, "iron_chain");
		d.set(m, y + 4, z0 + 1, "iron_chain");
		if (s == liftCar(x)) {
			d.fill(m - 1, y - 1, z0, m + 1, y - 1, z0 + 2, "tread_plate");
			d.fill(m - 1, y + 3, z0, m + 1, y + 3, z0 + 2, "steel_plate");
			d.set(m, y + 2, z0 + 1, "fluorescent_light");
			d.set(m - 1, y, z0 + 1, "floor_dust");
			d.set(m, y, dz, Draft.AIR);
		}
	}

	private int liftCar(int x) {
		return Math.floorMod(x * 7 + d.w, storeys + cellars) - cellars;
	}

	private void roof(int top) {
		int w = d.w, dp = d.d;
		d.fill(1, top - 1, 1, w - 2, top - 1, dp - 2, "tar_roofing");
		d.walls(0, top, 0, w - 1, top, dp - 1, look.band());
		Mat cap = Draft.mat(look.cap());
		d.walls(0, top + 1, 0, w - 1, top + 1, dp - 1, cap);
		d.clear(1, top, 1, w - 2, top, dp - 2);
	}

	private void rooftop(int top) {
		int w = d.w, dp = d.d;
		for (int i = 0; i < w * dp / 90; i++) {
			int x = 2 + rng.below(w - 4), z = 2 + rng.below(dp - 4);
			d.put(x, top, z, "ac_unit", Draft.SIDES[rng.below(4)]);
			if (d.open(x, top, z) && d.solid(x, top - 1, z)) {
				d.set(x, top, z, rng.pick("ac_unit", "exhaust_fan", "ac_unit", "steel_drum"), Draft.SIDES[rng.below(4)]);
			}
		}
		int tx = w / 3 + rng.below(6), tz = dp - 5;
		if (w > 20 && d.air(tx, top, tz) && d.air(tx + 2, top, tz) && d.air(tx, top, tz + 2) && d.air(tx + 2, top, tz + 2)) {
			tank(tx, top, tz);
		}
	}

	private void tank(int x, int y, int z) {
		for (int[] c : new int[][] {{0, 0}, {2, 0}, {0, 2}, {2, 2}}) {
			d.set(x + c[0], y, z + c[1], "steel_post");
			d.set(x + c[0], y + 1, z + c[1], "steel_post");
		}
		d.fill(x, y + 2, z, x + 2, y + 4, z + 2, "rusted_plate*3|steel_plate_small*2");
		d.fill(x, y + 5, z, x + 2, y + 5, z + 2, "rusted_plate_slab");
	}
}
