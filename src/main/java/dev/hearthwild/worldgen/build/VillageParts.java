package dev.hearthwild.worldgen.build;

import dev.hearthwild.landscape.Region;
import dev.hearthwild.landscape.Rng;
import net.minecraft.core.Direction;
import net.minecraft.world.level.block.CropBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;

/** Buildings and open spaces that serve a whole village. */
final class VillageParts {
	private VillageParts() {
	}

	// ------------------------------------------------------------------ inn

	static void inn(Draft d, Style s) {
		Rng rng = d.rng;
		Houses h = new Houses(d, s);
		int x0 = 1, x1 = d.w - 2, z0 = 4, z1 = d.d - 2;
		h.x0 = x0;
		h.x1 = x1;
		h.z0 = z0;
		h.z1 = z1;
		int door = d.w / 2;
		d.fill(x0, -1, z0, x1, -1, z1, s.base());
		d.foot(x0, z0, x1, z1, s.base());
		h.doorway(door, 0, z0, Draft.N);
		h.storey(x0, z0, x1, z1, 0, false);
		h.storey(x0, z0 - 1, x1, z1, 4, true);
		d.clear(x0 + 1, 0, z0 + 1, x1 - 1, 7, z1 - 1);
		d.clear(x0 + 1, 4, z0, x1 - 1, 7, z0);
		d.fill(x0 + 1, -1, z0 + 1, x1 - 1, -1, z1 - 1, s.floor());
		d.fill(x0 + 1, 3, z0, x1 - 1, 3, z1 - 1, s.plank());
		String st = Houses.stairsOf(s.plank()) == null ? "oak_stairs" : Houses.stairsOf(s.plank());
		for (int x = x0; x <= x1; x++) {
			d.set(x, 3, z0 - 1, Houses.beam(s.post(), Direction.Axis.X));
			if ((x - x0) % 3 == 0 && x != door) {
				d.set(x, 2, z0 - 1, Draft.stairTop(st, Draft.S));
			}
		}
		if (s.flat()) {
			h.flatRoof(x0, z0 - 1, x1, z1, 7);
		} else {
			Roofs roof = new Roofs(d, s.roof());
			String gable = s.upper() != null ? s.upper() : s.frame() != null ? s.frame() + "_plain" : s.wall();
			roof.gable(x0, z0 - 1, x1, z1, 7, true, 1, 1, gable);
			roof.gable(door - 3, z0 - 1, door + 3, z0 + 4, 7, false, 1, 1, gable);
			roof.build(8);
			d.set(door, 9, z0 - 1, s.window());
			d.fill(x0 + 1, 7, z0, x1 - 1, 7, z1 - 1, s.plank());
			h.chimney(x1, (z0 + z1) / 2, Draft.W, roof.top(d.w / 2, (z0 + z1) / 2) + 1);
		}
		// Taproom: bar along the back, tables in front, kitchen behind the bar.
		d.flight(x0 + 1, 0, z1 - 1, Draft.E, 4, 1, st, st);
		for (int x = x0 + 7; x <= x0 + 12 && x < x1 - 2; x++) {
			d.set(x, 0, z1 - 4, "polished_floorboards");
			d.set(x, 1, z1 - 4, x % 2 == 0 ? "glassware" : "candles[lit=true]", Draft.N);
			if (x % 2 == 0) {
				d.put(x, 0, z1 - 5, "stool", Draft.S);
			}
		}
		Room tap = d.room("taproom", x0 + 1, z0 + 1, x1 - 1, z1 - 1, 0, 3);
		for (int x = x0 + 9; x <= x1 - 1; x += 1) {
			if (d.free(x, 0, z1 - 1)) {
				d.set(x, 0, z1 - 1, x % 3 == 0 ? "barrel[facing=north]" : x % 3 == 1 ? "stocked_shelf" : "dresser", Draft.N);
				if (x % 3 != 1) {
					d.put(x, 1, z1 - 1, "stocked_shelf", Draft.N);
				}
				d.loot(x, 0, z1 - 1, "kitchen");
			}
		}
		for (int x = x0 + 3; x < x1 - 1; x += 4) {
			for (int z = z0 + 3; z < z1 - 5; z += 3) {
				Furnish.table(d, x, 0, z, "round_table", rng.chance(0.5) ? "stool" : "wooden_chair", rng.range(2, 4));
			}
		}
		tap.mount("notice_board", 1);
		tap.mount("landscape_painting", 2);
		tap.mount("travel_poster", 1);
		tap.along("piano", 1);
		for (int x = x0 + 3; x < x1; x += 5) {
			d.hang(x, 2, z0 + 3, "chandelier");
		}
		// Upstairs: a passage with guest rooms on both sides.
		int mid = (z0 + z1) / 2;
		d.fill(x0 + 1, 4, mid - 1, x1 - 1, 6, mid - 1, s.inner());
		d.fill(x0 + 6, 4, mid + 1, x1 - 1, 6, mid + 1, s.inner());
		int n = 0;
		for (int x = x0 + 1; x + 4 <= x1; x += 5) {
			int bx = Math.min(x + 4, x1 - 1);
			if (x > x0 + 1) {
				d.fill(x - 1, 4, z0, x - 1, 6, mid - 1, s.inner());
			}
			d.door(x + 1, 4, mid - 1, "panelled_door", Draft.S);
			Room g = d.room("guest", x, z0, bx - 1, mid - 2, 4, 3);
			n += Furnish.bedroom(g, 1);
			d.hang(g.midX(), 6, g.midZ(), Furnish.lantern(true));
			if (x >= x0 + 6 && z1 - mid >= 4) {
				d.fill(x - 1, 4, mid + 1, x - 1, 6, z1 - 1, s.inner());
				d.door(x + 1, 4, mid + 1, "panelled_door", Draft.N);
				Room q = d.room("guest", x, mid + 2, bx - 1, z1 - 1, 4, 3);
				n += Furnish.bedroom(q, 1);
				d.hang(q.midX(), 6, q.midZ(), Furnish.lantern(true));
			}
		}
		for (int x = x0 + 3; x < x1; x += 6) {
			d.hang(x, 6, mid, Furnish.lantern(true));
		}
		d.door(door, 0, z0, s.door(), Draft.N);
		h.path(door, 0, z0 - 1);
		Houses.hook(d, door + 2, 2, z0 - 2, "hanging_inn_sign", Draft.N);
		Houses.hook(d, door + 1, 1, z0 - 1, "wall_lantern", Draft.N);
		Houses.hook(d, door - 1, 1, z0 - 1, "wall_lantern", Draft.N);
		h.dressWindows();
		// Tables on the street side.
		for (int x : new int[] {2, d.w - 4}) {
			if (d.get(x, 0, 1) == null) {
				d.set(x, 0, 1, "round_table");
				d.set(x - 1, 0, 1, "stool");
				d.set(x + 1, 0, 1, "stool");
			}
		}
		for (int i = 0; i < Math.min(3, n); i++) {
			d.resident(x0 + 3 + i * 2, 0, z0 + 2, "villager", true);
		}
	}

