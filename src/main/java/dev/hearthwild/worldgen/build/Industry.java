package dev.hearthwild.worldgen.build;

import dev.hearthwild.landscape.Region;
import dev.hearthwild.landscape.Rng;
import net.minecraft.core.Direction;

/** Factory, military base, bunker and farmstead. */
final class Industry {
	private static final String BRICK = "red_bricks*5|weathered_bricks*3";
	private static final String IRON = "corrugated_iron*3|rusted_corrugated_iron*4";
	private static final String SLAB = "concrete_raw*3|concrete_stained*4|concrete_cracked*2";

	private Industry() {
	}

	// ------------------------------------------------------------------ factory

	static void factory(Draft d, Region region) {
		Rng rng = d.rng;
		Grounds g = new Grounds(d, region);
		int gate = d.w / 2;
		pressHall(d, 12, 30, 72, 41);
		boilerHouse(d, 12, 80, 24, 20);
		g.stack(46, 90, 48, 3.9, BRICK);
		warehouse(d, 94, 58, 42, 40);
		Institutions.Deck deck = new Institutions.Deck(rng, "office", "openoffice", "meeting", "archive", "lockers", "toilets", "canteen", "store", "office");
		Look look = new Look(BRICK, BRICK, "limestone_ashlar*3|concrete_stained", "industrial_window_pane", 4, 1, 2, "dado_green_lower", "dado_green", "institutional_wall*5|plaster_mouldy", "linoleum_grey*4|linoleum_torn", "worn_floorboards*3|parquet", "acoustic_ceiling*5|stained_acoustic_ceiling*3", "panelled_door", "limestone_ashlar_slab");
		Wing offices = new Wing(d.sub(96, 0, 26, 38, 19, 0), look, 3, 0, (s, front, x, left) -> deck.draw(left));
		offices.fix(false, 1, "stairs").fix(true, 14, "lobby", 0, 0).fix(true, 1, "executive", 2, 2);
		offices.build();
		// Process tanks and the pipe bridges that fed the works.
		g.tank(62, 84, 4.4, 11, "steel_plate*3|rusted_plate*3");
		g.tank(74, 84, 4.4, 9, "steel_plate*3|rusted_plate*3");
		g.tank(62, 97, 4.4, 9, "rusted_plate*3|steel_plate");
		g.tank(75, 98, 3.4, 13, "steel_plate*2|rusted_plate*3");
		pipeBridge(d, 36, 86, 58, 86, 6);
		pipeBridge(d, 66, 72, 66, 80, 8);
		pipeBridge(d, 84, 64, 94, 64, 7);
		waterTower(d, 124, 106);
		siding(d, 112);
		// Yard.
		g.pave(gate - 5, 0, gate + 5, 28, Grounds.ASPHALT);
		g.pave(8, 18, d.w - 8, 28, Grounds.ASPHALT);
		g.pave(85, 28, 93, 110, Grounds.ASPHALT);
		g.pave(8, 72, 92, 78, Grounds.ASPHALT);
		g.pave(8, 101, 92, 109, Grounds.ASPHALT);
		g.parking(96, 8, 132, 17, 0.4);
		Institutions.gatehouse(d, gate + 7, 4);
		truck(d, 30, 22, Draft.E);
		truck(d, 88, 48, Draft.S);
		for (int i = 0; i < 46; i++) {
			int x = rng.range(9, d.w - 10), z = rng.range(18, 109);
			d.put(x, 0, z, rng.pick("steel_drum", "rusted_drum", "fallen_drum", "pallet", "hazard_drum", "tyre_stack", "old_tyre", "concrete_rubble", "brick_rubble", "open_box", "scattered_papers", "oil_stain", "oil_stain", "rust_stain"), Draft.SIDES[rng.below(4)]);
		}
		for (int x = 100; x < 134; x += 9) {
			container(d, x, 101, rng);
		}
		g.lamps(12, d.w - 12, 17, 18, Draft.S);
		g.fence(true, gate, 5, 0.36);
		g.trees(16, 0.55);
		g.wild(0.6);
		d.journal(34, 7, 33, Draft.S, Journal.of("Shift Log, Line 2", "Foreman Tarrow",
			"Mon. Press 4 jammed again. Cleared it. Nothing in the die but a smooth grey stone, warm.",
			"Tue. Press 4 jammed. Same stone. I kept yesterday's in my desk and it is not there now.",
			"Wed. Told the owners. They sent a man in a good coat who paid for the stone in gold and asked how deep the foundations go.\n\nLast shift is Friday."));
	}

