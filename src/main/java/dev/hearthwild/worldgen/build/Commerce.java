package dev.hearthwild.worldgen.build;

import dev.hearthwild.landscape.Region;
import dev.hearthwild.landscape.Rng;
import net.minecraft.core.Direction;

/** Office tower and shopping centre. */
final class Commerce {
	private static final String SLAB = "concrete_raw*4|concrete_stained*3|concrete_cracked";

	private Commerce() {
	}

	// ------------------------------------------------------------------ office tower

	private static final int T = 33;
	private static final int RISE = Wing.RISE;

	static void tower(Draft lot, Region region) {
		Rng rng = lot.rng;
		Grounds g = new Grounds(lot, region);
		Look look = Look.office();
		int x0 = (lot.w - T) / 2, z0 = 26;
		Draft d = lot.sub(x0, 0, z0, T, T, 0);
		int storeys = rng.range(15, 19);
		// The crown has failed: upper floors are eaten away towards one corner.
		int cut = storeys - rng.range(3, 5);
		int cornerX = rng.chance(0.5) ? 0 : T - 1, cornerZ = rng.chance(0.5) ? 0 : T - 1;
		d.foot(0, 0, T - 1, T - 1, SLAB);
		d.fill(0, -1, 0, T - 1, -1, T - 1, look.hall());
		cellar(d, look);
		for (int s = 0; s < storeys; s++) {
			shell(d, s * RISE, s, look, s == storeys - 1);
		}
		String tenant = rng.pick("insurance", "shipping", "press");
		for (int s = 0; s < storeys; s++) {
			storey(d, s, storeys, look, tenant);
		}
		crown(d, storeys * RISE);
		ruinCrown(d, cut * RISE, storeys * RISE + 8, cornerX, cornerZ);
		entrance(d);
		plaza(lot, g, x0, z0, region);
		lot.journal(x0 + 7, 0, z0 + 4, Draft.N, Journal.of("Visitor Book, 1st Floor", "Front Desk",
			"9:02 Mr Hale, for the 14th.\n9:40 Window cleaners, two.\n11:15 Lady with a birdcage, no name given, for the 14th.",
			"11:50 Three gentlemen for the 14th.\n12:30 Children, eleven, for the 14th. They said they were expected.",
			"17:00 Nobody has come down.\n\n(The lift panel only goes to 13.)"));
	}

	private static void shell(Draft d, int y, int s, Look look, boolean last) {
		int e = T - 1;
		if (s > 0) {
			d.fill(1, y - 1, 1, e - 1, y - 1, e - 1, look.room());
		}
		d.clear(1, y, 1, e - 1, y + 3, e - 1);
		d.fill(1, y + 3, 1, e - 1, y + 3, e - 1, look.ceiling());
		d.fill(1, y + 4, 1, e - 1, y + 4, e - 1, last ? "tar_roofing" : SLAB);
		Mat glass = Draft.mat(s == 0 ? "curtain_wall_glass" : "curtain_wall_glass*7|grimy_curtain_wall*3");
		for (int i = 0; i <= e; i++) {
			boolean pier = i % 8 == 0;
			for (int side = 0; side < 4; side++) {
				int x = side == 0 || side == 1 ? i : side == 2 ? 0 : e, z = side == 0 ? 0 : side == 1 ? e : i;
				for (int h = 0; h < 5; h++) {
					if (pier) {
						d.set(x, y + h, z, look.pier());
					} else if (h == 4) {
						d.set(x, y + h, z, look.band());
					} else {
						d.set(x, y + h, z, glass);
					}
				}
			}
		}
		// Slender fins on the outside of every pier.
		for (int i = 8; i < e; i += 8) {
			d.fill(i, y, -1, i, y + 4, -1, "steel_plate_small");
			d.fill(i, y, T, i, y + 4, T, "steel_plate_small");
			d.fill(-1, y, i, -1, y + 4, i, "steel_plate_small");
			d.fill(T, y, i, T, y + 4, i, "steel_plate_small");
		}
	}

	private static void core(Draft d, int s, int storeys, int y, Look look) {
		d.fill(11, y, 11, 21, y + 2, 21, SLAB);
		if (s == 0) {
			d.walls(11, y, 11, 21, y + 2, 21, "marble_green");
		}
		// Stair well.
		d.clear(12, y, 12, 15, y + 2, 17);
		d.worn(13, y, 11, "steel_door", Draft.N);
		if (s < storeys) {
			Wing.dogleg(d, 12, y, 12, 1, 6);
		}
		d.mount(12, y + 1, 12, s % 2 == 0 ? "fire_extinguisher" : "electrical_panel", Draft.E);
		d.mount(13, y + 2, 10, "exit_sign", Draft.N);
		// Two lift shafts back to back.
		for (int k = 0; k < 2; k++) {
			int z = k == 0 ? 12 : 18;
			d.clear(17, y - 1, z, 19, y + 4, z + 2);
			for (int h = -1; h < 5; h++) {
				d.set(18, y + h, z + 1, "iron_chain");
			}
			int dz = k == 0 ? 11 : 21;
			Direction out = k == 0 ? Draft.N : Draft.S;
			if (d.rng.chance(0.6)) {
				d.door(18, y, dz, "blast_door", out, d.rng.chance(0.3), false);
			} else {
				d.gap(18, y, dz, out);
				d.set(18, y, z + (k == 0 ? 0 : 2), "steel_railing");
			}
			if (Math.floorMod(s * 5 + k * 3, storeys + 2) == 1) {
				d.fill(17, y - 1, z, 19, y - 1, z + 2, "tread_plate");
				d.fill(17, y + 3, z, 19, y + 3, z + 2, "steel_plate");
				d.set(18, y + 2, z + 1, "fluorescent_light");
				d.clear(17, y, z, 19, y + 1, z + 2);
			}
		}
		// Riser cupboard with cables and ducts.
		d.clear(12, y, 19, 14, y + 2, 20);
		d.worn(13, y, 21, "steel_door", Draft.S);
		for (int h = 0; h < 3; h++) {
			d.set(12, y + h, 20, Wing.pipe("cable_bundle", Direction.UP, Direction.DOWN));
			d.set(14, y + h, 20, Wing.pipe("large_steel_pipe", Direction.UP, Direction.DOWN));
		}
	}