	// ------------------------------------------------------------------ smithy

	static void smithy(Draft d, Style s) {
		Houses h = new Houses(d, s);
		int w = d.w, x0 = 1, z0 = 2, x1 = w - 2, z1 = d.d - 2;
		int split = x0 + 6;
		String gable = s.upper() != null ? s.upper() : s.frame() != null ? s.frame() + "_plain" : s.wall();
		d.fill(x0, -1, z0, x1, -1, z1, "cobblestone*3|fieldstone*2|gravel_path");
		d.foot(x0, z0, x1, z1, s.base());
		// Closed part: the smith's home. Open part: the forge under the same roof.
		h.x0 = x0;
		h.x1 = split;
		h.z0 = z0;
		h.z1 = z1;
		h.doorway(split, 0, (z0 + z1) / 2, Draft.E);
		h.storey(x0, z0, split, z1, 0, false);
		d.clear(x0 + 1, 0, z0 + 1, split - 1, 3, z1 - 1);
		d.fill(x0 + 1, -1, z0 + 1, split - 1, -1, z1 - 1, s.floor());
		d.clear(split + 1, 0, z0, x1, 3, z1);
		for (int z : new int[] {z0, z1}) {
			for (int y = 0; y < 4; y++) {
				d.set(x1, y, z, Houses.beam(s.post(), Direction.Axis.Y));
			}
		}
		for (int x = split + 1; x < x1; x++) {
			d.set(x, 3, z0, Houses.beam(s.post(), Direction.Axis.X));
			d.set(x, 3, z1, Houses.beam(s.post(), Direction.Axis.X));
		}
		for (int z = z0 + 1; z < z1; z++) {
			d.set(x1, 3, z, Houses.beam(s.post(), Direction.Axis.Z));
		}
		d.fill(split + 1, 0, z1, x1 - 1, 1, z1, s.base());
		int ridge = 5;
		if (s.flat()) {
			h.flatRoof(x0, z0, x1, z1, 3);
		} else {
			Roofs roof = new Roofs(d, s.roof());
			roof.gable(x0, z0, x1, z1, 3, true, 1, 1, gable);
			roof.build(4);
			ridge = roof.top((x0 + x1) / 2, (z0 + z1) / 2);
		}
		// Forge: a brick hearth with a hood and a stack.
		int fx = x1 - 2, fz = z1 - 2;
		d.fill(fx - 1, 0, fz, fx + 1, 0, fz + 1, s.chimney());
		d.set(fx, 0, fz, "lava_cauldron");
		d.set(fx - 1, 0, fz, "blast_furnace[facing=north]");
		d.set(fx + 1, 0, fz, "furnace[facing=north]");
		d.fill(fx - 1, 1, fz + 1, fx + 1, 2, fz + 1, s.chimney());
		d.fill(fx, 3, fz + 1, fx, ridge + 1, fz + 1, s.chimney());
		d.set(fx, ridge + 2, fz + 1, "chimney_pot");
		d.set(split + 2, 0, fz - 2, "anvil[facing=east]");
		d.set(split + 2, 0, z0 + 1, "smithing_table");
		d.set(split + 1, 0, fz + 1, "water_cauldron[level=3]");
		d.set(split + 1, 0, z0 + 2, "grindstone[face=floor,facing=east]");
		d.set(x1 - 1, 0, z0 + 1, "stonecutter[facing=west]");
		d.set(split + 1, 1, fz - 1, "wall_tools", Draft.E);
		d.set(split + 1, 1, fz - 2, "wall_tools", Draft.E);
		d.set(split + 1, 0, fz - 1, "chest", Draft.E);
		d.loot(split + 1, 0, fz - 1, "smithy");
		d.set(x1, 0, z0 + 2, "anvil_stump", Draft.W);
		for (int x = split + 2; x < x1; x += 3) {
			d.set(x, 2, (z0 + z1) / 2, Furnish.lantern(true));
			for (int z = z0; z <= z1; z++) {
				d.set(x, 3, z, Houses.beam(s.post(), Direction.Axis.Z));
			}
		}
		Room home = d.room("home", x0 + 1, z0 + 1, split - 1, z1 - 1, 0, 3);
		int beds = Furnish.bedroom(home, 1);
		Furnish.kitchen(home);
		d.set(home.midX(), 3, home.midZ(), Houses.beam(s.post(), Direction.Axis.Z));
		d.hang(home.midX(), 2, home.midZ(), Furnish.lantern(true));
		d.door(split, 0, (z0 + z1) / 2, s.door(), Draft.E);
		h.dressWindows();
		h.path(split + 2, 0, z0 - 1);
		d.set(1, 0, 0, "firewood");
		d.set(x1, 0, 0, "handcart", Draft.W);
		for (int i = 0; i < Math.max(1, beds); i++) {
			d.resident(home.midX(), 0, home.midZ(), "villager", true);
		}
	}