	/** The main shed: steel frame, saw-tooth roof lights, travelling crane and production lines. */
	private static void pressHall(Draft d, int x0, int z0, int w, int l) {
		Rng rng = d.rng;
		int x1 = x0 + w - 1, z1 = z0 + l - 1, h = 12;
		d.fill(x0, -1, z0, x1, -1, z1, SLAB);
		d.foot(x0, z0, x1, z1, SLAB);
		d.walls(x0, 0, z0, x1, h, z1, BRICK);
		d.clear(x0 + 1, 0, z0 + 1, x1 - 1, h + 4, z1 - 1);
		// Brick piers and tall industrial windows.
		for (int side = 0; side < 4; side++) {
			int n = side < 2 ? w : l;
			for (int i = 0; i < n; i++) {
				int x = side < 2 ? x0 + i : side == 2 ? x0 : x1, z = side == 0 ? z0 : side == 1 ? z1 : z0 + i;
				int k = i % 6;
				if (k != 0 && k != 5 && i < n - 1) {
					d.fill(x, 3, z, x, 8, z, "industrial_window_pane");
					d.set(x, 9, z, "limestone_ashlar");
					d.set(x, 2, z, "limestone_ashlar");
				}
			}
			for (int i = 0; i < n; i += 6) {
				int x = side < 2 ? x0 + i : side == 2 ? x0 - 1 : x1 + 1, z = side == 0 ? z0 - 1 : side == 1 ? z1 + 1 : z0 + i;
				if (d.open(x, 0, z)) {
					d.fill(x, 0, z, x, h - 2, z, BRICK);
					d.foot(x, z, x, z, BRICK);
				}
			}
		}
		// Saw-tooth roof: each tooth is a glazed riser and a shallow slope.
		for (int t = x0; t <= x1; t += 8) {
			for (int k = 0; k < 8 && t + k <= x1; k++) {
				int x = t + k;
				for (int z = z0; z <= z1; z++) {
					int y = h + 1 + (7 - k) / 2;
					boolean half = (7 - k) % 2 == 1;
					d.set(x, y, z, half ? rng.chance(0.55) ? "rusted_corrugated_iron" : "corrugated_iron" : rng.chance(0.55) ? "rusted_corrugated_iron_slab" : "corrugated_iron_slab");
					if (z == z0 || z == z1) {
						d.fill(x, h + 1, z, x, y - 1, z, BRICK);
					} else if (k == 0) {
						d.fill(x, h + 1, z, x, y - 1, z, (z - z0) % 5 == 0 ? "steel_girder[axis=y]" : "industrial_window_pane");
					} else {
						d.clear(x, h + 1, z, x, y - 1, z);
					}
				}
			}
			for (int z = z0 + 1; z < z1; z++) {
				d.set(t, h, z, Houses.beam("steel_girder", Direction.Axis.Z));
			}
		}
		// Columns carrying crane rails.
		int[] rows = {z0 + 11, z0 + l - 12};
		for (int x = x0 + 8; x < x1 - 2; x += 8) {
			for (int z : rows) {
				d.fill(x, 0, z, x, h - 1, z, "steel_girder[axis=y]");
				d.set(x, h, z, "steel_girder[axis=x]");
			}
		}
		for (int z : rows) {
			for (int x = x0 + 1; x < x1; x++) {
				d.set(x, 9, z, Houses.beam("steel_girder", Direction.Axis.X));
			}
		}
		int crane = x0 + 20 + rng.below(28);
		for (int z = rows[0]; z <= rows[1]; z++) {
			d.set(crane, 10, z, "yellow_concrete");
			d.set(crane + 1, 10, z, "yellow_concrete");
		}
		int hook = (rows[0] + rows[1]) / 2 + 2;
		d.set(crane, 9, hook, "steel_plate");
		for (int y = 5; y < 9; y++) {
			d.set(crane, y, hook, "iron_chain");
		}
		d.set(crane, 4, hook, "steel_plate_small");
		// Production lines: presses along conveyors in the central bay.
		for (int z : new int[] {rows[0] + 4, rows[1] - 4}) {
			for (int x = x0 + 6; x < x1 - 6; x++) {
				if (x % 16 < 13) {
					d.set(x, 0, z, "tread_plate_slab");
					d.set(x, 0, z + 1, "tread_plate_slab");
					if (rng.chance(0.14)) {
						d.set(x, 1, z, rng.pick("open_box", "cardboard_box", "steel_drum"), Draft.N);
						d.set(x, 0, z, "tread_plate");
					}
				}
			}
			for (int x = x0 + 8; x < x1 - 8; x += 5) {
				d.tall(x, 0, z - 1, "machine_press", "machine_press_top", Draft.S);
				if (rng.chance(0.6)) {
					d.put(x + 1, 0, z - 1, "control_panel", Draft.S);
				}
				if (rng.chance(0.6)) {
					d.tall(x + 2, 0, z + 2, "machine_press", "machine_press_top", Draft.N);
				}
			}
		}
		// Side bays: machine shop on one side, stores on the other.
		for (int x = x0 + 4; x < x1 - 3; x += 4) {
			d.put(x, 0, z1 - 5, rng.pick("lathe", "lathe", "workbench_vice", "generator"), Draft.N);
			d.put(x, 0, z1 - 2, rng.pick("workbench_vice", "metal_shelf", "steel_drum", "pallet"), Draft.N);
			if (rng.chance(0.4)) {
				d.put(x + 1, 0, z1 - 4, "stool", Draft.N);
			}
		}
		// Foreman's cabin on stilts, reached by a steel stair, joined to a catwalk.
		int cy = 6;
		int fx0 = x0 + 18, fx1 = fx0 + 11, fz1 = z0 + 7;
		for (int x : new int[] {fx0, fx1}) {
			d.fill(x, 0, fz1, x, cy - 1, fz1, "steel_girder[axis=y]");
		}
		d.fill(fx0, cy, z0 + 1, fx1, cy, fz1, "steel_plate");
		d.walls(fx0, cy + 1, z0 + 1, fx1, cy + 3, fz1, "steel_plate_small*3|painted_corrugated_iron*2");
		d.clear(fx0 + 1, cy + 1, z0 + 2, fx1 - 1, cy + 3, fz1 - 1);
		d.fill(fx0 + 1, cy + 2, fz1, fx1 - 1, cy + 2, fz1, "industrial_window_pane");
		d.fill(fx0, cy + 4, z0 + 1, fx1, cy + 4, fz1, "corrugated_iron");
		Room cabin = d.room("office", fx0 + 1, z0 + 2, fx1 - 1, fz1 - 1, cy + 1, 3);
		d.worn(fx1, cy + 1, fz1 - 2, "steel_door", Draft.E);
		for (int x = fx1 + 1; x < x1; x++) {
			for (int k = 0; k < 2; k++) {
				d.set(x, cy, fz1 - 2 - k, "steel_grating");
			}
			d.set(x, cy + 1, fz1 - 1, "steel_railing");
			d.set(x, cy, fz1 - 1, "steel_grating_slab[type=top]");
			if (x % 8 == 0) {
				d.fill(x, 0, fz1 - 1, x, cy - 1, fz1 - 1, "steel_post");
			}
		}
		d.flight(x1 - 8, 0, fz1 + 1, Draft.E, 7, 1, "steel_grating_stairs", null);
		d.set(x1 - 1, cy, fz1 + 1, "steel_grating");
		d.set(x1 - 1, cy, fz1, "steel_grating");
		d.set(x1 - 1, cy, fz1 - 1, "steel_grating");
		d.set(x1 - 1, cy + 1, fz1 - 1, Draft.AIR);
		cabin.store("filing_cabinet", "office", 2);
		cabin.along("workbench_vice", 1);
		cabin.along("terminal", 1);
		cabin.along("office_chair", 1);
		cabin.mount("danger_poster", 1);
		cabin.mount("wall_clock", 1);
		// Services under the roof and along the walls.
		for (int x = x0 + 1; x < x1; x++) {
			d.set(x, h - 2, z0 + 3, Wing.pipe("air_duct", Draft.E, Draft.W));
			d.set(x, h - 1, z1 - 2, Wing.pipe("large_green_pipe", Draft.E, Draft.W));
			d.set(x, h - 3, z1 - 1, Wing.pipe("rusted_pipe", Draft.E, Draft.W));
		}
		for (int x = x0 + 6; x < x1; x += 12) {
			d.fill(x, 1, z1 - 2, x, h - 2, z1 - 2, Mat.of(Wing.pipe("large_green_pipe", Direction.UP, Direction.DOWN)));
		}
		Room r = d.room("factory", x0 + 1, z0 + 1, x1 - 1, z1 - 1, 0, h);
		r.store("small_crate", "factory", 6);
		r.store("wooden_crate", "factory", 5);
		r.store("locker", "locker", 3);
		r.along("control_panel", 3);
		r.along("rusted_drum", 6);
		r.along("gas_cylinder", 4);
		r.mount("danger_poster", 3);
		r.mount("electrical_panel", 4);
		r.mount("warning_wall_sign", 3);
		r.mount("wall_tools", 4);
		r.mount("graffiti", 5);
		for (int x = x0 + 12; x < x1; x += 8) {
			for (int z : new int[] {rows[0] - 5, (rows[0] + rows[1]) / 2, rows[1] + 5}) {
				d.set(x, h - 1, z, "iron_chain");
				d.set(x, h - 2, z, "iron_chain");
				if (d.air(x, h - 3, z)) {
					d.set(x, h - 3, z, rng.chance(0.4) ? "fluorescent_light" : "dead_fluorescent_light");
				}
			}
		}
		// Great doors for vehicles.
		int m = (x0 + x1) / 2;
		for (int z : new int[] {z0, z1}) {
			d.fill(m - 3, 0, z, m + 3, 5, z, "air");
			d.fill(m - 3, 5, z, m + 3, 6, z, IRON);
			d.fill(m - 4, 0, z, m - 4, 6, z, "steel_girder[axis=y]");
			d.fill(m + 4, 0, z, m + 4, 6, z, "steel_girder[axis=y]");
			for (int k = 0; k < 7; k++) {
				if (rng.chance(0.55)) {
					d.fill(m - 3 + k, 3 + rng.below(2), z, m - 3 + k, 4, z, IRON);
				}
			}
			for (int x = m - 3; x <= m + 3; x++) {
				d.set(x, -1, z, "yellow_concrete");
			}
		}
		d.worn(x1, 0, z1 - 8, "steel_door", Draft.E);
		d.worn(x0, 0, z0 + 8, "steel_door", Draft.W);
	}

