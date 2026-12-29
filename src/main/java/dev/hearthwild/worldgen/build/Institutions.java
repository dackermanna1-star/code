package dev.hearthwild.worldgen.build;

import dev.hearthwild.landscape.Region;
import dev.hearthwild.landscape.Rng;
import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.List;
import net.minecraft.core.Direction;

/** Hospital, school, housing estate and research laboratory. */
final class Institutions {
	private Institutions() {
	}

	/** Cycles through a shuffled list of room types so that floors differ but nothing is over-represented. */
	static final class Deck {
		private final Rng rng;
		private final List<String> cards;
		private final ArrayDeque<String> left = new ArrayDeque<>();

		Deck(Rng rng, String... cards) {
			this.rng = rng;
			this.cards = new java.util.ArrayList<>(Arrays.asList(cards));
		}

		String draw(int space) {
			for (int i = 0; i < 6; i++) {
				if (left.isEmpty()) {
					rng.shuffle(cards);
					left.addAll(cards);
				}
				String c = left.poll();
				if (Wing.width(c) <= space) {
					return c;
				}
				left.addLast(c);
				if (i == 5) {
					break;
				}
			}
			return "store";
		}
	}

	// ------------------------------------------------------------------ hospital

	static void hospital(Draft d, Region region) {
		Rng rng = d.rng;
		Look look = Look.hospital();
		Grounds g = new Grounds(d, region);
		// Main block across the lot with a rear wing forming a T.
		int mw = 75, mx = (d.w - mw) / 2, mz = 26, md = 19;
		int cx = mx + mw / 2;
		Deck wards = new Deck(rng, "ward", "ward", "ward", "ward", "nurse", "toilets", "store", "doctor", "isolation", "ward");
		Deck clinic = new Deck(rng, "doctor", "doctor", "nurse", "toilets", "office", "archive", "canteen", "doctor");
		Deck theatre = new Deck(rng, "surgery", "surgery", "nurse", "store", "lab", "toilets", "surgery");
		Deck below = new Deck(rng, "morgue", "boiler", "laundry", "store", "archive", "store", "kitchen");
		Draft main = d.sub(mx, 0, mz, mw, md, 0);
		Wing a = new Wing(main, look, 4, 1, (s, front, x, left) -> s < 0 ? below.draw(left) : s == 0 ? clinic.draw(left) : s == 2 ? theatre.draw(left) : wards.draw(left));
		a.fix(false, 1, "stairs").fix(false, mw - 5, "stairs").fix(false, mw / 2 + 6, "lift").fix(true, mw / 2 - 4, "lobby", 0, 0);
		a.build();
		// Rear wing, turned so that its corridor meets the main corridor through a link.
		int ww = 34;
		Draft rear = d.sub(cx - 9, 0, mz + md - 1, ww, 19, 1);
		Deck rooms = new Deck(rng, "ward", "nursery", "nurse", "ward", "toilets", "surgery", "store", "ward");
		Wing b = new Wing(rear, look, 3, 0, (s, front, x, left) -> rooms.draw(left));
		b.fix(false, ww - 5, "stairs");
		b.openWest = true;
		b.build();
		for (int s = 0; s < 3; s++) {
			// Cut the connection through the back rooms of the main block.
			int y = s * Wing.RISE;
			int z1 = mz + md - 1;
			for (int z = mz + 12; z <= z1; z++) {
				d.clear(cx - 1, y, z, cx + 1, y + 2, z);
				d.fill(cx - 1, y - 1, z, cx + 1, y - 1, z, look.hall());
				if (z > mz + 12 && z < z1) {
					d.fill(cx - 2, y, z, cx - 2, y + 2, z, look.upper());
					d.fill(cx + 2, y, z, cx + 2, y + 2, z, look.upper());
				}
				d.reserve(cx, y, z);
			}
		}
		// Red cross over the entrance and a helipad on the roof.
		int fx = cx;
		for (int[] c : new int[][] {{0, 0}, {-1, 0}, {1, 0}, {0, 1}, {0, -1}}) {
			d.set(fx + c[0], 18 + c[1] - 1, mz - 1, "red_concrete");
		}
		d.fill(fx - 3, 15, mz, fx + 3, 19, mz, "plaster_white");
		int hx = mx + 14, hy = 21;
		for (int x = -4; x <= 4; x++) {
			for (int z = -4; z <= 4; z++) {
				double q = Math.hypot(x, z);
				if (q < 4.6) {
					d.set(hx + x, hy, mz + 9 + z, q > 3.6 ? "yellow_concrete" : Math.abs(x) == 1 && Math.abs(z) <= 2 || z == 0 && x == 0 ? "white_concrete" : "concrete_formed");
				}
			}
		}
		// Forecourt: drive, ambulance bay, dead planters.
		g.pave(0, 6, d.w - 1, 11, Grounds.ASPHALT);
		g.pave(cx - 4, 0, cx + 4, mz - 1, Grounds.ASPHALT);
		g.pave(cx - 14, 12, cx + 14, mz - 1, Grounds.PAVING);
		g.parking(mx, 13, cx - 16, mz - 3, 0.35);
		g.parking(cx + 16, 13, mx + mw - 1, mz - 3, 0.2);
		d.put(cx - 9, 0, mz - 4, "wheelchair", Draft.E);
		g.car(cx + 7, 14, Draft.W);
		g.car(cx - 6, 9, Draft.E);
		g.bed(cx - 13, 13, cx - 8, 16);
		g.bed(cx + 8, 17, cx + 13, 20);
		for (int x : new int[] {cx - 10, cx + 10}) {
			d.put(x, 0, 22, "park_bench", Draft.N);
			d.put(x + 2, 0, 22, "waste_bin", Draft.N);
		}
		g.lamps(4, d.w - 5, 5, 16, Draft.S);
		g.pave(mx - 4, mz + md, mx + 14, mz + md + 14, Grounds.ASPHALT);
		d.put(mx + 2, 0, mz + md + 3, "dumpster", Draft.N);
		d.put(mx + 4, 0, mz + md + 3, "dumpster", Draft.N);
		d.put(mx + 6, 0, mz + md + 4, "garbage_bags", Draft.N);
		g.fence(false, cx, 5, 0.42);
		g.trees(16, 0.6);
		g.wild(0.62);
		d.journal(cx - 2, 0, mz + 3, Draft.S, Journal.of("Night Register", "Sister Halloran",
			"Ward 3, 2nd of the month.\n\nTwo more from the valley road. Same story: the lamps went out, then the wells turned sweet. I have moved the quiet ones upstairs.",
			"Ward 3, 5th.\n\nDr Voss has asked for the basement keys again. He says the old laundry lift is the only way to move them without upsetting families.\n\nI asked him: move them where?",
			"Ward 3, 9th.\n\nLast ambulance left at dusk. I am to lock the front doors and leave the lights on in the lobby. Voss says someone will come.\n\nNobody has come."));
	}