	// ------------------------------------------------------------------ chapel

	static void chapel(Draft d, Style s) {
		int w = d.w, cx = w / 2;
		int x0 = 2, x1 = w - 3, z0 = 6, z1 = d.d - 2;
		String stone = s.base();
		String trim = "limestone_ashlar";
		d.fill(x0, -1, z0, x1, -1, z1, stone);
		d.foot(x0, z0, x1, z1, stone);
		d.walls(x0, 0, z0, x1, 5, z1, stone);
		d.clear(x0 + 1, 0, z0 + 1, x1 - 1, 5, z1 - 1);
		d.fill(x0 + 1, -1, z0 + 1, x1 - 1, -1, z1 - 1, "flagstones*3|limestone_ashlar");
		d.fill(cx, -1, z0 + 1, cx, -1, z1 - 1, "marble_green");
		// Buttresses between tall windows.
		for (int z = z0 + 2; z < z1 - 1; z += 3) {
			for (int side = 0; side < 2; side++) {
				int x = side == 0 ? x0 : x1, out = side == 0 ? -1 : 1;
				d.fill(x, 1, z, x, 3, z, "stained_window_pane");
				d.set(x, 4, z, trim);
				if (z + 1 < z1) {
					d.fill(x + out, 0, z + 1, x + out, 2, z + 1, stone);
					d.set(x + out, 3, z + 1, Draft.stair(stairs(s), side == 0 ? Draft.E : Draft.W));
					d.foot(x + out, z + 1, x + out, z + 1, stone);
				}
			}
		}
		Roofs roof = new Roofs(d, s.flat() ? "terracotta_roof" : s.roof().contains("thatch") ? "shingle_roof" : s.roof());
		roof.gable(x0, z0, x1, z1, 5, false, 1, 1, stone);
		roof.build(6);
		// Rose window over the altar.
		for (int a = -1; a <= 1; a++) {
			for (int b = 0; b < 3; b++) {
				if (Math.abs(a) + Math.abs(b - 1) < 2) {
					d.set(cx + a, 4 + b, z1, "stained_window");
				}
			}
		}
		// Tower at the front, astride the nave wall.
		int t0 = cx - 2, t1 = cx + 2, tz0 = 2, tz1 = 6;
		int top = 14;
		d.fill(t0, -1, tz0, t1, -1, tz1, stone);
		d.foot(t0, tz0, t1, tz1, stone);
		d.walls(t0, 0, tz0, t1, top, tz1, stone);
		d.clear(t0 + 1, 0, tz0 + 1, t1 - 1, top, tz1 - 1);
		for (int[] c : new int[][] {{t0, tz0}, {t1, tz0}, {t0, tz1}, {t1, tz1}}) {
			d.fill(c[0], 0, c[1], c[0], top, c[1], trim);
		}
		for (int y : new int[] {8}) {
			d.fill(t0 + 1, y, tz0 + 1, t1 - 1, y, tz1 - 1, s.plank());
		}
		for (int k = -1; k <= 1; k++) {
			for (int y = 10; y <= 12; y++) {
				if (k != 0 && y == 12) {
					continue;
				}
				d.set(cx + k, y, tz0, Draft.AIR);
				d.set(cx + k, y, tz1, Draft.AIR);
				d.set(t0, y, 4 + k, Draft.AIR);
				d.set(t1, y, 4 + k, Draft.AIR);
			}
		}
		d.walls(t0, 9, tz0, t1, 9, tz1, trim);
		d.set(cx, 13, 4, Houses.beam(s.post(), Direction.Axis.X));
		d.set(cx - 1, 13, 4, Houses.beam(s.post(), Direction.Axis.X));
		d.set(cx + 1, 13, 4, Houses.beam(s.post(), Direction.Axis.X));
		d.set(cx, 12, 4, "bell[attachment=ceiling,facing=north]");
		// Spire: a steep pyramid of paired courses.
		String spire = s.flat() ? "terracotta_roof" : s.roof().equals("slate_roof") ? "slate_roof" : "shingle_roof";
		for (int i = 0; i <= 3; i++) {
			int y = top + 1 + i * 2;
			int a = t0 - 1 + i, b = t1 + 1 - i, za = tz0 - 1 + i, zb = tz1 + 1 - i;
			if (a >= b) {
				d.set(cx, y, 4, spire);
				break;
			}
			d.walls(a, y, za, b, y, zb, spire);
			for (int k = a + 1; k < b; k++) {
				d.set(k, y + 1, za, spire + "_slope", Draft.N);
				d.set(k, y + 1, zb, spire + "_slope", Draft.S);
			}
			for (int k = za + 1; k < zb; k++) {
				d.set(a, y + 1, k, spire + "_slope", Draft.W);
				d.set(b, y + 1, k, spire + "_slope", Draft.E);
			}
		}
		d.fill(cx, top + 8, 4, cx, top + 9, 4, "iron_bars");
		d.set(cx, top + 10, 4, "lightning_rod[facing=up]");
		for (int y = 0; y <= 8; y++) {
			d.set(t1 - 1, y, tz1 - 1, "ladder", Draft.N);
		}
		// Doors and passage from tower to nave.
		d.gap(cx, 0, tz1, Draft.N);
		d.set(cx, 2, tz1, Draft.AIR);
		d.door(cx, 0, tz0, "panelled_door", Draft.N, false, false);
		d.set(cx, 2, tz0, "stained_window_pane");
		d.set(cx, 3, tz0, trim);
		Houses.hook(d, cx - 1, 1, tz0 - 1, "wall_lantern", Draft.N);
		Houses.hook(d, cx + 1, 1, tz0 - 1, "wall_lantern", Draft.N);
		// Nave.
		for (int z = z0 + 2; z < z1 - 4; z += 2) {
			for (int x = x0 + 1; x < x1; x++) {
				if (Math.abs(x - cx) > 0) {
					d.put(x, 0, z, "pew", Draft.S);
				}
			}
		}
		d.fill(x0 + 1, -1, z1 - 3, x1 - 1, -1, z1 - 1, "marble_white");
		d.set(cx, 0, z1 - 2, "altar", Draft.N);
		d.set(cx - 1, 0, z1 - 2, "candles[lit=true]");
		d.set(cx + 1, 0, z1 - 2, "candles[lit=true]");
		d.put(cx + 2, 0, z1 - 3, "lectern[facing=north]");
		d.put(x0 + 1, 0, z1 - 1, "pipe_organ", Draft.N);
		d.put(x0 + 2, 0, z1 - 1, "pipe_organ", Draft.N);
		d.put(x1 - 1, 0, z1 - 1, "brewing_stand");
		for (int z = z0 + 3; z < z1 - 2; z += 4) {
			d.set(cx, 6 + Math.max(0, roof.top(cx, z) - 9), z, Houses.beam(s.post(), Direction.Axis.X));
			for (int x = x0 + 1; x < x1; x++) {
				d.set(x, 6, z, Houses.beam(s.post(), Direction.Axis.X));
			}
			d.set(cx, 5, z, "chandelier");
		}
		// Crypt beneath the altar.
		if (d.rng.chance(0.6)) {
			Furnish.cellar(d, x0 + 2, z0 + 3, x1 - 2, z1 - 2, x1 - 2, z0 + 4);
			d.put(x0 + 3, -5, z0 + 5, "altar", Draft.S);
		}
		// Churchyard.
		for (int z = z0 + 2; z < d.d; z += 2) {
			for (int x : new int[] {0, w - 1}) {
				if (d.rng.chance(0.6)) {
					d.set(x, 0, z, d.rng.chance(0.4) ? "leaning_gravestone" : "gravestone", x == 0 ? Draft.E : Draft.W);
					d.foot(x, z, x, z, "dirt");
				}
			}
		}
		for (int z = 0; z < tz0; z++) {
			d.set(cx, -1, z, Draft.mat(s.paving()));
		}
		d.resident(cx, 0, z0 + 2, "villager", true);
	}