	private static void boilerHouse(Draft d, int x0, int z0, int w, int l) {
		int x1 = x0 + w - 1, z1 = z0 + l - 1, h = 12;
		d.fill(x0, -1, z0, x1, -1, z1, "tread_plate|concrete_stained*4");
		d.foot(x0, z0, x1, z1, SLAB);
		d.walls(x0, 0, z0, x1, h, z1, BRICK);
		d.clear(x0 + 1, 0, z0 + 1, x1 - 1, h - 1, z1 - 1);
		d.fill(x0 + 1, h, z0 + 1, x1 - 1, h, z1 - 1, "tar_roofing");
		d.walls(x0, h + 1, z0, x1, h + 1, z1, "limestone_ashlar_slab");
		for (int x = x0 + 3; x + 2 < x1; x += 5) {
			for (int z : new int[] {z0, z1}) {
				d.fill(x, 4, z, x + 2, 9, z, "industrial_window_pane");
			}
		}
		// Three large boilers with furnace fronts, steam drums and a shared flue.
		for (int k = 0; k < 3; k++) {
			int bx = x0 + 3 + k * 7;
			int bz0 = z0 + 7, bz1 = z1 - 3;
			d.fill(bx, 0, bz0, bx + 4, 1, bz1, "engineering_bricks");
			d.fill(bx, 2, bz0, bx + 4, 5, bz1, "rusted_plate*3|steel_plate*2");
			d.fill(bx + 1, 6, bz0, bx + 3, 6, bz1, "rusted_plate*3|steel_plate*2");
			d.set(bx + 1, 0, bz0, "blast_furnace[facing=north]");
			d.set(bx + 3, 0, bz0, "blast_furnace[facing=north]");
			d.set(bx + 2, 3, bz0 - 1, "electrical_panel", Draft.N);
			d.set(bx + 2, 0, bz0 - 1, "control_panel", Draft.N);
			for (int y = 7; y <= 9; y++) {
				d.set(bx + 2, y, bz0 + 3, Wing.pipe("large_steel_pipe", Direction.UP, Direction.DOWN));
			}
			d.set(bx + 2, 10, bz0 + 3, Wing.pipe("large_steel_pipe", Direction.DOWN, Draft.E, Draft.W));
		}
		for (int x = x0 + 1; x < x1; x++) {
			if (d.air(x, 10, z0 + 10)) {
				d.set(x, 10, z0 + 10, Wing.pipe("large_steel_pipe", Draft.E, Draft.W));
			}
		}
		// Coal bunker.
		for (int x = x0 + 1; x < x0 + 5; x++) {
			for (int z = z0 + 1; z < z0 + 4; z++) {
				d.fill(x, 0, z, x, d.rng.below(3), z, "coal_block*2|gravel");
			}
		}
		Room r = d.room("plant", x0 + 1, z0 + 1, x1 - 1, z0 + 5, 0, 4);
		r.store("small_crate", "tools", 2);
		r.along("wheelbarrow", 1);
		r.along("rusted_drum", 2);
		r.mount("wall_tools", 2);
		r.mount("danger_poster", 1);
		d.hang((x0 + x1) / 2, h - 1, z0 + 4, "fluorescent_light");
		d.fill((x0 + x1) / 2 - 1, 0, z0, (x0 + x1) / 2 + 1, 3, z0, "air");
		d.worn(x1, 0, z0 + 3, "steel_door", Draft.E);
	}

	private static void warehouse(Draft d, int x0, int z0, int w, int l) {
		Rng rng = d.rng;
		int x1 = x0 + w - 1, z1 = z0 + l - 1, h = 9;
		d.fill(x0, -1, z0, x1, -1, z1, SLAB);
		d.foot(x0, z0, x1, z1, SLAB);
		d.walls(x0, 0, z0, x1, 1, z1, BRICK);
		d.walls(x0, 2, z0, x1, h, z1, IRON);
		d.clear(x0 + 1, 0, z0 + 1, x1 - 1, h, z1 - 1);
		// Low-pitched roof along the length.
		for (int z = z0 - 1; z <= z1 + 1; z++) {
			for (int x = x0 - 1; x <= x1 + 1; x++) {
				int in = Math.min(x - x0 + 1, x1 + 1 - x);
				int y = h + 1 + in / 4;
				d.set(x, y, z, in % 4 >= 2 ? rng.chance(0.5) ? "rusted_corrugated_iron" : "corrugated_iron" : rng.chance(0.5) ? "rusted_corrugated_iron_slab" : "corrugated_iron_slab");
				if (x >= x0 && x <= x1) {
					if (z == z0 || z == z1) {
						d.fill(x, h + 1, z, x, y - 1, z, IRON);
					} else if (z > z0 && z < z1) {
						d.clear(x, h + 1, z, x, y - 1, z);
					}
				}
			}
		}
		for (int z = z0 + 6; z < z1; z += 7) {
			for (int x : new int[] {x0 + 1, x1 - 1, (x0 + x1) / 2}) {
				d.fill(x, 0, z, x, h, z, "steel_girder[axis=y]");
			}
			for (int x = x0 + 1; x < x1; x++) {
				d.set(x, h, z, Houses.beam("steel_girder", Direction.Axis.X));
			}
		}
		// Pallet racking four levels high.
		for (int x = x0 + 5; x < x1 - 4; x += 7) {
			for (int z = z0 + 9; z < z1 - 3; z++) {
				boolean upright = (z - z0) % 4 == 1;
				for (int y = 0; y < 7; y++) {
					for (int k = 0; k < 2; k++) {
						if (upright) {
							d.set(x + k, y, z, "steel_post");
						} else if (y % 2 == 1) {
							d.set(x + k, y, z, "steel_grating_slab[type=top]");
						} else if (rng.chance(0.62)) {
							String id = rng.pick("wooden_crate", "stacked_boxes", "cardboard_box", "steel_drum", "sacks", "small_crate", "open_box", "pallet");
							d.set(x + k, y, z, id, k == 0 ? Draft.W : Draft.E);
							if (rng.chance(0.2)) {
								d.loot(x + k, y, z, "warehouse");
							}
						} else {
							d.set(x + k, y, z, Draft.AIR);
						}
					}
				}
			}
		}
		Room r = d.room("warehouse", x0 + 1, z0 + 1, x1 - 1, z0 + 7, 0, 8);
		r.store("wooden_crate", "warehouse", 4);
		r.along("pallet", 4);
		r.along("stacked_boxes", 3);
		r.mount("danger_poster", 1);
		r.mount("graffiti", 2);
		for (int x = x0 + 8; x < x1; x += 8) {
			for (int z = z0 + 4; z < z1; z += 8) {
				d.hang(x, h - 1, z, rng.chance(0.4) ? "fluorescent_light" : "dead_fluorescent_light");
			}
		}
		// Loading dock on the front: raised lip, roller doors, tyre buffers.
		for (int k = 0; k < 4; k++) {
			int a = x0 + 4 + k * 10;
			d.fill(a, 0, z0, a + 4, 3, z0, k % 2 == 0 ? "air" : IRON);
			d.fill(a, 3, z0, a + 4, 4, z0, "steel_plate");
			d.set(a - 1, 0, z0 - 1, "tyre_stack");
			d.set(a + 5, 0, z0 - 1, "tyre_stack");
			d.set(a + 2, 5, z0 - 1, "wall_lantern", Draft.N);
		}
		d.worn(x0, 0, z1 - 4, "steel_door", Draft.W);
	}