	// ------------------------------------------------------------------ school

	static void school(Draft d, Region region) {
		Rng rng = d.rng;
		Look look = Look.school();
		Grounds g = new Grounds(d, region);
		int mw = 63, mx = 10, mz = 22, md = 19;
		int cx = mx + 32;
		Deck deck = new Deck(rng, "classroom", "classroom", "classroom", "science", "toilets", "office", "classroom", "library", "store", "music");
		Wing a = new Wing(d.sub(mx, 0, mz, mw, md, 0), look, 3, 0, (s, front, x, left) -> deck.draw(left));
		a.fix(false, 1, "stairs").fix(false, mw - 5, "stairs").fix(true, mw / 2 - 3, "lobby", 0, 0);
		a.build();
		// Classroom wing to the rear on the left.
		int ww = 36;
		Deck deck2 = new Deck(rng, "classroom", "classroom", "toilets", "science", "office", "classroom");
		Wing b = new Wing(d.sub(mx, 0, mz + md - 1, ww, 19, 1), look, 2, 0, (s, front, x, left) -> deck2.draw(left));
		b.fix(true, ww - 5, "stairs");
		b.openWest = true;
		b.build();
		for (int s = 0; s < 2; s++) {
			int y = s * Wing.RISE, x = mx + 9;
			for (int z = mz + 12; z < mz + md; z++) {
				d.clear(x - 1, y, z, x + 1, y + 2, z);
				d.fill(x - 1, y - 1, z, x + 1, y - 1, z, look.hall());
				d.reserve(x, y, z);
			}
		}
		// Clock over the entrance.
		d.fill(cx - 3, 15, mz, cx + 3, 18, mz, look.wall());
		d.set(cx, 17, mz - 1, "wall_clock", Draft.N);
		gymnasium(d, mx + mw - 34, mz + md + 6, 34, 24, look);
		// Yard, sports court and bus loop.
		g.pave(0, 5, d.w - 1, 10, Grounds.ASPHALT);
		g.pave(cx - 3, 0, cx + 3, mz - 1, Grounds.PAVING);
		g.pave(cx - 18, 14, cx + 18, mz - 1, Grounds.PAVING);
		for (int x = cx - 16; x <= cx + 16; x += 8) {
			d.put(x, 0, 16, "park_bench", Draft.N);
			d.put(x + 1, 0, 16, "waste_bin", Draft.N);
		}
		int px = mx + 24, pz = mz + md + 4;
		g.pave(px, pz, mx + mw - 38, pz + 26, Grounds.ASPHALT);
		playground(d, px + 1, pz + 5);
		court(d, mx + mw + 5, mz, d.w - 3, mz + 28);
		for (int k = 0; k < 2; k++) {
			bus(d, 8 + k * 14, 7);
		}
		g.lamps(6, d.w - 6, 4, 18, Draft.S);
		g.fence(false, cx, 4, 0.36);
		g.trees(16, 0.65);
		g.wild(0.6);
		d.journal(cx + 2, 0, mz + 4, Draft.S, Journal.of("Class 4B: What I Will Do This Summer", "Edda, aged 9",
			"This summer I will build a raft with my brother and we will go down the river to the sea.\n\nMiss Orrin says the river is closed.",
			"I do not think you can close a river.\n\n(Nice work, Edda. Please take your things home today. All of them. - Miss O.)"));
	}