	static String stairs(Style s) {
		String st = Houses.stairsOf(s.base().split("[*|]")[0]);
		return st == null ? "stone_brick_stairs" : st;
	}

	// ------------------------------------------------------------------ shop

	static void shop(Draft d, Style s) {
		Houses h = new Houses(d, s);
		Rng rng = d.rng;
		int x0 = 1, x1 = d.w - 2, z0 = 2, z1 = d.d - 2, cx = d.w / 2;
		h.x0 = x0;
		h.x1 = x1;
		h.z0 = z0;
		h.z1 = z1;
		h.doorway(cx, 0, z0, Draft.N);
		d.fill(x0, -1, z0, x1, -1, z1, s.base());
		d.foot(x0, z0, x1, z1, s.base());
		h.storey(x0, z0, x1, z1, 0, false);
		h.storey(x0, z0, x1, z1, 4, true);
		d.clear(x0 + 1, 0, z0 + 1, x1 - 1, 7, z1 - 1);
		d.fill(x0 + 1, -1, z0 + 1, x1 - 1, -1, z1 - 1, s.floor());
		d.fill(x0 + 1, 3, z0 + 1, x1 - 1, 3, z1 - 1, s.plank());
		// Display windows and a striped awning.
		String[] cloth = rng.pick(new String[] {"red_wool", "white_wool"}, new String[] {"green_wool", "white_wool"}, new String[] {"blue_wool", "yellow_wool"});
		for (int x = x0 + 1; x < x1; x++) {
			if (Math.abs(x - cx) > 1) {
				d.set(x, 1, z0, "cottage_window_pane");
				d.set(x, 2, z0, "cottage_window_pane");
			}
			d.set(x, 3, z0 - 1, cloth[x & 1]);
		}
		for (int x : new int[] {x0 + 1, x1 - 1}) {
			d.set(x, 0, z0 - 1, "market_goods", Draft.N);
		}
		if (s.flat()) {
			h.flatRoof(x0, z0, x1, z1, 7);
		} else {
			Roofs roof = new Roofs(d, s.roof());
			roof.gable(x0, z0, x1, z1, 7, false, 1, 1, s.upper() != null ? s.upper() : s.frame() != null ? s.frame() + "_plain" : s.wall());
			roof.build(8);
			d.set(cx, 9, z0, s.window());
		}
		boolean bakery = rng.chance(0.35);
		Houses.hook(d, cx, 4, z0 - 1, bakery ? "cafe_sign" : "shop_sign", Draft.N);
		String st = Houses.stairsOf(s.plank()) == null ? "oak_stairs" : Houses.stairsOf(s.plank());
		d.flight(x0 + 1, 0, z1 - 1, Draft.E, 4, 1, st, st);
		int cz = z1 - 4;
		for (int x = x0 + 2; x <= x1 - 1; x++) {
			d.set(x, 0, cz, "polished_floorboards");
		}
		d.set(cx, 1, cz, "cash_register", Draft.N);
		d.set(x0 + 2, 1, cz, bakery ? "cake" : "glassware");
		Room r = d.room("shop", x0 + 1, z0 + 1, x1 - 1, cz - 1, 0, 3);
		r.store("stocked_shelf", "shop", 5);
		r.store("shop_shelf", "shop", 2);
		r.along("market_goods", 2);
		Room back = d.room("shop", x0 + 1, cz + 1, x1 - 1, z1 - 1, 0, 3);
		back.store("small_crate", "shop", 1);
		back.along(bakery ? "smoker" : "barrel[facing=up]", 1);
		Room up = d.room("bedroom", x0 + 1, z0 + 1, x1 - 1, z1 - 1, 4, 3);
		int n = Furnish.bedroom(up, 1);
		Furnish.living(up);
		d.set(up.midX(), 7, up.midZ(), Houses.beam(s.post(), Direction.Axis.X));
		d.hang(up.midX(), 6, up.midZ(), Furnish.lantern(true));
		d.hang(cx, 2, z0 + 2, Furnish.lantern(true));
		d.hang(cx, 2, z1 - 2, Furnish.lantern(true));
		d.door(cx, 0, z0, "glazed_door", Draft.N);
		h.path(cx, 0, z0 - 1);
		h.dressWindows();
		if (n > 0) {
			d.resident(cx, 0, cz + 1, "villager", true);
		}
	}