	private static void storey(Draft d, int s, int storeys, Look look, String tenant) {
		Rng rng = d.rng;
		int y = s * RISE, e = T - 1;
		core(d, s, storeys, y, look);
		if (s == 0) {
			lobby(d, look);
			return;
		}
		Room ring = d.room("corridor", 9, 9, 23, 23, y, 3);
		boolean top = s == storeys - 1;
		int plan = top ? 9 : s == storeys / 2 ? 7 : rng.below(7);
		if (plan <= 2) {
			// Open plan: four broad zones around the core.
			Fitout.fit(d.room("openoffice", 1, 1, e - 1, 8, y, 3), s, true, look);
			Fitout.fit(d.room("openoffice", 1, 24, e - 1, e - 1, y, 3), s, false, look);
			Fitout.fit(d.room(rng.pick("meeting", "openoffice"), 1, 11, 8, 21, y, 3), s, true, look);
			Fitout.fit(d.room(rng.pick("canteen", "openoffice"), 24, 11, e - 1, 21, y, 3), s, true, look);
			return;
		}
		if (plan == 7) {
			// Plant floor: air handling, tanks, louvres.
			around(d, y - 1, "concrete_stained*3|steel_grating");
			for (int x = 3; x < e - 3; x += 6) {
				for (int z : new int[] {3, 26}) {
					d.fill(x, y, z, x + 3, y + 1, z + 2, "steel_plate_small*3|rusted_plate");
					d.set(x + 1, y, z == 3 ? z + 3 : z - 1, "control_panel", z == 3 ? Draft.S : Draft.N);
					d.set(x + 1, y + 2, z + 1, Wing.pipe("air_duct", Direction.UP, Direction.DOWN));
				}
			}
			for (int x = 1; x < e; x++) {
				d.set(x, y + 2, 8, Wing.pipe("large_green_pipe", Draft.E, Draft.W));
				d.set(x, y + 2, 24, Wing.pipe("rusted_pipe", Draft.E, Draft.W));
			}
			Room r = d.room("plant", 1, 1, e - 1, e - 1, y, 3);
			r.store("small_crate", "tools", 3);
			r.along("steel_drum", 4);
			Fitout.lights(d.room("plant", 1, 9, 9, 23, y, 3), 5, 0.3);
			return;
		}
		// Cellular floor: partitioned rooms around a ring corridor.
		partition(d, look, 1, 8, e - 1, 8, y);
		partition(d, look, 1, 24, e - 1, 24, y);
		partition(d, look, 8, 9, 8, 23, y);
		partition(d, look, 24, 9, 24, 23, y);
		String[] suite = top ? new String[] {"executive", "executive", "meeting", "library", "lobby", "executive"} : new String[] {"office", "office", "meeting", "archive", "server", "canteen", "office", "toilets", "store", "openoffice", "office"};
		Institutions.Deck deck = new Institutions.Deck(rng, suite);
		for (int side = 0; side < 2; side++) {
			int z0 = side == 0 ? 1 : 25, z1 = side == 0 ? 7 : e - 1;
			int[] cuts = rng.chance(0.5) ? new int[] {1, 9, 17, 25, e + 1} : new int[] {1, 12, 21, e + 1};
			for (int k = 0; k + 1 < cuts.length; k++) {
				int a = cuts[k], b = cuts[k + 1] - 2;
				if (b < e - 1) {
					partition(d, look, b + 1, z0, b + 1, z1, y);
				}
				Room r = d.room(deck.draw(b - a + 1), a, z0, b, z1, y, 3);
				// Corner rooms open off the ends of the ring corridor.
				int dx = Math.max(10, Math.min(22, (a + b) / 2));
				if (dx < a || dx > b) {
					dx = Math.max(a, Math.min(b, dx));
				}
				d.worn(dx, y, side == 0 ? 8 : 24, look.door(), side == 0 ? Draft.N : Draft.S);
				Fitout.fit(r, s, side == 0, look);
			}
		}
		for (int side = 0; side < 2; side++) {
			int x0 = side == 0 ? 1 : 25, x1 = side == 0 ? 7 : e - 1;
			int m = 16;
			partition(d, look, x0, m, x1, m, y);
			for (int k = 0; k < 2; k++) {
				int za = k == 0 ? 9 : m + 1, zb = k == 0 ? m - 1 : 23;
				Room r = d.room(deck.draw(7), x0, za, x1, zb, y, 3);
				d.worn(side == 0 ? 8 : 24, y, (za + zb) / 2, look.door(), side == 0 ? Draft.W : Draft.E);
				Fitout.fit(r, s, k == 0, look);
			}
		}
		d.fill(9, y - 1, 9, 23, y - 1, 10, look.hall());
		d.fill(9, y - 1, 22, 23, y - 1, 23, look.hall());
		d.fill(9, y - 1, 9, 10, y - 1, 23, look.hall());
		d.fill(22, y - 1, 9, 23, y - 1, 23, look.hall());
		for (int k = 10; k < 23; k += 4) {
			d.hang(k, y + 2, 9, Draft.face(rng.chance(0.4) ? "fluorescent_light" : "dead_fluorescent_light", Draft.E));
			d.hang(k, y + 2, 23, Draft.face(rng.chance(0.4) ? "fluorescent_light" : "hanging_fluorescent_light", Draft.E));
		}
		ring.along("dead_potted_plant", 2);
		ring.along("water_cooler", 1);
		ring.mount("notice_board", 1);
		ring.mount("fire_extinguisher", 1);
		if (top) {
			// The only way into the back room is behind a bookcase in the corner office.
			d.fill(1, y, 1, 3, y + 2, 4, SLAB);
			d.clear(1, y, 1, 2, y + 2, 3);
			d.set(3, y, 2, "bookcase", Draft.E);
			d.set(3, y + 1, 2, "ransacked_bookcase", Draft.E);
			d.set(1, y, 1, "chest", Draft.E);
			d.loot(1, y, 1, "vault");
			d.set(1, y, 3, "candles");
			d.journal(2, y, 3, Draft.N, Journal.of("Minutes, Fourteenth Floor", "Unsigned",
				"Present: all.\n\n1. The building is complete. There is no fourteenth floor. The floor below this one is the thirteenth and the floor above is the fifteenth.",
				"2. Members reach this meeting by not looking at the number.\n\n3. The view from here is agreed to be of the sea."));
		}
	}