	private static void gymnasium(Draft d, int x0, int z0, int w, int l, Look look) {
		int x1 = x0 + w - 1, z1 = z0 + l - 1;
		d.fill(x0, -1, z0, x1, -1, z1, "polished_floorboards*6|parquet*2|worn_floorboards");
		d.foot(x0, z0, x1, z1, Look.CONCRETE);
		d.walls(x0, 0, z0, x1, 8, z1, look.wall());
		d.clear(x0 + 1, 0, z0 + 1, x1 - 1, 8, z1 - 1);
		for (int x = x0 + 3; x < x1; x += 6) {
			for (int z : new int[] {z0, z1}) {
				d.fill(x, 5, z, x + 2, 6, z, "industrial_window_pane");
			}
			for (int z = z0 + 1; z < z1; z++) {
				d.set(x - 1, 8, z, Houses.beam("steel_girder", Direction.Axis.Z));
			}
			d.fill(x - 1, 0, z0, x - 1, 8, z0, "limestone_ashlar");
			d.fill(x - 1, 0, z1, x - 1, 8, z1, "limestone_ashlar");
		}
		// Barrel roof.
		int mid = (z0 + z1) / 2;
		for (int z = z0; z <= z1; z++) {
			double t = (z - (z0 + z1) / 2.0) / (l / 2.0);
			double h = 9 + 3.2 * Math.sqrt(Math.max(0, 1 - t * t));
			int y = (int) Math.floor(h);
			for (int x = x0; x <= x1; x++) {
				d.set(x, y, z, h - y > 0.5 ? "rusted_corrugated_iron" : "corrugated_iron_slab[type=bottom]");
				if (x == x0 || x == x1) {
					d.fill(x, 9, z, x, y - 1, z, look.wall());
				} else {
					d.clear(x, 9, z, x, y - 1, z);
				}
			}
		}
		// Court markings, hoops, wall bars, benches.
		for (int x = x0 + 3; x <= x1 - 3; x++) {
			d.set(x, -1, z0 + 3, "white_concrete");
			d.set(x, -1, z1 - 3, "white_concrete");
		}
		for (int z = z0 + 3; z <= z1 - 3; z++) {
			d.set(x0 + 3, -1, z, "white_concrete");
			d.set(x1 - 3, -1, z, "white_concrete");
			d.set((x0 + x1) / 2, -1, z, "white_concrete");
		}
		for (int x : new int[] {x0 + 1, x1 - 1}) {
			Direction f = x == x0 + 1 ? Draft.E : Draft.W;
			d.fill(x, 3, mid - 1, x, 4, mid + 1, "white_concrete");
			d.set(x + f.getStepX(), 3, mid, "hopper");
		}
		Room r = d.room("gym", x0 + 1, z0 + 1, x1 - 1, z1 - 1, 0, 8);
		r.along("park_bench", 7);
		r.along("bare_mattress", 4);
		r.store("locker", "school", 3);
		r.along("tyre_stack", 1);
		r.mount("graffiti", 2);
		for (int x = x0 + 5; x < x1; x += 6) {
			d.set(x, 7, mid, "iron_chain");
			d.hang(x, 7, mid, "hanging_fluorescent_light");
		}
		d.worn(x0, 0, mid, "steel_door", Draft.W);
		d.worn((x0 + x1) / 2, 0, z0, "steel_door", Draft.N);
	}