	// ------------------------------------------------------------------ barn

	static void barn(Draft d, Style s) {
		Rng rng = d.rng;
		int x0 = 1, x1 = d.w - 2, z0 = 2, z1 = d.d - 3, cx = d.w / 2;
		String siding = rng.pick("red_siding", "peeling_siding", s.plank());
		String post = "weathered_beam";
		d.fill(x0, -1, z0, x1, -1, z1, "packed_mud*2|trodden_path*3|coarse_dirt");
		d.foot(x0, z0, x1, z1, "fieldstone*3|mossy_fieldstone");
		d.walls(x0, 0, z0, x1, 5, z1, siding);
		d.walls(x0, 0, z0, x1, 0, z1, "fieldstone*3|mossy_fieldstone");
		d.clear(x0 + 1, 0, z0 + 1, x1 - 1, 5, z1 - 1);
		for (int z = z0; z <= z1; z += 4) {
			for (int x : new int[] {x0, x1}) {
				d.fill(x, 0, z, x, 5, z, post);
			}
			if (z > z0 && z < z1) {
				for (int x = x0 + 1; x < x1; x++) {
					d.set(x, 5, z, Houses.beam(post, Direction.Axis.X));
				}
				d.fill(x0 + 4, 0, z, x0 + 4, 4, z, "timber_post");
				d.fill(x1 - 4, 0, z, x1 - 4, 4, z, "timber_post");
			}
		}
		Roofs roof = new Roofs(d, s.flat() ? "thatch" : s.roof().equals("slate_roof") ? "weathered_shingle_roof" : s.roof());
		roof.gable(x0, z0, x1, z1, 5, false, 1, 1, siding);
		roof.build(6);
		// Great doors standing open, with a hay hatch above.
		for (int z : new int[] {z0, z1}) {
			d.clear(cx - 1, 0, z, cx + 1, 3, z);
			d.set(cx, 7, z, Draft.AIR);
			d.set(cx, 8, z, Draft.AIR);
		}
		d.set(cx, 9, z0 - 1, Houses.beam(post, Direction.Axis.Z));
		d.set(cx, 8, z0 - 1, "iron_chain");
		// Hay loft on one side, stalls on both.
		for (int z = z0 + 1; z < z1; z++) {
			d.set(x1 - 1, 3, z, "worn_floorboards");
			d.set(x1 - 2, 3, z, "worn_floorboards");
			d.set(x1 - 3, 3, z, "worn_floorboards");
			if (rng.chance(0.6)) {
				d.set(x1 - 1, 4, z, "hay_block[axis=z]");
			}
			if (rng.chance(0.25)) {
				d.set(x1 - 2, 4, z, "hay_block[axis=x]");
			}
		}
		for (int y = 0; y < 4; y++) {
			d.set(x1 - 4, y, z1 - 1, "ladder", Draft.N);
		}
		String[] stock = {"cow", "sheep", "pig", "chicken", "goat", "horse", "donkey"};
		for (int z = z0 + 1; z + 3 < z1; z += 4) {
			for (int side = 0; side < 2; side++) {
				int a = side == 0 ? x0 + 1 : x1 - 3, b = a + 2;
				int gate = side == 0 ? b : a;
				d.fill(a, -1, z, b, -1, z + 2, "hay_block*1|packed_mud*3|coarse_dirt*2");
				d.fill(gate, 0, z, gate, 0, z + 2, "spruce_fence");
				d.set(gate, 0, z + 1, "spruce_fence_gate[facing=" + (side == 0 ? "east" : "west") + "]");
				d.fill(a, 0, z + 3, b, 0, z + 3, "spruce_fence");
				d.set(side == 0 ? a : b, 0, z, "water_cauldron[level=3]");
				d.resident(a + 1, 0, z + 1, rng.pick(stock), true);
				if (rng.chance(0.6)) {
					d.resident(a + 1, 0, z + 1, "chicken", true);
				}
			}
		}
		d.put(cx - 2, 0, z0 + 1, "sacks", Draft.S);
		d.put(cx + 2, 0, z0 + 1, "wheelbarrow", Draft.S);
		for (int z = z0 + 4; z < z1; z += 4) {
			d.hang(cx, 4, z, Furnish.lantern(true));
		}
		d.set(cx + 3, 0, z0 - 1, "hay_block[axis=x]");
		d.set(cx + 4, 0, z0 - 1, "hay_block[axis=z]");
		d.set(cx + 3, 1, z0 - 1, "hay_block[axis=x]");
		d.set(x0, 0, z0 - 1, "handcart", Draft.N);
		for (int z = 0; z < z0; z++) {
			d.fill(cx - 1, -1, z, cx + 1, -1, z, "trodden_path*3|gravel_path");
		}
	}