	private static void partition(Draft d, Look look, int x0, int z0, int x1, int z1, int y) {
		d.fill(x0, y, z0, x1, y + 2, z1, look.upper());
	}

	/** Floors one storey without touching the core, whose stairwell is already open. */
	private static void around(Draft d, int y, String m) {
		int e = T - 1;
		d.fill(1, y, 1, e - 1, y, 10, m);
		d.fill(1, y, 22, e - 1, y, e - 1, m);
		d.fill(1, y, 11, 10, y, 21, m);
		d.fill(22, y, 11, e - 1, y, 21, m);
	}

	private static void lobby(Draft d, Look look) {
		Rng rng = d.rng;
		int e = T - 1;
		around(d, -1, "marble_white*5|marble_green");
		// Reception desk below a wall of green marble.
		d.fill(12, 0, 8, 20, 0, 8, "marble_green");
		d.set(14, 1, 8, "computer", Draft.S);
		d.set(18, 1, 8, "computer", Draft.S);
		d.set(16, 1, 8, "flower_pot_clay");
		d.put(14, 0, 9, "office_chair", Draft.N);
		d.put(18, 0, 9, "toppled_chair", Draft.N);
		for (int x : new int[] {4, 28}) {
			for (int z : new int[] {4, 16, 28}) {
				d.fill(x, 0, z, x, 2, z, "marble_column");
			}
			for (int z = 8; z < 26; z += 6) {
				d.put(x - 1, 0, z, "armchair", Draft.E);
				d.put(x + 1, 0, z, "armchair", Draft.W);
				d.put(x, 0, z, "coffee_table");
			}
		}
		// Waiting area, vending niche and security room at the back.
		partition(d, look, 1, 24, 10, 24, 0);
		partition(d, look, 10, 24, 10, e - 1, 0);
		Room sec = d.room("command", 1, 25, 9, e - 1, 0, 3);
		d.worn(6, 0, 24, "steel_door", Draft.N);
		Fitout.fit(sec, 0, false, look);
		partition(d, look, 22, 24, e - 1, 24, 0);
		partition(d, look, 22, 24, 22, e - 1, 0);
		Room cafe = d.room("canteen", 23, 25, e - 1, e - 1, 0, 3);
		d.worn(27, 0, 24, "glazed_door", Draft.N);
		Fitout.fit(cafe, 0, false, look);
		Room r = d.room("lobby", 1, 1, e - 1, 23, 0, 3);
		Fitout.lights(r, 6, 0.4);
		r.along("potted_palm", 4);
		r.along("dead_potted_plant", 4);
		for (int i = 0; i < 10; i++) {
			d.put(rng.range(2, e - 2), 0, rng.range(2, 22), "scattered_papers");
		}
	}

	private static void cellar(Draft d, Look look) {
		int y = -RISE, e = T - 1;
		d.fill(4, y - 1, 4, e - 4, -1, e - 4, SLAB);
		d.clear(5, y, 5, e - 5, y + 3, e - 5);
		d.fill(1, -1, 1, e - 1, -1, e - 1, look.hall());
		core(d, 0, 1, y, look);
		Room r = d.room("plant", 5, 5, 10, e - 5, y, 4);
		Fitout.fit(d.room("plant", 5, 5, e - 5, 10, y, 3), -1, true, look);
		Fitout.fit(d.room("archive", 22, 11, e - 5, 21, y, 3), -1, true, look);
		Fitout.fit(d.room("boiler", 5, 22, e - 5, e - 5, y, 3), -1, false, look);
		r.store("cardboard_box", "archive", 3);
		r.along("rusted_drum", 2);
	}

	private static void crown(Draft d, int y) {
		int e = T - 1;
		d.walls(0, y, 0, e, y, e, "concrete_formed");
		d.walls(0, y + 1, 0, e, y + 1, e, "steel_railing");
		d.clear(1, y, 1, e - 1, y, e - 1);
		// Stair head and lift motor room.
		d.walls(11, y, 11, 21, y + 4, 21, "concrete_formed*3|concrete_stained");
		d.clear(12, y, 12, 20, y + 3, 20);
		d.fill(11, y + 4, 11, 21, y + 4, 21, "tar_roofing");
		d.worn(13, y, 11, "steel_door", Draft.N);
		d.set(18, y, 13, "generator", Draft.N);
		d.set(18, y, 19, "generator", Draft.S);
		d.hang(16, y + 3, 16, "fluorescent_light");
		d.set(17, y, 16, "locker", Draft.W);
		d.loot(17, y, 16, "locker");
		for (int[] a : new int[][] {{3, 4}, {3, 9}, {26, 4}, {26, 24}, {4, 26}, {14, 26}}) {
			d.set(a[0], y, a[1], "ac_unit", Draft.S);
			d.set(a[0] + 1, y, a[1], "ac_unit", Draft.S);
			d.set(a[0], y, a[1] + 2, "exhaust_fan", Draft.S);
		}
		d.fill(16, y + 5, 16, 16, y + 11, 16, "steel_girder[axis=y]");
		d.fill(16, y + 12, 16, 16, y + 17, 16, "steel_post");
		d.set(16, y + 18, 16, "redstone_block");
	}