	private static void pipeBridge(Draft d, int x0, int z0, int x1, int z1, int y) {
		boolean alongX = z0 == z1;
		int n = alongX ? x1 - x0 : z1 - z0;
		Direction a = alongX ? Draft.E : Draft.S;
		for (int i = 0; i <= n; i++) {
			int x = alongX ? x0 + i : x0, z = alongX ? z0 : z0 + i;
			int sx = alongX ? 0 : 1, sz = alongX ? 1 : 0;
			put(d, x, y, z, Houses.beam("steel_girder", a.getAxis()));
			put(d, x + 2 * sx, y, z + 2 * sz, Houses.beam("steel_girder", a.getAxis()));
			put(d, x, y + 1, z, Wing.pipe("large_green_pipe", a, a.getOpposite()));
			put(d, x + sx, y + 1, z + sz, Wing.pipe("lagged_pipe", a, a.getOpposite()));
			put(d, x + 2 * sx, y + 1, z + 2 * sz, Wing.pipe("large_steel_pipe", a, a.getOpposite()));
			if (i % 6 == 3) {
				for (int h = 0; h < y; h++) {
					put(d, x, h, z, Draft.s("steel_girder[axis=y]"));
					put(d, x + 2 * sx, h, z + 2 * sz, Draft.s("steel_girder[axis=y]"));
				}
				put(d, x + sx, y, z + sz, Houses.beam("steel_girder", a.getClockWise().getAxis()));
				d.foot(x, z, x, z, "concrete_raw");
				d.foot(x + 2 * sx, z + 2 * sz, x + 2 * sx, z + 2 * sz, "concrete_raw");
			}
		}
	}

	private static void put(Draft d, int x, int y, int z, net.minecraft.world.level.block.state.BlockState s) {
		if (d.open(x, y, z)) {
			d.set(x, y, z, s);
		}
	}

	static void waterTower(Draft d, int cx, int cz) {
		for (int[] c : new int[][] {{-3, -3}, {3, -3}, {-3, 3}, {3, 3}}) {
			d.fill(cx + c[0], 0, cz + c[1], cx + c[0], 16, cz + c[1], "steel_girder[axis=y]");
			d.foot(cx + c[0], cz + c[1], cx + c[0], cz + c[1], "concrete_raw");
		}
		for (int y : new int[] {5, 11, 16}) {
			for (int k = -2; k <= 2; k++) {
				d.set(cx + k, y, cz - 3, "steel_girder[axis=x]");
				d.set(cx + k, y, cz + 3, "steel_girder[axis=x]");
				d.set(cx - 3, y, cz + k, "steel_girder[axis=z]");
				d.set(cx + 3, y, cz + k, "steel_girder[axis=z]");
			}
		}
		for (int y = 17; y <= 25; y++) {
			double r = y >= 23 ? 4.6 - (y - 22) * 1.35 : 4.6;
			for (int x = -5; x <= 5; x++) {
				for (int z = -5; z <= 5; z++) {
					double q = Math.hypot(x, z);
					if (q <= r + 0.2) {
						boolean shell = q > r - 1.2 || y == 17 || y >= 23;
						d.set(cx + x, y, cz + z, shell ? Draft.mat("rusted_plate*4|steel_plate*2").at(d.wx(cx + x, cz + z), y, d.wz(cx + x, cz + z)) : y < 20 ? Draft.s("water") : Draft.AIR);
					}
				}
			}
		}
		for (int y = 0; y <= 16; y++) {
			d.set(cx, y, cz, Wing.pipe("large_steel_pipe", Direction.UP, Direction.DOWN));
			d.set(cx - 3, y, cz - 4, "steel_ladder", Draft.N);
		}
	}

	private static void siding(Draft d, int z) {
		for (int x = 4; x < d.w - 4; x++) {
			d.fill(x, -1, z - 1, x, -1, z + 1, "gravel*4|river_gravel*2|cobblestone");
			d.foot(x, z - 1, x, z + 1, "gravel");
			d.set(x, 0, z, d.rng.chance(0.93) ? "rail[shape=east_west]" : "air");
			d.set(x, 0, z - 1, Draft.AIR);
			d.set(x, 0, z + 1, Draft.AIR);
		}
		d.set(3, 0, z, "road_barrier", Draft.E);
		for (int k = 0; k < 3; k++) {
			// Abandoned goods wagons.
			int x = 20 + k * 13;
			for (int i : new int[] {1, 2, 7, 8}) {
				d.set(x + i, 0, z, "rusted_plate");
			}
			d.fill(x, 1, z - 1, x + 9, 1, z + 1, "steel_plate_small*2|rusted_plate*3");
			d.walls(x, 2, z - 1, x + 9, 3, z + 1, k == 1 ? "air" : "worn_floorboards*3|rusted_corrugated_iron");
			if (k != 1) {
				d.clear(x + 1, 2, z, x + 8, 3, z);
				d.fill(x, 4, z - 1, x + 9, 4, z + 1, "rusted_corrugated_iron_slab");
				d.clear(x + 4, 2, z - 1, x + 5, 3, z - 1);
				d.set(x + 7, 2, z, "wooden_crate", Draft.N);
				d.loot(x + 7, 2, z, "warehouse");
			} else {
				for (int i = 1; i < 9; i += 2) {
					d.set(x + i, 2, z, d.rng.pick("steel_drum", "wooden_crate", "rusted_drum", "timber_beam[axis=x]"));
				}
			}
		}
	}

	static void container(Draft d, int x, int z, Rng rng) {
		String c = rng.pick("red_terracotta", "cyan_terracotta", "green_terracotta", "orange_terracotta", "rusted_corrugated_iron", "painted_corrugated_iron");
		if (!d.open(x, 0, z) || !d.open(x + 2, 0, z + 7)) {
			return;
		}
		d.fill(x, 0, z, x + 2, 2, z + 7, c.contains("terracotta") ? c + "*3|rusted_corrugated_iron" : c);
		d.clear(x + 1, 0, z + 1, x + 1, 1, z + 6);
		if (rng.chance(0.6)) {
			d.clear(x + 1, 0, z, x + 1, 1, z);
			d.set(x + 1, 0, z + 5, "wooden_crate", Draft.N);
			d.loot(x + 1, 0, z + 5, "warehouse");
			d.set(x + 1, 0, z + 6, "stacked_boxes", Draft.N);
		}
		d.foot(x, z, x + 2, z + 7, "gravel");
	}

	/** An articulated lorry left where it stood. */
	static void truck(Draft d, int x, int z, Direction f) {
		truck(d, x, z, f, d.rng.pick("green_terracotta", "cyan_terracotta", "red_terracotta"));
	}