	private static void playground(Draft d, int x, int z) {
		// Swings.
		for (int k : new int[] {0, 6}) {
			d.set(x + k, 0, z, "steel_post");
			d.set(x + k, 1, z, "steel_post");
			d.set(x + k, 2, z, "steel_post");
		}
		for (int k = 0; k <= 6; k++) {
			d.set(x + k, 3, z, Houses.beam("steel_girder", Direction.Axis.X));
		}
		for (int k : new int[] {2, 4}) {
			d.set(x + k, 2, z, "iron_chain");
			d.set(x + k, 1, z, "iron_chain");
			d.set(x + k, 0, z, k == 2 ? "oak_slab[type=top]" : "old_tyre");
		}
		// Slide.
		for (int y = 0; y < 3; y++) {
			d.set(x, y, z + 5, "steel_ladder", Draft.W);
			d.set(x + 1, y, z + 5, "steel_plate_small");
		}
		for (int k = 0; k < 3; k++) {
			d.set(x + 2 + k, 2 - k, z + 5, Draft.stair("steel_plate_stairs", Draft.W));
		}
		// Hopscotch and roundabout.
		for (int k = 0; k < 7; k++) {
			d.set(x + k, -1, z + 9, k % 2 == 0 ? "white_concrete" : "yellow_concrete");
		}
		for (int a = -1; a <= 1; a++) {
			for (int b = -1; b <= 1; b++) {
				d.set(x + 8 + a, 0, z + 5 + b, "rusted_plate_slab");
			}
		}
		d.set(x + 8, 1, z + 5, "steel_post");
	}

	private static void court(Draft d, int x0, int z0, int x1, int z1) {
		Grounds g = new Grounds(d, Region.BROADWOOD);
		g.pave(x0, z0, x1, z1, "green_concrete*3|asphalt_worn*2|asphalt_mossy");
		int mx = (x0 + x1) / 2;
		for (int x = x0; x <= x1; x++) {
			d.set(x, -1, (z0 + z1) / 2, "white_concrete");
		}
		for (int z : new int[] {z0 + 1, z1 - 1}) {
			d.fill(mx, 0, z, mx, 3, z, "steel_post");
			int s = z == z0 + 1 ? 1 : -1;
			d.fill(mx - 1, 3, z + s, mx + 1, 4, z + s, "white_concrete");
			d.set(mx, 3, z + 2 * s, "hopper");
		}
		for (int z = z0; z <= z1; z++) {
			if (z % 5 == 0) {
				d.fill(x1, 0, z, x1, 3, z, "steel_post");
			} else {
				d.fill(x1, 0, z, x1, 3, z, "chain_link_fence");
			}
		}
	}

	static void bus(Draft d, int x, int z) {
		String paint = "yellow_concrete";
		d.fill(x, 0, z - 1, x + 9, 0, z + 1, "steel_plate_small");
		for (int wx : new int[] {x + 1, x + 7}) {
			d.set(wx, 0, z - 1, "tyre_stack");
			d.set(wx, 0, z + 1, "tyre_stack");
		}
		d.walls(x, 1, z - 1, x + 9, 3, z + 1, paint);
		d.clear(x + 1, 1, z, x + 8, 2, z);
		for (int k = x + 1; k < x + 9; k++) {
			d.set(k, 2, z - 1, d.rng.chance(0.7) ? "industrial_window_pane" : "air");
			d.set(k, 2, z + 1, d.rng.chance(0.7) ? "industrial_window_pane" : "air");
			if (k % 2 == 0) {
				d.set(k, 1, z, "toppled_chair", Draft.W);
			}
		}
		d.fill(x, 2, z, x, 2, z, "industrial_window_pane");
		d.fill(x, 3, z - 1, x + 9, 3, z + 1, "yellow_concrete*3|rusted_plate");
		d.set(x + 1, 1, z - 1, Draft.AIR);
		d.set(x + 1, 0, z - 1, "steel_plate_slab");
	}