	/** Eats a stepped bite out of the upper storeys, leaving bare columns and drooping slabs at its edge. */
	private static void ruinCrown(Draft d, int y0, int y1, int cx, int cz) {
		long seed = d.rng.next();
		for (int y = y0; y <= y1; y++) {
			double reach = 5 + (y - y0) * 0.85;
			for (int x = -1; x <= T; x++) {
				for (int z = -1; z <= T; z++) {
					double q = Math.hypot(x - cx, z - cz) + 7 * (Mat.smooth(seed, x / 4.0, y / 5.0, z / 4.0) - 0.5);
					boolean slab = Math.floorMod(y, RISE) == RISE - 1;
					boolean column = x % 8 == 0 && z % 8 == 0 && (x == 0 || z == 0 || x == T - 1 || z == T - 1);
					double limit = reach - (slab ? 2.5 : 0) - (column ? 5 : 0);
					if (q < limit && d.get(x, y, z) != null) {
						d.set(x, y, z, Draft.AIR);
					} else if (q < limit + 1 && slab && d.rng.chance(0.3) && d.solid(x, y, z)) {
						d.set(x, y, z, "concrete_cracked");
						if (d.air(x, y - 1, z)) {
							d.set(x, y - 1, z, "iron_chain");
						}
					}
				}
			}
		}
	}

	private static void entrance(Draft d) {
		int m = T / 2;
		for (int k = -3; k <= 3; k++) {
			d.set(m + k, 2, 0, "steel_plate");
			if (Math.abs(k) == 3) {
				d.fill(m + k, 0, 0, m + k, 2, 0, "steel_plate");
			} else if (Math.abs(k) == 2) {
				d.door(m + k, 0, 0, "glazed_door", Draft.N, d.rng.chance(0.5), k > 0);
			} else {
				d.gap(m + k, 0, 0, Draft.N);
			}
		}
		d.fill(m - 6, 4, -5, m + 6, 4, -1, "steel_plate");
		d.fill(m - 6, 3, -5, m + 6, 3, -5, "steel_plate_small");
		for (int x : new int[] {m - 6, m + 6}) {
			d.fill(x, 0, -5, x, 3, -5, "marble_column");
			d.foot(x, -5, x, -5, "concrete_raw");
		}
		d.hang(m - 3, 3, -3, "fluorescent_light");
		d.hang(m + 3, 3, -3, "fluorescent_light");
	}

	private static void plaza(Draft lot, Grounds g, int x0, int z0, Region region) {
		Rng rng = lot.rng;
		int cx = lot.w / 2;
		g.pave(0, 2, lot.w - 1, 8, Grounds.ASPHALT);
		for (int x = 2; x < lot.w - 2; x += 5) {
			for (int k = 0; k < 3; k++) {
				if (rng.chance(0.8)) {
					lot.set(x + k, -1, 5, "asphalt_line_yellow", Draft.E);
				}
			}
		}
		g.pave(x0 - 14, 10, x0 + T + 13, z0 + T + 8, "terrazzo*2|paving_slabs*5|cracked_paving_slabs*3");
		for (int s : new int[] {-1, 1}) {
			g.bed(cx + s * 14 - 4, 13, cx + s * 14 + 4, 18);
			g.bed(cx + s * 14 - 4, 21, cx + s * 14 + 4, 23);
			lot.put(cx + s * 8, 0, 16, "park_bench", s < 0 ? Draft.E : Draft.W);
			lot.put(cx + s * 8, 0, 18, "street_bin", Draft.N);
		}
		// Dry fountain with a tilted disc of steel, now a perch for birds.
		int fz = 16;
		for (int x = -4; x <= 4; x++) {
			for (int z = -4; z <= 4; z++) {
				double q = Math.hypot(x, z);
				if (q < 4.5) {
					lot.set(cx + x, -1, fz + z, "marble_green");
					lot.set(cx + x, 0, fz + z, q > 3.5 ? "marble_white" : rng.chance(0.6) ? "leaf_litter_brown" : "air");
				}
			}
		}
		for (int k = 0; k < 6; k++) {
			lot.fill(cx - 1 + k / 3, k, fz, cx + k / 3, k, fz, "steel_plate*2|rusted_plate");
		}
		g.car(cx - 20, 4, Draft.E);
		g.car(cx - 13, 4, Draft.E);
		g.car(cx + 12, 7, Draft.W);
		Institutions.bus(lot, cx + 20, 6);
		g.parking(3, z0 + T + 10, lot.w - 4, lot.d - 3, 0.45);
		g.lamps(5, lot.w - 5, 9, 14, Draft.N);
		lot.put(x0 - 6, 0, 12, "phone_booth", Draft.N);
		lot.put(x0 + T + 5, 0, 12, "fire_hydrant", Draft.N);
		// Fallen cladding and glass around the foot.
		for (int i = 0; i < 90; i++) {
			int x = x0 - 8 + rng.below(T + 16), z = z0 - 8 + rng.below(T + 16);
			lot.put(x, 0, z, rng.pick("broken_glass", "broken_glass", "concrete_rubble", "scattered_papers", "plaster_debris", "steel_plate_slab"));
		}
		g.trees(10, 0.5);
		g.wild(0.5);
	}