	private static void truck(Draft d, int x, int z, Direction f, String paint) {
		Draft t = d.sub(f == Draft.E || f == Draft.W ? x - 7 : x - 1, 0, f == Draft.E || f == Draft.W ? z - 1 : z - 7, 3, 14, switch (f) { case EAST -> 1; case SOUTH -> 2; case WEST -> 3; default -> 0; });
		if (!t.open(0, 1, 0) || !t.open(2, 1, 13)) {
			return;
		}
		for (int wz : new int[] {1, 5, 10, 12}) {
			t.set(0, 0, wz, "tyre_stack");
			t.set(2, 0, wz, "tyre_stack");
			t.set(1, 0, wz, "steel_plate_small");
		}
		t.fill(0, 1, 0, 2, 1, 3, paint);
		t.fill(0, 2, 1, 2, 2, 3, paint);
		t.fill(0, 2, 1, 2, 2, 1, "industrial_window_pane");
		t.fill(0, 3, 1, 2, 3, 3, paint);
		t.set(1, 2, 2, "armchair", Draft.N);
		t.set(0, 1, 0, "steel_plate_small");
		t.set(2, 1, 0, "steel_plate_small");
		t.fill(0, 1, 4, 2, 1, 13, "steel_plate_small");
		t.walls(0, 2, 5, 2, 4, 13, "rusted_corrugated_iron*2|corrugated_iron*3");
		t.clear(1, 2, 6, 1, 3, 13);
		t.fill(0, 5, 5, 2, 5, 13, "corrugated_iron_slab");
		t.set(1, 2, 7, "stacked_boxes", Draft.S);
		t.set(1, 2, 9, "wooden_crate", Draft.S);
		t.loot(1, 2, 9, "warehouse");
	}

	// ------------------------------------------------------------------ military base

	static void military(Draft d, Region region) {
		Rng rng = d.rng;
		Grounds g = new Grounds(d, region);
		int gate = d.w / 2;
		Look look = Look.barracks();
		for (int k = 0; k < 2; k++) {
			Institutions.Deck deck = new Institutions.Deck(rng, "dormitory", "dormitory", "lockers", "showers", "dormitory", "store", "toilets");
			Wing b = new Wing(d.sub(10, 0, 24 + k * 27, 46, 19, 0), look, 2, 0, (s, front, x, left) -> deck.draw(left));
			b.fix(false, 1, "stairs");
			b.build();
		}
		Institutions.Deck hq = new Institutions.Deck(rng, "command", "office", "meeting", "server", "archive", "armoury", "toilets", "canteen", "office");
		Wing h = new Wing(d.sub(76, 0, 22, 46, 19, 0), look, 3, 1, (s, front, x, left) -> s < 0 ? x < 20 ? "armoury" : "command" : hq.draw(left));
		h.fix(false, 1, "stairs").fix(true, 18, "lobby", 0, 0);
		h.build();
		hangar(d, 70, 52, 46, 38, region);
		mast(d, 122, 48, 42);
		for (int k = 0; k < 2; k++) {
			magazine(d, 12 + k * 22, 84, region);
		}
		// Landing pad.
		for (int x = -7; x <= 7; x++) {
			for (int z = -7; z <= 7; z++) {
				double q = Math.hypot(x, z);
				if (q <= 7.3) {
					d.set(62 + x, -1, 98 + z, q > 6.3 ? "yellow_concrete" : Math.abs(x) == 2 && Math.abs(z) <= 3 || z == 0 && Math.abs(x) <= 2 ? "white_concrete" : "concrete_stained");
					d.set(62 + x, 0, 98 + z, Draft.AIR);
				}
			}
		}
		for (int[] c : new int[][] {{4, 4}, {d.w - 9, 4}, {4, d.d - 9}, {d.w - 9, d.d - 9}}) {
			watchtower(d, c[0], c[1]);
		}
		Institutions.gatehouse(d, gate + 6, 3);
		Institutions.gatehouse(d, gate - 10, 3);
		for (int x : new int[] {gate - 3, gate - 1, gate + 2}) {
			d.set(x, 0, 6, "jersey_barrier", Draft.N);
			d.set(x + 1, 0, 11, "jersey_barrier", Draft.N);
		}
		nest(d, gate - 9, 12);
		nest(d, gate + 9, 12);
		nest(d, 64, 46);
		g.pave(gate - 4, 0, gate + 4, d.d - 6, Grounds.ASPHALT);
		g.pave(8, 14, d.w - 9, 21, Grounds.ASPHALT);
		g.pave(66, 44, d.w - 9, 51, Grounds.ASPHALT);
		g.pave(8, 78, 66, 82, Grounds.ASPHALT);
		g.pave(8, 45, 58, 49, "gravel_path*3|trodden_path*2|mud_cracked");
		truck(d, 36, 17, Draft.W, "green_terracotta");
		truck(d, 100, 47, Draft.E, "green_terracotta");
		// Parade-ground flagpole and assault course.
		d.fill(66, 0, 17, 66, 12, 17, "steel_post");
		d.set(67, 12, 17, "gray_wool");
		d.set(67, 11, 17, "gray_wool");
		d.set(68, 12, 17, "gray_wool");
		for (int x = 12; x < 54; x += 7) {
			switch (x / 7 % 3) {
				case 0 -> d.fill(x, 0, 46, x, 1, 48, "timber_beam[axis=z]");
				case 1 -> d.fill(x, 0, 46, x + 2, 0, 48, "tyre_stack");
				default -> {
					d.fill(x, 0, 46, x, 2, 46, "timber_post");
					d.fill(x, 0, 48, x, 2, 48, "timber_post");
					d.fill(x, 3, 46, x, 3, 48, "timber_beam[axis=z]");
				}
			}
		}
		g.lamps(12, d.w - 12, 13, 18, Draft.S);
		for (int i = 0; i < 30; i++) {
			d.put(rng.range(8, d.w - 9), 0, rng.range(13, d.d - 8), rng.pick("ammo_crate", "steel_drum", "sandbags", "jersey_barrier", "rusted_drum", "road_barrier", "tyre_stack", "small_crate"), Draft.SIDES[rng.below(4)]);
		}
		g.fence(true, gate, 4, 0.24);
		g.trees(8, 0.5);
		g.wild(0.5);
		d.journal(92, 0, 25, Draft.S, Journal.of("Orders, Final", "Col. R. Adair",
			"1. All vehicles to be left fuelled and unlocked.\n\n2. The mast stays lit as long as the generator lasts.\n\n3. Nobody is to use the road to the lake.",
			"4. The deep magazine is not a magazine. If you have read this far you already know that.\n\n5. It has been an honour."));
	}