	// ------------------------------------------------------------------ windmill

	static void windmill(Draft d, Style s) {
		int c = d.w / 2, cz = d.d / 2 + 1;
		int height = 15;
		for (int y = -1; y <= height; y++) {
			double r = 4.7 - 1.7 * Math.max(0, y) / height;
			for (int x = -5; x <= 5; x++) {
				for (int z = -5; z <= 5; z++) {
					double q = Math.hypot(x, z);
					if (q > r + 0.3) {
						continue;
					}
					boolean edge = q > r - 0.8;
					if (y == -1) {
						d.set(c + x, y, cz + z, "flagstones");
						d.foot(c + x, cz + z, c + x, cz + z, s.base());
					} else if (edge) {
						d.set(c + x, y, cz + z, Draft.mat(y < 3 ? s.base() : "whitewashed_bricks*5|plaster_white*2|fieldstone"));
					} else {
						boolean floor = y == 4 || y == 9;
						d.set(c + x, y, cz + z, floor ? Draft.s("oak_planks") : Draft.AIR);
					}
				}
			}
		}
		// Cap.
		for (int i = 0; i <= 4; i++) {
			double r = 4.1 - i;
			for (int x = -5; x <= 5; x++) {
				for (int z = -5; z <= 5; z++) {
					double q = Math.hypot(x, z);
					if (q <= r + 0.3) {
						d.set(c + x, height + 1 + i, cz + z, i < 4 && q <= r - 0.9 ? Draft.AIR : Draft.s("shingle_roof"));
					}
				}
			}
		}
		// Sails on a windshaft: four lattice blades set at a slight angle.
		int hub = 12, zf = cz - 5;
		d.fill(c, hub, zf, c, hub, cz - 3, "stripped_oak_log[axis=z]");
		double turn = d.rng.range(0.2, 1.3);
		for (int b = 0; b < 4; b++) {
			double a = turn + b * Math.PI / 2;
			double ux = Math.cos(a), uy = Math.sin(a);
			for (double q = 0; q <= 9; q += 0.5) {
				int x = c + (int) Math.round(ux * q), y = hub + (int) Math.round(uy * q);
				d.set(x, y, zf, "oak_fence");
				if (q >= 2) {
					for (int k = 1; k <= 2; k++) {
						int lx = c + (int) Math.round(ux * q - uy * k), ly = hub + (int) Math.round(uy * q + ux * k);
						if (d.open(lx, ly, zf) && ly > 1) {
							d.set(lx, ly, zf, "white_wool");
						}
					}
				}
			}
		}
		d.set(c, hub, zf, "stripped_oak_log[axis=z]");
		// Inside: millstones, sacks, ladder.
		for (int y = 0; y <= 9; y++) {
			d.set(c + 2, y, cz, "ladder", Draft.W);
		}
		d.fill(c, 0, cz, c, 8, cz, "timber_post");
		d.set(c, 5, cz, "smooth_stone");
		d.set(c, 10, cz, "smooth_stone");
		d.set(c - 1, 5, cz, "smooth_stone_slab");
		d.set(c - 2, 0, cz + 1, "sacks", Draft.N);
		d.set(c - 2, 0, cz, "sacks", Draft.E);
		d.set(c - 1, 0, cz + 2, "barrel[facing=up]");
		d.loot(c - 1, 0, cz + 2, "kitchen");
		d.set(c + 1, 0, cz + 2, "composter");
		d.set(c, 3, cz + 1, Furnish.lantern(true));
		int front = cz - 5;
		for (int z = cz - 5; z <= cz - 3; z++) {
			if (d.get(c, 0, z) != null && !d.air(c, 0, z)) {
				front = z;
				d.set(c, 0, z, Draft.AIR);
				d.set(c, 1, z, Draft.AIR);
			}
		}
		d.door(c, 0, front, s.door(), Draft.N);
		for (int z = 0; z < front; z++) {
			d.set(c, -1, z, "gravel_path");
		}
		for (int y : new int[] {6, 11}) {
			for (Direction f : new Direction[] {Draft.E, Draft.W, Draft.S}) {
				for (int q = 2; q <= 5; q++) {
					int x = c + f.getStepX() * q, z = cz + f.getStepZ() * q;
					if (d.solid(x, y, z)) {
						d.set(x, y, z, "cottage_window_pane");
					}
				}
			}
		}
	}