	// ------------------------------------------------------------------ shopping centre

	static void mall(Draft lot, Region region) {
		Rng rng = lot.rng;
		Grounds g = new Grounds(lot, region);
		int bw = 96, bd = 58, x0 = (lot.w - bw) / 2, z0 = 36;
		Draft d = lot.sub(x0, 0, z0, bw, bd, 0);
		int up = 6, e = bw - 1, f = bd - 1;
		// Two trading floors around a glazed arcade.
		int s0 = 19, s1 = 38, v0 = 24, v1 = 33;
		d.foot(0, 0, e, f, SLAB);
		d.fill(0, -1, 0, e, -1, f, "terrazzo*6|marble_white");
		d.walls(0, 0, 0, e, 12, f, "buff_bricks*4|concrete_formed*2|weathered_bricks");
		d.clear(1, 0, 1, e - 1, 12, f - 1);
		d.fill(1, 4, 1, e - 1, 4, f - 1, "acoustic_ceiling*5|stained_acoustic_ceiling*2");
		d.fill(1, 5, 1, e - 1, 5, f - 1, SLAB);
		d.fill(1, 10, 1, e - 1, 10, f - 1, "acoustic_ceiling*5|stained_acoustic_ceiling*2");
		d.fill(1, 11, 1, e - 1, 11, f - 1, "tar_roofing");
		d.clear(1, 12, 1, e - 1, 12, f - 1);
		d.clear(4, 4, v0, e - 4, 12, v1);
		d.fill(1, 5, s0 + 1, e - 1, 5, v0 - 1, "terrazzo*6|marble_white");
		d.fill(1, 5, v1 + 1, e - 1, 5, s1 - 1, "terrazzo*6|marble_white");
		for (int x = 4; x <= e - 4; x++) {
			d.set(x, 6, v0 - 1, x % 8 == 0 ? "steel_post" : "steel_railing");
			d.set(x, 6, v1 + 1, x % 8 == 0 ? "steel_post" : "steel_railing");
			d.set(x, 5, v0 - 1, "steel_plate");
			d.set(x, 5, v1 + 1, "steel_plate");
		}
		for (int z = v0; z <= v1; z++) {
			d.set(3, 6, z, "steel_railing");
			d.set(e - 3, 6, z, "steel_railing");
		}
		// Bridges across the void.
		for (int b : new int[] {bw / 3, 2 * bw / 3}) {
			d.fill(b - 1, 5, v0 - 1, b + 2, 5, v1 + 1, "terrazzo*4|steel_plate");
			d.clear(b, 6, v0 - 1, b + 1, 6, v1 + 1);
			d.fill(b - 1, 6, v0 - 1, b - 1, 6, v1 + 1, "steel_railing");
			d.fill(b + 2, 6, v0 - 1, b + 2, 6, v1 + 1, "steel_railing");
		}
		// Barrel skylight on steel ribs.
		double c = (v0 + v1) / 2.0, r = (v1 - v0) / 2.0 + 1.5;
		for (int x = 3; x <= e - 3; x++) {
			for (int z = v0 - 1; z <= v1 + 1; z++) {
				double t = (z - c) / r;
				int y = 11 + (int) Math.round(4.4 * Math.sqrt(Math.max(0, 1 - t * t)));
				double t2 = Math.min(1, (Math.abs(z - c) + 1) / r);
				int y2 = 11 + (int) Math.round(4.4 * Math.sqrt(1 - t2 * t2));
				String m = x % 6 == 0 ? "steel_plate" : rng.chance(0.2) ? "air" : rng.chance(0.4) ? "grimy_curtain_wall" : "curtain_wall_glass";
				d.fill(x, Math.min(y, y2 + 1), z, x, y, z, m);
				if (x == 3 || x == e - 3) {
					d.fill(x, 11, z, x, y, z, "steel_plate");
				}
			}
		}
		escalator(d, bw / 2 - 11, v0 + 2, Draft.E);
		escalator(d, bw / 2 + 11, v0 + 6, Draft.W);
		d.clear(bw / 2 - 13, 6, v0 - 1, bw / 2 - 13, 6, v0 - 1);
		// Shops on both floors and both sides.
		Institutions.Deck deck = new Institutions.Deck(rng, "books", "clothes", "clothes", "electronics", "toys", "pharmacy", "cafe", "homeware", "sports", "records", "shoes", "closed");
		for (int level = 0; level < 2; level++) {
			for (int side = 0; side < 2; side++) {
				int za = side == 0 ? 1 : s1 + 1, zb = side == 0 ? s0 - 1 : f - 1;
				int x = 1;
				while (x < e) {
					int n = Math.min(rng.range(9, 15), e - x);
					if (e - x - n < 9) {
						n = e - x;
					}
					String kind = side == 0 && level == 0 && x <= bw / 2 && x + n > bw / 2 ? "entrance" : level == 0 && side == 1 && x == 1 ? "grocery" : level == 1 && side == 1 && x == 1 ? "foodcourt" : deck.draw(20);
					if (kind.equals("grocery") || kind.equals("foodcourt")) {
						n = 30;
					}
					shop(d, kind, x, za, x + n - 2 + (x + n >= e ? 1 : 0), zb, level * up, side == 0);
					x += n;
				}
			}
		}
		arcade(d, bw, v0, v1, s0, s1, region);
		// Roof plant.
		for (int i = 0; i < 26; i++) {
			int x = rng.range(3, e - 4), z = rng.chance(0.5) ? rng.range(3, s0) : rng.range(s1, f - 3);
			if (d.air(x, 12, z) && d.solid(x, 11, z)) {
				d.set(x, 12, z, rng.pick("ac_unit", "exhaust_fan", "ac_unit"), Draft.SIDES[rng.below(4)]);
			}
		}
		// Front elevation: canopy, lettering tower, display windows.
		int m = bw / 2;
		for (int x = 4; x < e - 4; x++) {
			if (Math.abs(x - m) > 9 && x % 12 > 3) {
				d.fill(x, 0, 0, x, 2, 0, "curtain_wall_glass_pane");
			}
		}
		d.fill(m - 9, 0, 0, m - 8, 16, 0, "concrete_formed");
		d.fill(m + 8, 0, 0, m + 9, 16, 0, "concrete_formed");
		d.fill(m - 7, 5, 0, m + 7, 13, 0, "curtain_wall_glass*5|grimy_curtain_wall*2");
		d.fill(m - 9, 14, 0, m + 9, 16, 0, "blue_concrete*6|steel_plate");
		letters(d, "PLAZA", m, 14);
		d.fill(m - 10, 4, -4, m + 10, 4, -1, "steel_plate_slab[type=top]");
		for (int x : new int[] {m - 10, m, m + 10}) {
			d.fill(x, 0, -4, x, 3, -4, "steel_girder[axis=y]");
			d.foot(x, -4, x, -4, "concrete_raw");
		}
		for (int k = -6; k <= 6; k++) {
			if (k % 3 == 0) {
				d.fill(m + k, 0, 0, m + k, 3, 0, "steel_plate_small");
			} else {
				d.set(m + k, 2, 0, "curtain_wall_glass_pane");
				d.set(m + k, 3, 0, "curtain_wall_glass_pane");
				d.worn(m + k, 0, 0, "glazed_door", Draft.N);
			}
		}
		// Service yard behind.
		g.pave(0, z0 + bd, lot.w - 1, lot.d - 1, Grounds.ASPHALT);
		for (int k = 0; k < 4; k++) {
			lot.put(x0 + 10 + k * 21, 0, z0 + bd + 1, "dumpster", Draft.S);
			lot.put(x0 + 12 + k * 21, 0, z0 + bd + 1, "pallet", Draft.S);
			lot.put(x0 + 14 + k * 21, 0, z0 + bd + 1, "garbage_bags", Draft.S);
		}
		Industry.truck(lot, lot.w - 20, z0 + bd + 3, Draft.E);
		g.pave(lot.w / 2 - 4, 0, lot.w / 2 + 4, 9, Grounds.ASPHALT);
		g.pave(x0, z0 - 6, x0 + bw - 1, z0 - 1, Grounds.PAVING);
		g.parking(3, 6, lot.w - 4, z0 - 7, 0.38);
		for (int x = 10; x < lot.w - 8; x += 22) {
			for (int z : new int[] {12, 22}) {
				g.lamp(x, z, Draft.S, rng.unit());
			}
		}
		// Pylon sign by the road.
		lot.fill(6, 0, 2, 7, 11, 2, "steel_girder[axis=y]");
		lot.fill(4, 8, 2, 9, 12, 2, "blue_concrete*4|white_concrete");
		lot.foot(6, 2, 7, 2, "concrete_raw");
		g.trees(8, 0.45);
		g.wild(0.55);
	}