	// ------------------------------------------------------------------ apartments

	static void apartments(Draft d, Region region) {
		Rng rng = d.rng;
		Grounds g = new Grounds(d, region);
		int[][] blocks = {{6, 14, 0}, {d.w - 28, 22, 1}, {8, 56, 0}};
		int[] heights = {rng.range(6, 9), rng.range(5, 8), rng.range(5, 7)};
		g.pave(0, 4, d.w - 1, 9, Grounds.ASPHALT);
		for (int i = 0; i < 3; i++) {
			int len = 52;
			Draft f = d.sub(blocks[i][0], 0, blocks[i][1], len, 19, blocks[i][2]);
			tenement(f, heights[i], rng);
		}
		int cx = 32, cz = 42;
		g.pave(8, 36, 68, 52, Grounds.PAVING);
		playground(d, cx - 8, cz);
		g.bed(cx + 6, 40, cx + 14, 46);
		for (int x = 14; x < 66; x += 10) {
			d.put(x, 0, 38, "park_bench", Draft.S);
			d.put(x + 1, 0, 38, rng.pick("street_bin", "garbage_bags", "planter"), Draft.S);
		}
		// Washing lines.
		for (int z : new int[] {49, 51}) {
			d.fill(54, 0, z, 54, 1, z, "timber_post");
			d.fill(62, 0, z, 62, 1, z, "timber_post");
			for (int x = 55; x < 62; x++) {
				d.set(x, 1, z, rng.chance(0.5) ? "tripwire" : rng.pick("white_banner", "light_blue_banner", "red_banner", "gray_banner"));
			}
		}
		g.parking(d.w - 30, 12, d.w - 6, 20, 0.45);
		garages(d, d.w - 34, 76, 30);
		kiosk(d, 62, 13);
		g.lamps(5, d.w - 6, 3, 15, Draft.S);
		for (int i = 0; i < 6; i++) {
			d.put(rng.range(8, 66), 0, rng.range(36, 52), rng.pick("garbage_bag", "old_tyre", "open_box", "shopping_trolley", "toppled_chair"), Draft.SIDES[rng.below(4)]);
		}
		g.trees(14, 0.7);
		g.wild(0.55);
	}

	private static void tenement(Draft f, int storeys, Rng rng) {
		Look look = Look.tenement();
		int w = f.w;
		Wing b = new Wing(f, look, storeys, 0, (s, front, x, left) -> "flat");
		b.fix(false, 23, "stairs").fix(false, 28, "lift").fix(true, 23, "lobby", 0, 0);
		b.build();
		// Balconies on both long sides, many enclosed or used for storage.
		for (int s = 1; s < storeys; s++) {
			int y = s * Wing.RISE;
			for (int side = 0; side < 2; side++) {
				int z = side == 0 ? 0 : f.d - 1, out = side == 0 ? -1 : 1;
				for (int x = 3; x + 4 < w; x += 8) {
					if (!rng.chance(0.86)) {
						continue;
					}
					f.fill(x, y - 1, z + out, x + 4, y - 1, z + 2 * out, "concrete_raw*3|concrete_stained*2|concrete_cracked");
					for (int k = 0; k <= 4; k++) {
						f.set(x + k, y, z + 2 * out, k == 0 || k == 4 ? "concrete_raw" : "steel_railing");
					}
					f.set(x, y, z + out, "steel_railing");
					f.set(x + 4, y, z + out, "steel_railing");
					f.door(x + 2, y, z, "glazed_door", side == 0 ? Draft.N : Draft.S, rng.chance(0.4), false);
					f.set(x + 1 + rng.below(3), y, z + out, rng.pick("ac_unit", "flower_pot_clay", "stool", "small_crate", "dead_potted_plant", "wooden_chair"), side == 0 ? Draft.N : Draft.S);
					if (rng.chance(0.2)) {
						f.fill(x, y + 1, z + 2 * out, x + 4, y + 2, z + 2 * out, "industrial_window_pane");
						f.fill(x, y + 3, z + out, x + 4, y + 3, z + 2 * out, "rusted_corrugated_iron_slab");
					}
				}
			}
		}
	}