	// ------------------------------------------------------------------ open land

	static void field(Draft d, Style s, Region r) {
		Rng rng = d.rng;
		String crop = rng.pick("wheat", "wheat", "carrots", "potatoes", "beetroots", "pumpkin");
		int ditch = d.w / 2;
		for (int x = 0; x < d.w; x++) {
			for (int z = 0; z < d.d; z++) {
				boolean edge = x == 0 || z == 0 || x == d.w - 1 || z == d.d - 1;
				d.foot(x, z, x, z, "dirt");
				if (edge) {
					if (x == d.w / 2 + 2 && z == 0) {
						d.set(x, 0, z, Houses.gateOf(s.wood()));
					} else {
						d.set(x, 0, z, s.fence().equals("picket_fence") ? "wattle_fence" : s.fence());
					}
					d.set(x, -1, z, "grass_block");
				} else if (Math.abs(x - ditch) % 8 == 0) {
					d.set(x, -1, z, "water");
					d.set(x, 0, z, Draft.AIR);
				} else if (z == 1 || x == 1) {
					d.set(x, -1, z, rng.chance(0.7) ? "trodden_path" : "coarse_dirt");
					d.set(x, 0, z, Draft.AIR);
				} else {
					d.set(x, -1, z, "farmland[moisture=7]");
					if (crop.equals("pumpkin")) {
						d.set(x, 0, z, rng.chance(0.16) ? "pumpkin" : rng.chance(0.5) ? "pumpkin_stem[age=7]" : "air");
						if (d.get(x, 0, z).is(net.minecraft.world.level.block.Blocks.PUMPKIN)) {
							d.set(x, -1, z, "dirt");
						}
					} else {
						BlockState c = Draft.s(crop);
						CropBlock b = (CropBlock) c.getBlock();
						int max = b.getMaxAge();
						d.set(x, 0, z, b.getStateForAge(rng.chance(0.8) ? max : rng.range(max / 2, max)));
					}
				}
			}
		}
		int sx = ditch + 3, sz = d.d / 2;
		d.set(sx, -1, sz, "dirt");
		d.set(sx, 0, sz, "scarecrow", Draft.N);
		d.set(1, 0, 1, "composter");
		if (rng.chance(0.5)) {
			d.set(d.w - 2, 0, 1, "wheelbarrow", Draft.W);
			d.set(d.w - 2, -1, 1, "coarse_dirt");
		}
	}

	static void garden(Draft d, Style s, Region r) {
		Rng rng = d.rng;
		int cx = d.w / 2, cz = d.d / 2;
		for (int x = 0; x < d.w; x++) {
			for (int z = 0; z < d.d; z++) {
				boolean edge = x == 0 || z == 0 || x == d.w - 1 || z == d.d - 1;
				d.foot(x, z, x, z, "dirt");
				d.set(x, -1, z, "grass_block");
				if (edge && !(z == 0 && x == cx)) {
					d.set(x, 0, z, r.isArid() ? "sagebrush" : "boxwood");
				} else if (x == cx || z == cz) {
					d.set(x, -1, z, Draft.mat(s.paving()));
				} else if (rng.chance(0.75)) {
					String[] f = r.isArid() ? new String[] {"agave", "desert_marigold", "yucca", "sagebrush"} : new String[] {"lavender", "daisy", "hydrangea", "delphinium", "wild_rose", "field_poppy", "buttercup", "yarrow"};
					Houses.plant(d, x, 0, z, f[(x < cx ? 0 : 2) + (z < cz ? 0 : 1) + (f.length > 4 ? (int) (d.plan.x0 & 1) * 4 : 0)]);
				}
			}
		}
		d.set(cx, 0, cz, rng.pick("garden_statue", "birdbath", "beehive_skep"), Draft.N);
		if (d.w > 7) {
			d.put(cx + 1, 0, cz, "park_bench", Draft.W);
			d.set(cx + 2, 0, cz, "park_bench", Draft.W);
		}
	}