	private static final java.util.Map<Character, String[]> GLYPHS = java.util.Map.of('P', new String[] {"##", "##", "#."}, 'L', new String[] {"#.", "#.", "##"}, 'A', new String[] {".#.", "###", "#.#"}, 'Z', new String[] {"##.", ".#.", ".##"});

	private static void letters(Draft d, String word, int mid, int y) {
		int n = 0;
		for (char ch : word.toCharArray()) {
			n += GLYPHS.get(ch)[0].length() + 1;
		}
		// Reads left to right for someone in front of the building, who looks along local south.
		int x = mid + n / 2;
		for (char ch : word.toCharArray()) {
			String[] rows = GLYPHS.get(ch);
			for (int k = 0; k < rows[0].length(); k++) {
				for (int h = 0; h < 3; h++) {
					if (rows[h].charAt(k) == '#' && !d.rng.chance(0.08)) {
						d.set(x, y + 2 - h, -1, "white_concrete");
					}
				}
				x--;
			}
			x--;
		}
	}

	private static void escalator(Draft d, int x, int z, Direction up) {
		int s = up.getStepX();
		for (int k = 0; k < 6; k++) {
			for (int j = 0; j < 2; j++) {
				d.set(x + s * k, k, z + j, Draft.stair("steel_grating_stairs", up));
				if (k > 0) {
					d.set(x + s * k, k - 1, z + j, Draft.stairTop("steel_plate_stairs", up.getOpposite()));
				}
			}
			for (int j : new int[] {-1, 2}) {
				d.set(x + s * k, k, z + j, "steel_plate_small");
				d.set(x + s * k, k + 1, z + j, "steel_railing");
			}
		}
		// Landing that joins the nearer gallery.
		int lx = x + s * 6;
		boolean front = z < 28;
		int za = front ? 23 : z - 1, zb = front ? z + 2 : 34;
		d.fill(lx, 5, za, lx + s * 2, 5, zb, "steel_plate");
		for (int a = za; a <= zb; a++) {
			d.set(lx + s * 3, 6, a, "steel_railing");
			d.set(lx + s * 3, 5, a, "steel_plate");
		}
		for (int k = 0; k < 3; k++) {
			d.set(lx + s * k, 6, front ? 23 : 34, Draft.AIR);
			d.set(lx + s * k, 6, front ? zb + 1 : za - 1, "steel_railing");
			d.set(lx + s * k, 5, front ? zb + 1 : za - 1, "steel_plate");
		}
	}