	private static void garages(Draft d, int x0, int z0, int w) {
		int z1 = Math.min(d.d - 3, z0 + 7);
		d.fill(x0, -1, z0, x0 + w, -1, z1, "concrete_stained*3|concrete_raw");
		d.foot(x0, z0, x0 + w, z1, Look.CONCRETE);
		d.walls(x0, 0, z0, x0 + w, 3, z1, "red_bricks*4|weathered_bricks*3");
		d.clear(x0 + 1, 0, z0 + 1, x0 + w - 1, 2, z1 - 1);
		d.fill(x0, 3, z0, x0 + w, 3, z1, "tar_roofing");
		for (int x = x0; x + 5 <= x0 + w; x += 5) {
			d.fill(x, 0, z0, x, 2, z1, "red_bricks*4|weathered_bricks*3");
			boolean open = d.rng.chance(0.45);
			d.fill(x + 1, 0, z0, x + 4, 2, z0, open ? "air" : d.rng.chance(0.5) ? "painted_corrugated_iron" : "rusted_corrugated_iron");
			if (!open) {
				// Forced at one side a long time ago.
				d.gap(x + 1 + d.rng.below(4), 0, z0, Draft.N);
			}
			Room r = d.room("garage", x + 1, z0 + 1, x + 4, z1 - 1, 0, 3);
			if (d.rng.chance(0.4)) {
				new Grounds(d, Region.BROADWOOD).car(x + 2, z0 + 3, Draft.N);
			}
			r.store("small_crate", "tools", 1);
			r.along("workbench_vice", 1);
			r.along("tyre_stack", 1);
			r.mount("wall_tools", 1);
		}
	}

	private static void kiosk(Draft d, int x, int z) {
		d.fill(x, -1, z, x + 5, -1, z + 4, "paving_slabs");
		d.foot(x, z, x + 5, z + 4, "concrete_raw");
		d.walls(x, 0, z, x + 5, 3, z + 4, "blue_siding*3|peeling_siding");
		d.clear(x + 1, 0, z + 1, x + 4, 2, z + 3);
		d.fill(x + 1, 1, z, x + 4, 2, z, "air");
		d.fill(x - 1, 3, z - 1, x + 6, 3, z + 5, "steel_plate_slab");
		Room r = d.room("kiosk", x + 1, z + 1, x + 4, z + 3, 0, 3);
		d.worn(x + 5, 0, z + 2, "steel_door", Draft.E);
		r.store("shop_shelf", "vending", 3);
		r.along("refrigerator", 1);
		d.set(x + 2, 1, z, "cash_register", Draft.N);
		d.set(x + 2, 4, z - 1, "neon_sign", Draft.N);
		d.set(x + 2, 4, z, "steel_plate");
	}

	// ------------------------------------------------------------------ laboratory