	static void square(Draft d, Style s, Region r) {
		Rng rng = d.rng;
		int c = d.w / 2, rad = c;
		Mat pave = Draft.mat(r.isArid() ? "smooth_sandstone*3|cut_sandstone*3|terracotta_tiles" : "cobble_setts*6|mossy_cobble_setts*2|flagstones*2");
		for (int x = 0; x < d.w; x++) {
			for (int z = 0; z < d.d; z++) {
				double q = Math.hypot(x - c, z - c);
				if (q <= rad + 0.4) {
					d.set(x, -1, z, q > rad - 0.6 ? Draft.mat("flagstones") : pave);
					d.foot(x, z, x, z, "dirt");
					d.set(x, 0, z, Draft.AIR);
					d.set(x, 1, z, Draft.AIR);
					d.set(x, 2, z, Draft.AIR);
				}
			}
		}
		if (rng.chance(0.55)) {
			fountain(d, c, c, s);
		} else {
			well(d, c, c, s);
		}
		// Market stalls around the edge.
		String[] cloth = {"red_wool", "blue_wool", "green_wool", "yellow_wool", "orange_wool"};
		int stalls = 0;
		for (int[] p : new int[][] {{3, 3, 0}, {d.w - 6, 3, 0}, {3, d.d - 5, 2}, {d.w - 6, d.d - 5, 2}}) {
			if (!rng.chance(0.8) || stalls >= 3) {
				continue;
			}
			stalls++;
			Draft q = d.sub(p[0], 0, p[1], 3, 2, p[2] == 0 ? 2 : 0);
			String c1 = cloth[rng.below(cloth.length)];
			for (int x = 0; x < 3; x++) {
				q.set(x, 0, 0, "market_goods", Draft.N);
				q.set(x, 2, 0, x % 2 == 0 ? c1 : "white_wool");
				q.set(x, 2, 1, x % 2 == 0 ? c1 : "white_wool");
			}
			for (int x : new int[] {0, 2}) {
				q.set(x, 0, 1, "timber_post");
				q.set(x, 1, 1, "timber_post");
			}
			q.set(1, 0, 1, "small_crate", Draft.N);
			q.loot(1, 0, 1, "market");
		}
		d.put(c, 0, 1, "sign_post_double", Draft.N);
		for (int[] p : new int[][] {{c - 4, 1}, {c + 4, 1}, {c - 4, d.d - 2}, {c + 4, d.d - 2}}) {
			d.set(p[0], 0, p[1], "street_lamp_base");
			d.set(p[0], 1, p[1], "street_lamp_post");
			d.set(p[0], 2, p[1], "street_lantern[lit=true]");
		}
		d.put(1, 0, c - 1, "park_bench", Draft.E);
		d.put(1, 0, c, "park_bench", Draft.E);
		d.put(d.w - 2, 0, c - 1, "park_bench", Draft.W);
		d.put(d.w - 2, 0, c, "park_bench", Draft.W);
		d.put(1, 0, c + 2, "planter", Draft.E);
		d.put(d.w - 2, 0, c + 2, "planter", Draft.W);
		d.resident(c + 3, 0, c + 3, "iron_golem", true);
		d.resident(c - 3, 0, c + 2, "cat", true);
	}

	private static void fountain(Draft d, int cx, int cz, Style s) {
		String rim = s.flat() ? "cut_sandstone" : "limestone_ashlar";
		String cap = s.flat() ? "cut_sandstone_slab" : "limestone_ashlar_slab";
		for (int x = -3; x <= 3; x++) {
			for (int z = -3; z <= 3; z++) {
				double q = Math.hypot(x, z);
				if (q <= 3.4) {
					d.set(cx + x, -1, cz + z, rim);
					d.set(cx + x, 0, cz + z, q > 2.4 ? Draft.s(rim) : Draft.s("water"));
				}
			}
		}
		d.set(cx, 0, cz, rim);
		d.set(cx, 1, cz, rim);
		for (Direction f : Draft.SIDES) {
			d.set(cx + f.getStepX(), 1, cz + f.getStepZ(), cap + "[type=top,waterlogged=true]");
		}
		d.set(cx, 2, cz, "garden_statue");
	}

	private static void well(Draft d, int cx, int cz, Style s) {
		String m = s.base();
		d.walls(cx - 1, -6, cz - 1, cx + 1, 0, cz + 1, m);
		d.fill(cx, -6, cz, cx, -2, cz, "water");
		d.set(cx, -7, cz, "stone");
		d.set(cx, -1, cz, Draft.AIR);
		d.set(cx, 0, cz, Draft.AIR);
		for (int x : new int[] {-1, 1}) {
			d.set(cx + x, 1, cz, "timber_post");
			d.set(cx + x, 2, cz, "timber_post");
		}
		d.set(cx, 2, cz, Houses.beam("stripped_oak_log", Direction.Axis.X));
		d.set(cx, 1, cz, "iron_chain");
		String roof = s.flat() ? "terracotta_roof" : s.roof();
		Roofs q = new Roofs(d, roof);
		q.gable(cx - 1, cz - 1, cx + 1, cz + 1, 2, true, 1, 1, null);
		q.build(99);
		d.set(cx + 2, 0, cz, "water_cauldron[level=3]");
	}

	static BlockState lit(String id) {
		BlockState b = Draft.s(id);
		return b.hasProperty(BlockStateProperties.LIT) ? b.setValue(BlockStateProperties.LIT, true) : b;
	}
}