	private static void shop(Draft d, String kind, int x0, int z0, int x1, int z1, int y, boolean front) {
		Rng rng = d.rng;
		int open = front ? z1 + 1 : z0 - 1;
		int h = 4;
		String[] paint = {"plaster_white", "plaster_cream", "plaster_sage", "plaster_rose", "plaster_ochre"};
		String wall = rng.pick("plaster_white", "plaster_cream");
		if (x1 < d.w - 2) {
			d.fill(x1 + 1, y, z0, x1 + 1, y + h - 1, z1, "institutional_wall*5|plaster_broken");
		}
		Direction toHall = front ? Draft.S : Draft.N;
		if (kind.equals("entrance")) {
			d.fill(x0, y - 1, z0, x1, y - 1, open, "terrazzo*4|marble_white");
			Room r = d.room("lobby", x0, z0, x1, z1, y, h);
			r.along("potted_palm", 4);
			r.along("park_bench", 2);
			r.store("vending_machine", "vending", 2);
			r.along("shopping_trolley", 4);
			r.mount("public_message", 2);
			Fitout.lights(r, 5, 0.4);
			return;
		}
		// Shopfront: glazing, fascia with a sign, shutter half down on closed units.
		int m = (x0 + x1) / 2;
		String fascia = rng.pick("blue_concrete", "red_concrete", "green_concrete", "dark_parquet", "steel_plate", "yellow_concrete", "marble_green");
		for (int x = x0; x <= x1; x++) {
			d.set(x, y + 3, open, fascia);
			boolean gap = Math.abs(x - m) <= 1;
			if (kind.equals("closed")) {
				d.fill(x, y, open, x, y + 2, open, "corrugated_iron*3|rusted_corrugated_iron");
				if (x == m) {
					// Held up from inside, just high enough to duck under.
					d.gap(x, y, open, toHall);
				}
			} else if (gap) {
				d.gap(x, y, open, toHall);
				d.set(x, y + 2, open, rng.chance(0.4) ? "corrugated_iron_slab[type=top]" : "air");
			} else {
				d.fill(x, y, open, x, y + 2, open, x == x0 || x == x1 ? "steel_plate_small" : "curtain_wall_glass_pane");
			}
		}
		int out = front ? open + 1 : open - 1;
		d.mount(m, y + 3, out, rng.pick("neon_sign", "shop_sign", "neon_sign"), toHall);
		d.mount(x0 + 1, y + 3, out, "neon_sign", toHall);
		// Stockroom at the back.
		int back = front ? z0 + 4 : z1 - 4;
		d.fill(x0, y, back, x1, y + h - 1, back, wall);
		Room stock = d.room("store", x0, front ? z0 : back + 1, x1, front ? back - 1 : z1, y, h);
		d.worn(rng.range(x0 + 1, x1 - 1), y, back, "steel_door", toHall);
		stock.store("cardboard_box", "retail", 3);
		stock.store("stacked_boxes", "retail", 2);
		stock.along("metal_shelf", 4);
		stock.along("pallet", 1);
		d.hang(stock.midX(), y + h - 1, stock.midZ(), "fluorescent_light");
		if (kind.equals("closed")) {
			// Somebody lived here for a while.
			Room r = d.room("camp", x0, front ? back + 1 : z0, x1, front ? z1 : back - 1, y, h);
			d.put(r.midX(), y, r.midZ(), "cold_campfire");
			for (int k = 0; k < 3; k++) {
				d.put(r.midX() - 2 + 2 * k, y, r.midZ() + 2, "sleeping_bag", Draft.N);
			}
			r.store("small_crate", "camp", 2);
			r.along("rain_barrel", 1);
			r.along("sacks", 2);
			r.mount("graffiti", 2);
			d.put(r.midX() + 2, y, r.midZ() - 1, "candles");
			d.journal(r.midX() - 2, y, r.midZ() - 1, Draft.S, Journal.of("Shutter Rules", "The Three of Us",
				"1. Shutter down by sunset.\n2. Whoever takes the last tin writes it here.\n3. We do not answer the tannoy.",
				"Day 19: took last peaches. Sorry. - B.\n\nDay 24: the tannoy said my name.\n\nDay 25: it said please."));
			return;
		}
		Room r = d.room("shop", x0, front ? back + 1 : z0, x1, front ? z1 : back - 1, y, h);
		if (!kind.equals("grocery")) {
			r.line(kind.equals("cafe") || kind.equals("foodcourt") ? "white_tiles*4|grimy_tiles" : rng.pick(paint));
		}
		r.floor(rng.pick("parquet*4|worn_floorboards", "carpet_grey", "checker_tiles", "linoleum_grey*3|linoleum_torn", "carpet_burgundy"));
		Fitout.lights(r, 4, 0.4);
		switch (kind) {
			case "grocery" -> {
				for (int x = x0 + 3; x < x1 - 1; x += 4) {
					for (int z = r.z0 + 2; z <= r.z1 - 3; z++) {
						for (int k = 0; k < 2; k++) {
							Direction q = k == 0 ? Draft.W : Draft.E;
							for (int v = 0; v < 2; v++) {
								if (d.air(x + k, y + v, z)) {
									d.set(x + k, y + v, z, rng.chance(0.62) ? "empty_shop_shelf" : "shop_shelf", q);
									if (d.get(x + k, y + v, z) != null && rng.chance(0.1)) {
										d.loot(x + k, y + v, z, "food");
									}
								}
							}
						}
					}
				}
				for (int k = 0; k < 4; k++) {
					d.put(m - 9 + k * 3, y, front ? r.z1 - 1 : r.z0 + 1, "cash_register", toHall.getOpposite());
				}
				r.alongBlank("refrigerator", "refrigerator_top", 6);
				r.along("shopping_trolley", 5);
			}
			case "foodcourt" -> {
				for (int x = x0 + 2; x < x1 - 1; x += 4) {
					for (int z = r.z0 + 1; z < r.z1; z += 3) {
						Furnish.table(d, x, y, z, "round_table", rng.chance(0.25) ? "toppled_chair" : "wooden_chair", rng.range(2, 4));
					}
				}
				r.along("cooker", 4);
				r.store("vending_machine", "vending", 2);
				r.along("waste_bin", 3);
				r.mount("cafe_sign", 3);
			}
			case "cafe" -> {
				for (int x = x0 + 2; x < x1; x += 3) {
					Furnish.table(d, x, y, r.midZ(), "round_table", rng.chance(0.25) ? "toppled_chair" : "wooden_chair", 2);
				}
				r.along("cooker", 2);
				r.along("cash_register", 1);
				r.along("washbasin", 1);
				r.mount("cafe_sign", 1);
				r.store("small_crate", "food", 1);
			}
			case "books" -> {
				Fitout.fit(d.room("library", r.x0, r.z0, r.x1, r.z1, y, 3), 1, front, Look.office());
				r.along("cash_register", 1);
			}
			case "clothes", "shoes" -> {
				rack(r, kind.equals("shoes") ? "shop_shelf" : "wardrobe", 0.5);
				r.mount("mirror", 3);
				r.along("privacy_curtain", 3);
				r.along("cash_register", 1);
				r.along("armchair", 1);
			}
			case "electronics", "records" -> {
				rack(r, kind.equals("records") ? "stocked_shelf" : "television", 0.7);
				r.along("computer", 2);
				r.along("cash_register", 1);
				r.mount("show_poster", 3);
				if (kind.equals("records")) {
					r.along("jukebox", 1);
				}
			}
			case "pharmacy" -> {
				rack(r, "shop_shelf", 0.6);
				r.store("filing_cabinet", "medical", 2);
				r.mount("first_aid_box", 1);
				r.along("cash_register", 1);
			}
			default -> {
				rack(r, "shop_shelf", 0.6);
				r.along("empty_shop_shelf", 5);
				r.store("small_crate", "retail", 1);
				r.along("cash_register", 1);
				r.mount(rng.pick("travel_poster", "show_poster", "calendar"), 2);
			}
		}
	}