	private static void hangar(Draft d, int x0, int z0, int w, int l, Region region) {
		Rng rng = d.rng;
		int x1 = x0 + w - 1, z1 = z0 + l - 1;
		d.fill(x0, -1, z0, x1, -1, z1, SLAB);
		d.foot(x0, z0, x1, z1, SLAB);
		double c = (x0 + x1) / 2.0, r = w / 2.0;
		for (int x = x0; x <= x1; x++) {
			double t = (x - c) / r;
			int top = (int) Math.round(3 + 13 * Math.sqrt(Math.max(0, 1 - t * t)));
			double t2 = (Math.abs(x - c) + 1) / r;
			int next = t2 >= 1 ? 0 : (int) Math.round(3 + 13 * Math.sqrt(1 - t2 * t2));
			for (int z = z0; z <= z1; z++) {
				boolean rib = (z - z0) % 6 == 0;
				d.fill(x, Math.min(top, Math.max(0, next)), z, x, top, z, rib ? "steel_girder" : IRON);
				if (z == z1) {
					d.fill(x, 0, z, x, top - 1, z, IRON);
				} else {
					d.clear(x, 0, z, x, Math.min(top, Math.max(0, next)) - 1, z);
				}
				if (z == z0 && Math.abs(x - c) > 13) {
					d.fill(x, 0, z, x, top - 1, z, "painted_corrugated_iron*2|rusted_corrugated_iron");
				}
			}
		}
		// A light aircraft that never left.
		plane(d, (int) c, z0 + 17);
		Room r2 = d.room("garage", x0 + 1, z0 + 1, x1 - 1, z1 - 1, 0, 4);
		r2.store("ammo_crate", "ammo", 4);
		r2.store("wooden_crate", "warehouse", 4);
		r2.along("workbench_vice", 3);
		r2.along("steel_drum", 5);
		r2.along("generator", 2);
		r2.along("tyre_stack", 3);
		r2.mount("wall_tools", 4);
		r2.mount("danger_poster", 2);
		for (int z = z0 + 6; z < z1; z += 6) {
			for (int x = (int) c - 9; x <= c + 9; x += 9) {
				for (int y = 17; y > 9; y--) {
					if (d.air(x, y, z) && d.solid(x, y + 1, z)) {
						d.set(x, y, z, rng.chance(0.5) ? "fluorescent_light" : "dead_fluorescent_light");
						break;
					}
				}
			}
		}
	}

	private static void plane(Draft d, int cx, int cz) {
		String skin = "steel_plate*3|green_terracotta*2|rusted_plate";
		for (int z = -8; z <= 9; z++) {
			int r = z < -6 || z > 4 ? 0 : 1;
			for (int x = -r; x <= r; x++) {
				for (int y = 1; y <= 1 + 2 * r; y++) {
					if (r == 0 || Math.abs(x) + Math.abs(y - 2) < 2) {
						d.set(cx + x, r == 0 ? 2 : y, cz + z, Draft.mat(skin));
					}
				}
			}
		}
		d.fill(cx - 11, 3, cz - 3, cx + 11, 3, cz - 1, "green_terracotta*3|steel_plate_small*2|rusted_plate");
		d.fill(cx - 4, 2, cz + 8, cx + 4, 2, cz + 9, "green_terracotta*2|steel_plate_small");
		d.fill(cx, 3, cz + 8, cx, 5, cz + 9, "green_terracotta");
		d.fill(cx, 3, cz - 5, cx, 4, cz - 4, "industrial_window");
		for (int x : new int[] {-6, 6}) {
			d.fill(cx + x, 2, cz - 5, cx + x, 2, cz - 1, "steel_plate_small");
			d.fill(cx + x - 1, 2, cz - 6, cx + x + 1, 2, cz - 6, "timber_post[axis=x]");
			d.set(cx + x, 0, cz - 2, "tyre_stack");
			d.set(cx + x, 1, cz - 2, "steel_post");
		}
		d.set(cx, 0, cz + 6, "old_tyre");
	}

	static void mast(Draft d, int x, int z, int height) {
		d.fill(x - 1, -1, z - 1, x + 1, -1, z + 1, "concrete_raw");
		d.foot(x - 1, z - 1, x + 1, z + 1, "concrete_raw");
		for (int y = 0; y < height; y++) {
			String m = y / 6 % 2 == 0 ? "red_concrete" : "white_concrete";
			d.set(x, y, z, "steel_girder[axis=y]");
			if (y % 6 == 5) {
				for (Direction f : Draft.SIDES) {
					d.set(x + f.getStepX(), y, z + f.getStepZ(), m);
				}
			}
			d.set(x, y, z - 1, y % 6 == 5 ? m : "air");
			if (y % 6 != 5) {
				d.set(x, y, z - 1, "steel_ladder", Draft.N);
			}
		}
		d.fill(x, height, z, x, height + 4, z, "steel_post");
		d.set(x, height + 5, z, "redstone_block");
		for (Direction f : new Direction[] {Draft.E, Draft.W, Draft.S}) {
			d.set(x + f.getStepX(), height - 3, z + f.getStepZ(), "white_concrete");
			d.set(x + f.getStepX(), height - 2, z + f.getStepZ(), "white_concrete");
		}
	}

	/** An earth-covered magazine with a blast door. */
	private static void magazine(Draft d, int x0, int z0, Region region) {
		int w = 17, l = 20;
		for (int x = 0; x < w; x++) {
			for (int z = 0; z < l; z++) {
				double a = Math.min(x, w - 1 - x), b = Math.min(z == 0 ? 0 : z + 4, l - 1 - z);
				int h = (int) Math.min(6, Math.min(a, b) * 0.95);
				for (int y = 0; y <= h; y++) {
					d.set(x0 + x, y, z0 + z, y == h ? region.isArid() ? "steppe_ground" : "grass_block" : "dirt");
				}
				d.foot(x0 + x, z0 + z, x0 + x, z0 + z, "dirt");
			}
		}
		d.fill(x0 + 3, 0, z0, x0 + w - 4, 5, z0, "concrete_raw*3|concrete_stained*3");
		d.walls(x0 + 4, 0, z0 + 1, x0 + w - 5, 4, z0 + l - 6, "concrete_raw*3|concrete_stained");
		d.fill(x0 + 4, -1, z0 + 1, x0 + w - 5, -1, z0 + l - 6, "concrete_raw");
		d.fill(x0 + 4, 4, z0 + 1, x0 + w - 5, 4, z0 + l - 6, "concrete_raw");
		d.clear(x0 + 5, 0, z0 + 2, x0 + w - 6, 3, z0 + l - 7);
		int m = x0 + w / 2;
		d.door(m, 0, z0, "blast_door", Draft.N, d.rng.chance(0.5), false);
		d.gap(m, 0, z0 + 1, Draft.N);
		Room r = d.room("magazine", x0 + 5, z0 + 2, x0 + w - 6, z0 + l - 7, 0, 4);
		r.store("ammo_crate", "ammo", 6);
		r.store("locker", "armoury", 2);
		r.along("ammo_crate", 5);
		r.along("hazard_drum", 2);
		r.mount("danger_poster", 1);
		d.hang(m, 3, z0 + 6, "fluorescent_light");
	}

	static void watchtower(Draft d, int x, int z) {
		for (int[] c : new int[][] {{0, 0}, {4, 0}, {0, 4}, {4, 4}}) {
			d.fill(x + c[0], 0, z + c[1], x + c[0], 8, z + c[1], "steel_girder[axis=y]");
			d.foot(x + c[0], z + c[1], x + c[0], z + c[1], "concrete_raw");
		}
		d.fill(x, 9, z, x + 4, 9, z + 4, "steel_grating");
		d.walls(x, 10, z, x + 4, 10, z + 4, "steel_plate_small");
		d.clear(x + 1, 10, z + 1, x + 3, 12, z + 3);
		for (int[] c : new int[][] {{0, 0}, {4, 0}, {0, 4}, {4, 4}}) {
			d.fill(x + c[0], 11, z + c[1], x + c[0], 12, z + c[1], "steel_post");
		}
		d.fill(x - 1, 13, z - 1, x + 5, 13, z + 5, "rusted_corrugated_iron_slab");
		for (int y = 0; y <= 9; y++) {
			d.set(x + 2, y, z + 3, "steel_ladder", Draft.N);
			if (y < 9) {
				d.set(x + 2, y, z + 4, "steel_girder[axis=y]");
			}
		}
		d.foot(x + 2, z + 4, x + 2, z + 4, "concrete_raw");
		d.set(x + 1, 10, z + 1, "stool");
		d.set(x + 3, 10, z + 1, "ammo_crate", Draft.S);
		d.loot(x + 3, 10, z + 1, "ammo");
		d.set(x + 2, 12, z + 2, "pendant_lamp");
		d.set(x + 2, 13, z + 2, "steel_plate");
	}