	static void laboratory(Draft d, Region region) {
		Rng rng = d.rng;
		Look look = Look.laboratory();
		Grounds g = new Grounds(d, region);
		int mw = 53, mx = (d.w - mw) / 2, mz = 24, md = 19, cx = mx + mw / 2;
		Deck up = new Deck(rng, "lab", "lab", "office", "meeting", "server", "toilets", "store", "lab", "archive");
		Deck low = new Deck(rng, "specimens", "lab", "isolation", "surgery", "plant", "specimens", "server", "store");
		Wing a = new Wing(d.sub(mx, 0, mz, mw, md, 0), look, 2, 3, (s, front, x, left) -> s < 0 ? low.draw(left) : up.draw(left));
		a.fix(false, 1, "stairs").fix(false, mw - 4, "lift").fix(true, mw / 2 - 4, "lobby", 0, 0);
		a.build();
		// The lowest level opens into a containment hall behind the building.
		containment(d, cx - 13, mz + md, 27, 24, -15);
		int hy = -15;
		d.gap(cx, hy, mz + md - 1, Draft.S);
		for (int z = mz + 11; z <= mz + md; z++) {
			d.clear(cx, hy, z, cx, hy + 1, z);
			d.reserve(cx, hy, z);
		}
		dome(d, mx + 8, mz + md + 14, 9);
		dish(d, mx + mw - 12, 10, mz + 9);
		// Approach.
		g.pave(cx - 3, 0, cx + 3, mz - 1, Grounds.ASPHALT);
		g.pave(0, 8, d.w - 1, 12, Grounds.ASPHALT);
		g.pave(cx - 12, 14, cx + 12, mz - 1, Grounds.PAVING);
		g.parking(cx + 14, 13, d.w - 6, mz - 2, 0.35);
		g.bed(cx - 11, 15, cx - 6, 19);
		d.fill(cx - 1, 0, 19, cx + 1, 0, 19, "concrete_formed");
		d.set(cx, 1, 19, "garden_statue");
		gatehouse(d, cx + 5, 2);
		d.set(cx - 3, 0, 3, "road_barrier", Draft.N);
		d.set(cx - 1, 0, 3, "road_barrier", Draft.N);
		g.lamps(5, d.w - 6, 7, 14, Draft.S);
		g.tank(d.w - 12, d.d - 14, 3.4, 7, "steel_plate*3|rusted_plate");
		g.tank(d.w - 21, d.d - 12, 3.4, 6, "steel_plate*3|rusted_plate");
		g.fence(true, cx, 4, 0.3);
		g.trees(10, 0.6);
		g.wild(0.55);
		d.journal(cx + 2, 0, mz + 3, Draft.S, Journal.of("Project Lantern, Bench Notes", "I. Marsh",
			"Day 40.\n\nThe culture responds to sound. Low notes make it glow; a slammed door makes it go dark for an hour. We have started wearing slippers.",
			"Day 52.\n\nIt has learned the lift chime.\n\nPlease stop using the lift.",
			"Day 53.\n\nLevel three is sealed. Whoever reads this: the hall is beautiful, and quiet, and you should keep it that way."));
	}

	private static void containment(Draft d, int x0, int z0, int w, int l, int y) {
		int x1 = x0 + w - 1, z1 = z0 + l - 1, h = 11;
		d.walls(x0, y - 1, z0, x1, y + h, z1, "concrete_formed*5|steel_plate*2|concrete_stained");
		d.fill(x0, y - 1, z0, x1, y - 1, z1, "steel_grating*2|tread_plate*3|concrete_stained");
		d.fill(x0, y - 2, z0, x1, y - 2, z1, "concrete_raw");
		d.fill(x0, y + h, z0, x1, y + h, z1, "concrete_formed*4|concrete_stained");
		d.clear(x0 + 1, y, z0 + 1, x1 - 1, y + h - 1, z1 - 1);
		int cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
		// A glass cylinder around something that has outgrown it.
		for (int a = -5; a <= 5; a++) {
			for (int b = -5; b <= 5; b++) {
				double q = Math.hypot(a, b);
				if (q <= 5.2 && q > 4.2) {
					for (int k = 0; k < h; k++) {
						boolean broken = Mat.smooth(5, a / 2.0, k / 2.5, b / 2.0) < 0.36;
						d.set(cx + a, y + k, cz + b, k == 0 || k == h - 1 ? Draft.s("steel_plate") : broken ? Draft.AIR : Draft.s("light_blue_stained_glass"));
					}
				} else if (q <= 4.2) {
					d.set(cx + a, y - 1, cz + b, "sculk");
					double t = Mat.smooth(9, a / 1.7, 0, b / 1.7);
					int k = (int) Math.floor((4.2 - q) * 1.4 * t);
					d.fill(cx + a, y, cz + b, cx + a, y + k, cz + b, "sculk*5|verdant_froglight");
				}
			}
		}
		Room r = d.room("lab", x0 + 1, z0 + 1, x1 - 1, z1 - 1, y, h);
		r.along("control_panel", 8);
		r.along("server_rack", 5);
		r.along("terminal", 3);
		r.along("gas_cylinder", 3);
		r.store("small_crate", "specimen", 3);
		r.mount("radiation_wall_sign", 3);
		r.mount("biohazard_wall_sign", 2);
		// Gantry around the cylinder at half height.
		int gy = y + 5;
		for (int x = x0 + 1; x < x1; x++) {
			for (int z = z0 + 1; z < z1; z++) {
				boolean ring = x <= x0 + 2 || x >= x1 - 2 || z <= z0 + 2 || z >= z1 - 2;
				if (ring) {
					d.set(x, gy, z, "steel_grating_slab[type=top]");
				}
				boolean rail = (x == x0 + 3 || x == x1 - 3) && z > z0 + 2 && z < z1 - 2 || (z == z0 + 3 || z == z1 - 3) && x > x0 + 2 && x < x1 - 2;
				if (rail) {
					d.set(x, gy + 1, z, "steel_railing");
					d.set(x, gy, z, "steel_grating_slab[type=top]");
				}
			}
		}
		for (int k = 0; k <= 5; k++) {
			d.set(x0 + 1, y + k, z0 + 1, "steel_ladder", Draft.S);
		}
		for (int x = x0 + 4; x < x1; x += 6) {
			for (int z = z0 + 4; z < z1; z += 6) {
				d.hang(x, y + h - 1, z, "fluorescent_light");
			}
		}
	}