	private static void rack(Room r, String id, double full) {
		Draft d = r.d;
		for (int x = r.x0 + 2; x <= r.x1 - 2; x += 3) {
			for (int z = r.z0 + 2; z <= r.z1 - 2; z++) {
				if (d.rng.chance(full) && d.put(x, r.y, z, id, x % 2 == 0 ? Draft.E : Draft.W) && d.rng.chance(0.15)) {
					d.loot(x, r.y, z, "retail");
				}
			}
		}
	}

	/** The mall itself: fountain, planters whose trees went on growing, benches and kiosks. */
	private static void arcade(Draft d, int bw, int v0, int v1, int s0, int s1, Region region) {
		Rng rng = d.rng;
		int cz = (v0 + v1) / 2, m = bw / 2;
		for (int x = -4; x <= 4; x++) {
			for (int z = -3; z <= 3; z++) {
				double q = Math.hypot(x / 1.2, z);
				if (q < 3.4) {
					d.set(m + x, -1, cz + z, "blue_tiles");
					d.set(m + x, 0, cz + z, q > 2.5 ? "marble_white" : "water");
				}
			}
		}
		d.fill(m, 0, cz, m, 2, cz, "marble_column");
		d.set(m, 3, cz, "marble_white_slab");
		for (int x : new int[] {10, 22, bw - 23, bw - 11}) {
			d.walls(x - 2, 0, cz - 2, x + 2, 0, cz + 2, "marble_green");
			d.fill(x - 1, 0, cz - 1, x + 1, 0, cz + 1, "loam");
			for (int a = -1; a <= 1; a++) {
				for (int b = -1; b <= 1; b++) {
					if ((a != 0 || b != 0) && rng.chance(0.7)) {
						d.set(x + a, 1, cz + b, region.isArid() ? "dry_shrub" : rng.pick("sword_fern", "wood_fern", "bramble", "boxwood"));
					}
				}
			}
			if (!region.isArid() && rng.chance(0.75)) {
				Decay.plantTree(d.plan, rng, d.wx(x, cz), d.wy(1), d.wz(x, cz), region, rng.range(0, 0.25));
			}
			d.put(x, 0, cz - 3, "park_bench", Draft.N);
			d.put(x, 0, cz + 3, "park_bench", Draft.S);
			d.put(x + 1, 0, cz + 3, "waste_bin", Draft.S);
		}
		for (int level = 0; level < 2; level++) {
			int y = level * 6;
			for (int x = 6; x < bw - 5; x += 6) {
				for (int z : new int[] {(s0 + v0) / 2, (s1 + v1) / 2}) {
					d.hang(x, y + 3, z, Draft.face(rng.chance(0.4) ? "fluorescent_light" : rng.chance(0.5) ? "dead_fluorescent_light" : "hanging_fluorescent_light", Draft.E));
				}
			}
			for (int i = 0; i < 26; i++) {
				int x = rng.range(3, bw - 4), z = rng.chance(0.5) ? rng.range(s0 + 1, v0 - 2) : rng.range(v1 + 2, s1 - 1);
				d.put(x, y, z, rng.pick("open_box", "scattered_papers", "shopping_trolley", "toppled_chair", "waste_bin", "broken_glass", "plaster_debris", "dead_potted_plant", "garbage_bag"), Draft.SIDES[rng.below(4)]);
			}
		}
		// Way out to the ends of the arcade.
		for (int x : new int[] {0, bw - 1}) {
			for (int z = cz - 1; z <= cz + 1; z++) {
				d.worn(x, 0, z, "glazed_door", x == 0 ? Draft.W : Draft.E);
			}
			d.fill(x, 2, cz - 3, x, 9, cz + 3, "curtain_wall_glass*4|grimy_curtain_wall");
		}
	}
}