	private static void nest(Draft d, int x, int z) {
		for (int a = -2; a <= 2; a++) {
			for (int b = -1; b <= 1; b++) {
				if ((Math.abs(a) == 2 || b == -1) && d.open(x + a, 0, z + b)) {
					d.set(x + a, 0, z + b, "sandbags", b == -1 ? Draft.N : a < 0 ? Draft.W : Draft.E);
					d.foot(x + a, z + b, x + a, z + b, "dirt");
				}
			}
		}
		if (d.open(x, 0, z)) {
			d.set(x, 0, z, "ammo_crate", Draft.S);
			d.loot(x, 0, z, "ammo");
		}
	}

	// ------------------------------------------------------------------ bunker

	static void bunker(Draft d, Region region) {
		Rng rng = d.rng;
		Look look = Look.bunker();
		int deep = 7;
		int bw = 56, bx = 18, bz = 24;
		Institutions.Deck living = new Institutions.Deck(rng, "dormitory", "canteen", "kitchen", "showers", "store", "doctor", "library", "dormitory", "toilets");
		Institutions.Deck work = new Institutions.Deck(rng, "command", "server", "armoury", "office", "lab", "archive", "surgery", "workshop");
		Institutions.Deck plant = new Institutions.Deck(rng, "plant", "store", "workshop", "laundry", "plant", "archive", "store", "isolation");
		Wing w = new Wing(d.sub(bx, -deep, bz, bw, 19, 0), look, 0, 3, (s, front, x, left) -> s == -1 ? living.draw(left) : s == -2 ? work.draw(left) : plant.draw(left));
		w.roofAccess = false;
		w.fix(false, 1, "stairs");
		w.build();
		int floor = -deep - Wing.RISE;
		int mz = bz + 9;
		// Blockhouse and the long stair down.
		int hx = 5, hz = 11;
		d.fill(hx, -1, hz, hx + 9, -1, hz + 11, "concrete_raw");
		d.foot(hx, hz, hx + 9, hz + 11, "concrete_raw");
		d.walls(hx, 0, hz, hx + 9, 4, hz + 11, "concrete_raw*3|concrete_stained*3|concrete_cracked");
		d.walls(hx + 1, 0, hz + 1, hx + 8, 3, hz + 10, "concrete_raw*3|concrete_stained*3");
		d.clear(hx + 2, 0, hz + 2, hx + 7, 3, hz + 9);
		d.fill(hx - 1, 4, hz - 1, hx + 10, 4, hz + 12, "concrete_raw*3|concrete_stained*3|concrete_cracked");
		d.fill(hx, 5, hz, hx + 9, 5, hz + 11, region.isArid() ? "steppe_ground" : "grass_block*3|mossy_ground");
		for (int x = hx + 2; x < hx + 8; x += 3) {
			d.fill(x, 2, hz, x, 2, hz + 1, "iron_bars");
		}
		d.door(hx + 4, 0, hz, "blast_door", Draft.N, rng.chance(0.6), false);
		d.gap(hx + 4, 0, hz + 1, Draft.N);
		Room guard = d.room("office", hx + 2, hz + 2, hx + 7, hz + 6, 0, 4);
		int n = -floor;
		d.fill(hx + 2, floor - 1, hz + 7, hx + 7, -1, hz + 9 + n + 3, "concrete_raw*3|concrete_stained*3|concrete_cracked");
		d.fill(hx + 2, -1, hz + 2, hx + 7, -1, hz + 8, "concrete_raw");
		int sz = hz + 8 + n;
		d.flight(hx + 4, floor, sz, Draft.N, n, 2, "concrete_raw_stairs", null);
		d.fill(hx + 2, 0, hz + 9, hx + 3, 3, hz + 9, "air");
		for (int i = 0; i < n; i++) {
			// Headroom only as far as the tunnel needs it, then a lamp every few steps.
			int z = sz - i;
			if (i % 5 == 2) {
				d.set(hx + 4, floor + i + 3, z, "fluorescent_light");
			}
		}
		int tz = sz + 1;
		d.fill(hx + 3, floor - 1, tz, bx, floor + 3, Math.max(tz, mz) + 2, "concrete_raw*3|concrete_stained*3");
		int a = Math.min(tz, mz), b = Math.max(tz, mz);
		d.clear(hx + 4, floor, a, hx + 5, floor + 2, b);
		d.clear(hx + 4, floor, mz - 1, bx, floor + 2, mz + 1);
		d.fill(bx - 1, floor, mz - 1, bx - 1, floor + 2, mz + 1, "steel_plate");
		d.door(bx - 1, floor, mz, "blast_door", Draft.W, true, false);
		d.set(bx - 2, floor + 2, mz, "exit_sign", Draft.W);
		d.clear(bx, floor, mz, bx, floor + 1, mz);
		for (int x = hx + 6; x < bx - 2; x++) {
			d.set(x, floor + 2, mz - 1, Wing.pipe("cable_bundle", Draft.E, Draft.W));
			d.set(x, floor + 2, mz + 1, Wing.pipe("rusted_pipe", Draft.E, Draft.W));
		}
		d.hang(hx + 9, floor + 2, mz, "fluorescent_light");
		guard.along("computer", 1);
		guard.along("office_chair", 1);
		guard.store("locker", "footlocker", 2);
		guard.mount("danger_poster", 1);
		guard.mount("wall_telephone", 1);
		// Emergency shaft at the far end, hidden under a hatch among the rocks above.
		int ex = bx + bw;
		d.fill(ex, floor - 1, mz - 1, ex + 2, -1, mz + 1, "concrete_raw");
		d.clear(ex + 1, floor, mz, ex + 1, -2, mz);
		d.clear(ex - 1, floor, mz, ex, floor + 1, mz);
		for (int y = floor; y < -1; y++) {
			d.set(ex + 1, y, mz, "steel_ladder", Draft.W);
		}
		d.set(ex + 1, -1, mz, "steel_hatch[half=top,facing=west]");
		// The vault: behind cracked concrete at the end of the lowest corridor.
		int low = -deep - 3 * Wing.RISE;
		int vx = bx + bw;
		d.fill(vx, low - 1, mz - 3, vx + 5, low + 4, mz + 3, "steel_plate*3|steel_plate_small*2");
		d.clear(vx + 1, low, mz - 2, vx + 4, low + 3, mz + 2);
		d.fill(vx - 1, low, mz, vx, low + 1, mz, "concrete_cracked");
		Room vault = d.room("vault", vx + 1, mz - 2, vx + 4, mz + 2, low, 4);
		vault.store("chest", "vault", 2);
		vault.along("gold_block", 1);
		vault.along("server_rack", 2);
		d.journal(vx + 4, low, mz, Draft.W, Journal.of("For Whoever Digs", "The Quartermaster",
			"We counted the tins every morning. On the last morning there was one more than the night before.",
			"Then two.\n\nThen a loaf, still warm.\n\nSomeone down here has been feeding us. We sealed this wall so that whatever it is would know we were grateful, and stay on its own side."));
		d.set(vx + 2, low + 3, mz, "redstone_lamp");
		d.set(vx + 2, low + 3, mz + 1, "candles");
		// Surface: vents, aerial, old wire.
		Grounds g = new Grounds(d, region);
		for (int k = 0; k < 4; k++) {
			int x = bx + 8 + k * 13, z = bz + 6 + k % 2 * 8;
			d.fill(x, 0, z, x + 1, 1, z + 1, "concrete_raw*2|concrete_mossy");
			d.set(x, 2, z, "exhaust_fan", Draft.N);
			d.set(x + 1, 2, z + 1, "concrete_raw_slab");
			d.foot(x, z, x + 1, z + 1, "concrete_raw");
		}
		mast(d, 70, 14, 18);
		g.pave(hx + 3, 0, hx + 6, hz - 1, "gravel_path*3|cracked_paving_slabs");
		g.car(24, 8, Draft.E);
		nest(d, hx + 14, hz + 2);
		for (int i = 0; i < 12; i++) {
			d.put(rng.range(4, d.w - 5), 0, rng.range(4, d.d - 5), "rusted_drum", Draft.N);
		}
		g.fence(true, hx + 4, 3, 0.55);
		g.trees(14, 0.75);
		g.wild(0.7);
	}