	private static void dome(Draft d, int cx, int cz, int r) {
		// Glasshouse where the experiments got out of hand.
		for (int x = -r; x <= r; x++) {
			for (int z = -r; z <= r; z++) {
				double q = Math.hypot(x, z);
				if (q > r + 0.3) {
					continue;
				}
				d.set(cx + x, -1, cz + z, q > r - 1.1 ? "concrete_formed" : "mossy_ground");
				d.foot(cx + x, cz + z, cx + x, cz + z, "concrete_raw");
				for (int y = 0; y <= r; y++) {
					double e = Math.sqrt(x * x + z * z + y * y);
					if (e <= r + 0.4 && e > r - 0.6) {
						boolean rib = Math.floorMod((int) Math.round(Math.atan2(z, x) * 8 / Math.PI), 2) == 0 && q > 2 && y % 4 == 0;
						d.set(cx + x, y, cz + z, rib || y == 0 ? "steel_plate" : d.rng.chance(0.16) ? "air" : "curtain_wall_glass");
					} else if (e <= r - 0.6) {
						d.set(cx + x, y, cz + z, Draft.AIR);
					}
				}
				if (q < r - 1.5 && d.rng.chance(0.7)) {
					Houses.plant(d, cx + x, 0, cz + z, d.rng.pick("monstera", "banana_plant", "heliconia", "sword_fern", "glowcap", "wild_orchid", "giant_hogweed"));
				}
			}
		}
		for (int z = -r - 1; z <= -r + 2; z++) {
			d.clear(cx, 0, cz + z, cx, 1, cz + z);
		}
		Decay.plantTree(d.plan, d.rng, d.wx(cx + 1, cz + 2), d.wy(0), d.wz(cx + 1, cz + 2), Region.RAINFOREST, 0);
	}

	static void dish(Draft d, int cx, int y, int cz) {
		d.fill(cx, y, cz, cx, y + 3, cz, "steel_girder[axis=y]");
		for (int x = -4; x <= 4; x++) {
			for (int k = -4; k <= 4; k++) {
				double q = Math.hypot(x, k);
				if (q <= 4.3) {
					int depth = (int) Math.round(q * q / 9.0);
					d.set(cx + x, y + 6 + k, cz - depth + 1, q > 3.6 ? "steel_plate" : "white_concrete");
				}
			}
		}
		d.fill(cx, y + 6, cz - 3, cx, y + 6, cz, "steel_post[axis=z]");
		d.set(cx, y + 6, cz - 4, "redstone_lamp");
	}

	static void gatehouse(Draft d, int x, int z) {
		d.fill(x, -1, z, x + 4, -1, z + 4, "concrete_raw");
		d.foot(x, z, x + 4, z + 4, "concrete_raw");
		d.walls(x, 0, z, x + 4, 3, z + 4, "concrete_formed*3|concrete_stained");
		d.clear(x + 1, 0, z + 1, x + 3, 2, z + 3);
		d.fill(x + 1, 1, z, x + 3, 1, z, "industrial_window_pane");
		d.fill(x, 1, z + 1, x, 1, z + 3, "industrial_window_pane");
		d.fill(x - 1, 3, z - 1, x + 5, 3, z + 5, "concrete_raw_slab");
		d.fill(x, 3, z, x + 4, 3, z + 4, "concrete_raw");
		Room r = d.room("office", x + 1, z + 1, x + 3, z + 3, 0, 3);
		d.worn(x + 2, 0, z + 4, "steel_door", Draft.S);
		d.put(x + 1, 0, z + 1, "computer", Draft.S);
		d.put(x + 1, 0, z + 2, "office_chair", Draft.N);
		r.store("filing_cabinet", "office", 1);
		r.mount("wall_telephone", 1);
	}
}