	// ------------------------------------------------------------------ farmstead

	static void farmstead(Draft d, PlotPiece.Brief b) {
		Rng rng = d.rng;
		Region region = b.region();
		Style s = Style.of(region, b.geology(), rng);
		Grounds g = new Grounds(d, region);
		new Houses(d.sub(10, 0, 8, 18, 17, 0), s).build(true);
		VillageParts.barn(d.sub(34, 0, 26, 19, 27, 0), s);
		VillageParts.windmill(d.sub(60, 0, 4, 13, 13, 0), s);
		VillageParts.field(d.sub(4, 0, 34, 27, 34, 0), s, region);
		VillageParts.field(d.sub(56, 0, 40, 22, 28, 0), s, region);
		silo(d, 31, 29);
		// Farmyard with a pond, coop and orchard.
		g.pave(29, 0, 33, 25, "trodden_path*4|gravel_path*2|mud_cracked");
		g.pave(27, 18, 56, 25, "trodden_path*4|gravel_path*2|mossy_ground");
		for (int x = -4; x <= 4; x++) {
			for (int z = -3; z <= 3; z++) {
				double q = Math.hypot(x / 1.35, z);
				if (q < 3.2 && g.bare(47 + x, 10 + z)) {
					d.set(47 + x, -1, 10 + z, "water");
					d.set(47 + x, -2, 10 + z, "silt");
					d.set(47 + x, 0, 10 + z, q < 2 && rng.chance(0.25) ? "lily_pad" : "air");
				} else if (q < 4 && g.bare(47 + x, 10 + z)) {
					d.set(47 + x, -1, 10 + z, "mossy_ground");
					Houses.plant(d, 47 + x, 0, 10 + z, "sedge");
				}
			}
		}
		for (int x = 58; x < 78; x += 5) {
			for (int z = 22; z < 38; z += 5) {
				if (g.bare(x, z)) {
					orchardTree(d, x, z, rng);
				}
			}
		}
		coop(d, 40, 19, rng);
		for (int i = 0; i < 9; i++) {
			d.put(rng.range(28, 56), 0, rng.range(16, 26), rng.pick("hay_block[axis=x]", "hay_block[axis=z]", "sacks", "rain_barrel", "wheelbarrow", "handcart", "firewood", "chopping_block"), Draft.SIDES[rng.below(4)]);
		}
		for (int k = 0; k < 4; k++) {
			d.resident(44 + k, 0, 21, k < 2 ? "chicken" : "sheep", true);
		}
		d.resident(20, 0, 4, "villager", true);
		d.resident(22, 0, 4, "villager", true);
		int gate = 31;
		for (int x = 0; x < d.w; x++) {
			for (int z : new int[] {0, d.d - 1}) {
				if ((z != 0 || Math.abs(x - gate) > 2) && g.bare(x, z)) {
					d.set(x, 0, z, "split_rail_fence");
					d.foot(x, z, x, z, "dirt");
				}
			}
		}
		for (int z = 0; z < d.d; z++) {
			for (int x : new int[] {0, d.w - 1}) {
				if (g.bare(x, z)) {
					d.set(x, 0, z, "split_rail_fence");
					d.foot(x, z, x, z, "dirt");
				}
			}
		}
		g.trees(5, 0.8);
		g.wild(0.4);
	}

	private static void silo(Draft d, int cx, int cz) {
		for (int y = -1; y <= 15; y++) {
			double r = y > 12 ? 2.7 - (y - 12) * 0.8 : 2.7;
			for (int x = -3; x <= 3; x++) {
				for (int z = -3; z <= 3; z++) {
					double q = Math.hypot(x, z);
					if (q <= r + 0.25) {
						d.set(cx + x, y, cz + z, y == -1 ? "fieldstone" : q > r - 0.9 || y > 12 ? y > 12 ? "corrugated_iron" : y < 2 ? "fieldstone" : "concrete_stained" : y < 7 ? "hay_block" : "air");
						if (y == -1) {
							d.foot(cx + x, cz + z, cx + x, cz + z, "fieldstone");
						}
					}
				}
			}
		}
		for (int y = 0; y < 13; y++) {
			d.set(cx, y, cz - 4, "steel_ladder", Draft.N);
			d.set(cx, y, cz - 3, "concrete_stained");
		}
	}

	private static void orchardTree(Draft d, int x, int z, Rng rng) {
		d.set(x, -1, z, "dirt");
		int h = rng.range(2, 3);
		for (int y = 0; y < h; y++) {
			d.set(x, y, z, "oak_log");
		}
		for (int a = -2; a <= 2; a++) {
			for (int c = -2; c <= 2; c++) {
				for (int y = 0; y < 3; y++) {
					double q = Math.hypot(Math.hypot(a, c), (y - 1) * 1.3);
					if (q < 2.1 + rng.range(-0.3, 0.3) && d.open(x + a, h + y, z + c)) {
						d.set(x + a, h + y, z + c, rng.chance(0.18) ? "blossom_leaves[distance=2]" : rng.chance(0.2) ? "flowering_azalea_leaves[distance=2]" : "oak_leaves[distance=2]");
					}
				}
			}
		}
		d.set(x, h, z, "oak_log");
	}

	private static void coop(Draft d, int x, int z, Rng rng) {
		d.fill(x, 0, z, x + 3, 0, z + 2, "oak_slab[type=top]");
		d.walls(x, 1, z, x + 3, 2, z + 2, "worn_floorboards");
		d.clear(x + 1, 1, z + 1, x + 2, 2, z + 1);
		d.set(x + 1, 1, z + 1, "hay_block");
		d.set(x + 2, 1, z, Draft.AIR);
		new Roofs(d, "weathered_shingle_roof").gable(x, z, x + 3, z + 2, 2, true, 1, 1, "worn_floorboards").build(99);
		d.foot(x, z, x + 3, z + 2, "dirt");
		for (int k = 0; k < 3; k++) {
			d.resident(x + 1, 0, z - 1, "chicken", true);
		}
	}
}
