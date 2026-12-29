package dev.hearthwild.worldgen.build;

import dev.hearthwild.landscape.Rng;
import net.minecraft.core.Direction;

/** Furnishes the rooms of modern buildings, as they were left on the last day somebody worked there. */
final class Fitout {
	private Fitout() {
	}

	static void lights(Room r, int step, double working) {
		Draft d = r.d;
		for (int x = r.x0 + (r.w() - 1) % step / 2; x <= r.x1; x += step) {
			for (int z = r.z0 + (r.l() - 1) % step / 2; z <= r.z1; z += step) {
				String id = d.dice(working) ? "fluorescent_light" : d.dice(0.6) ? "dead_fluorescent_light" : "hanging_fluorescent_light";
				d.hang(x, r.y + r.h - 1, z, Draft.face(id, r.w() >= r.l() ? Draft.E : Draft.S));
			}
		}
	}

	private static String chair(Draft d, String sound) {
		return d.dice(0.22) ? "toppled_chair" : sound;
	}

	static void fit(Room r, int storey, boolean front, Look look) {
		Draft d = r.d;
		Rng rng = d.rng;
		int y = r.y;
		// Side towards the corridor, away from the windows.
		Direction toHall = front ? Draft.S : Draft.N;
		int hallZ = front ? r.z1 : r.z0, farZ = front ? r.z0 : r.z1;
		lights(r, 4, storey < 0 ? 0.3 : 0.35);
		switch (r.use) {
			case "ward" -> {
				r.floor("linoleum_green*8|linoleum_torn*2");
				for (int x = r.x0; x <= r.x1; x += 3) {
					d.bed(x, y, farZ, "hospital_bed", toHall);
					if (x + 1 <= r.x1) {
						if (rng.chance(0.5)) {
							d.loot(x + 1, y, farZ, "nightstand", toHall, "medical");
						} else {
							d.put(x + 1, y, farZ, "iv_stand");
						}
					}
					if (x + 2 <= r.x1 && rng.chance(0.65)) {
						d.put(x + 2, y, farZ, "privacy_curtain", Draft.E);
						d.put(x + 2, y, farZ + toHall.getStepZ(), "privacy_curtain", Draft.E);
					}
				}
				r.along("medical_trolley", 1);
				r.along(rng.chance(0.5) ? "wheelchair" : "washbasin", 1);
				r.mount("calendar", 1);
				r.mount("public_message", 1);
			}
			case "surgery" -> {
				r.line("mint_tiles*7|grimy_tiles*2");
				r.floor("hex_tiles");
				d.put(r.midX(), y, r.midZ(), "operating_table", Draft.N);
				d.hang(r.midX(), y + 2, r.midZ(), "surgical_lamp");
				d.put(r.midX() - 1, y, r.midZ(), "medical_trolley", Draft.E);
				d.put(r.midX() + 1, y, r.midZ(), "iv_stand");
				r.along("metal_shelf", 2);
				r.along("washbasin", 2);
				r.store("filing_cabinet", "medical", 1);
				r.along("gas_cylinder", 2);
				r.mount("anatomical_chart", 1);
				r.mount("biohazard_wall_sign", 1);
			}
			case "nurse" -> {
				for (int x = r.x0 + 1; x < r.x1; x++) {
					d.put(x, y, r.midZ(), x == r.midX() ? "computer" : "lab_bench", toHall);
				}
				d.put(r.midX(), y, r.midZ() - toHall.getStepZ(), chair(d, "office_chair"), toHall);
				r.store("filing_cabinet", "medical", 2);
				r.mount("first_aid_box", 1);
				r.mount("notice_board", 1);
				r.mount("wall_telephone", 1);
				r.along("water_cooler", 1);
			}
			case "isolation" -> {
				r.line("white_tiles*4|grimy_tiles*3");
				d.bed(r.x0, y, farZ, "iron_bed", toHall);
				r.along("toilet", 1);
				r.mount("wall_cracks", 1);
				r.mount("graffiti", 1);
			}
			case "morgue" -> {
				r.line("white_tiles*4|grimy_tiles*3");
				r.floor("hex_tiles*3|grimy_tiles");
				for (int x = r.x0; x <= r.x1; x++) {
					if (d.free(x, y, farZ)) {
						d.set(x, y, farZ, "locker", toHall);
						d.set(x, y + 1, farZ, "locker", toHall);
						if (rng.chance(0.3)) {
							d.loot(x, y, farZ, "medical");
						}
					}
				}
				d.put(r.midX() - 1, y, r.midZ(), "operating_table", Draft.N);
				d.put(r.midX() + 1, y, r.midZ(), "operating_table", Draft.N);
				r.along("medical_trolley", 1);
				r.along("washbasin", 1);
			}
			case "toilets", "showers" -> {
				boolean wet = r.use.equals("showers");
				r.line("white_tiles*5|grimy_tiles*3");
				r.floor("checker_tiles*3|grimy_tiles");
				for (int x = r.x0; x <= r.x1; x += 2) {
					d.put(x, y, farZ, wet ? "shower" : "toilet", toHall);
					if (x + 1 <= r.x1 && d.free(x + 1, y, farZ)) {
						d.set(x + 1, y, farZ, "steel_plate_small");
						d.set(x + 1, y + 1, farZ, "steel_plate_small");
					}
				}
				for (int z = Math.min(r.z0, r.z1) + 1; z < r.z1 - 1; z += 2) {
					if (d.put(r.x0, y, z, "washbasin", Draft.E)) {
						d.mount(r.x0, y + 1, z, "mirror", Draft.E);
					}
				}
				r.along("waste_bin", 1);
				r.mount("graffiti", 1);
				r.mount("towel_rail", 1);
			}
			case "store", "archive" -> {
				boolean files = r.use.equals("archive");
				for (Room.Slot s : r.slots()) {
					if (rng.chance(0.8)) {
						if (files) {
							d.loot(s.x(), y, s.z(), "filing_cabinet", s.facing(), "archive");
						} else if (rng.chance(0.4)) {
							d.put(s.x(), y, s.z(), "metal_shelf", s.facing());
						} else if (rng.chance(0.6)) {
							d.loot(s.x(), y, s.z(), rng.pick("cardboard_box", "stacked_boxes", "wooden_crate"), s.facing(), "warehouse");
						}
					}
				}
			}
			case "office", "doctor" -> desk(r, toHall, farZ, "office");
			case "executive" -> {
				r.floor("dark_parquet");
				r.dado("wainscot", 1);
				desk(r, toHall, farZ, "executive");
				r.along("bookcase", 2);
				r.along("armchair", 2);
				r.along("globe", 1);
				r.mount("portrait", 2);
			}
			case "openoffice" -> {
				r.floor("carpet_grey*6|carpet_blue*2");
				for (int x = r.x0 + 1; x + 1 <= r.x1; x += 4) {
					for (int z = r.z0 + 1; z + 1 <= r.z1; z += 3) {
						Direction f = Draft.N;
						if (d.put(x, y, z, rng.chance(0.7) ? "computer" : "desk_lamp", f.getOpposite())) {
							d.put(x + 1, y, z, rng.chance(0.5) ? "computer" : "lab_bench", f.getOpposite());
							d.put(x, y, z + 1, chair(d, "office_chair"), f);
							d.put(x + 1, y, z + 1, chair(d, "office_chair"), f);
						}
					}
				}
				r.store("filing_cabinet", "office", 3);
				r.along("water_cooler", 1);
				r.along("dead_potted_plant", 2);
				r.mount("whiteboard", 1);
				r.mount("wall_clock", 1);
			}
			case "meeting" -> {
				for (int x = r.x0 + 2; x <= r.x1 - 2; x++) {
					d.put(x, y, r.midZ(), "lab_bench", Draft.N);
					d.put(x, y, r.midZ() - 1, chair(d, "office_chair"), Draft.S);
					d.put(x, y, r.midZ() + 1, chair(d, "office_chair"), Draft.N);
				}
				r.mount("whiteboard", 2);
				r.along("television", 1);
				r.along("dead_potted_plant", 1);
			}
			case "classroom" -> {
				// Blackboard on a side wall, desks in rows facing it.
				boolean west = rng.chance(0.5);
				int bx = west ? r.x0 : r.x1;
				Direction look2 = west ? Draft.W : Draft.E;
				for (int z = r.midZ() - 1; z <= r.midZ() + 1; z++) {
					d.mount(bx, y + 1, z, "blackboard", look2.getOpposite());
				}
				int step = west ? 1 : -1;
				d.put(bx + step, y, r.z0 + 1, "desk_lamp", look2.getOpposite());
				for (int x = bx + 4 * step; x >= r.x0 + 1 && x <= r.x1 - 1; x += 2 * step) {
					for (int z = r.z0; z <= r.z1; z += 2) {
						if (rng.chance(0.88) && d.put(x, y, z, "school_desk", look2)) {
							d.put(x + step, y, z, chair(d, "school_chair"), look2);
						}
					}
				}
				r.along("bookcase", 1);
				r.store("locker", "school", 1);
				r.mount(rng.pick("wall_map", "botanical_plate", "star_chart", "anatomical_chart"), 2);
				r.mount("wall_clock", 1);
				r.along("globe", 1);
			}
			case "science", "lab" -> {
				r.line("white_tiles*6|grimy_tiles*2");
				for (int x = r.x0 + 1; x <= r.x1 - 1; x++) {
					if (x == r.midX()) {
						continue;
					}
					d.put(x, y, r.midZ(), rng.pick("lab_bench", "glassware", "microscope", "lab_bench", "glassware"), Draft.N);
					if (rng.chance(0.4)) {
						d.put(x, y, r.midZ() + 1, chair(d, "stool"), Draft.N);
					}
				}
				r.along("fume_hood", 2);
				r.store("filing_cabinet", "lab", 1);
				r.store("small_crate", "lab", 1);
				r.along("gas_cylinder", 1);
				r.along("washbasin", 1);
				r.mount("biohazard_wall_sign", 1);
				r.mount(rng.pick("botanical_plate", "anatomical_chart", "whiteboard"), 1);
			}
			case "specimens" -> {
				r.line("steel_plate_small*5|white_tiles");
				r.floor("steel_grating*2|hex_tiles*3");
				for (int x = r.x0 + 1; x <= r.x1; x += 2) {
					if (d.tall(x, y, farZ, "specimen_tank", "specimen_tank_top", toHall)) {
						d.put(x + 1, y, farZ, "control_panel", toHall);
					}
				}
				r.along("server_rack", 1);
				r.store("small_crate", "specimen", 1);
				r.mount("radiation_wall_sign", 1);
			}
			case "server" -> {
				r.floor("steel_grating");
				for (int x = r.x0 + 1; x <= r.x1; x += 2) {
					for (int z = r.z0 + 1; z < r.z1; z++) {
						if (d.free(x, y, z)) {
							d.set(x, y, z, "server_rack", Draft.E);
							d.set(x, y + 1, z, "server_rack", Draft.E);
						}
					}
				}
				r.along("ac_unit", 1);
				r.mount("electrical_panel", 2);
			}
			case "plant", "boiler" -> {
				r.floor("concrete_stained*3|tread_plate");
				d.tall(r.midX(), y, farZ + toHall.getStepZ(), "boiler", "boiler_top", toHall);
				d.tall(r.midX() - 2, y, farZ + toHall.getStepZ(), "boiler", "boiler_top", toHall);
				d.tall(r.midX() + 2, y, farZ + toHall.getStepZ(), "boiler", "boiler_top", toHall);
				for (int x = r.x0; x <= r.x1; x++) {
					if (d.air(x, y + 2, farZ)) {
						d.set(x, y + 2, farZ, Wing.pipe("large_steel_pipe", Draft.E, Draft.W));
					}
				}
				r.along("generator", 1);
				r.along("rusted_drum", 2);
				r.along("control_panel", 1);
				r.mount("electrical_panel", 1);
				r.mount("wall_tools", 1);
				r.store("small_crate", "tools", 1);
			}
			case "canteen" -> {
				for (int x = r.x0 + 1; x <= r.x1 - 1; x += 3) {
					for (int z = r.z0 + 1; z <= r.z1 - 1; z += 3) {
						Furnish.table(d, x, y, z, "round_table", chair(d, "wooden_chair"), rng.range(1, 3));
					}
				}
				r.store("vending_machine", "vending", 1);
				r.along("waste_bin", 1);
				r.mount("cafe_sign", 1);
			}
			case "kitchen" -> {
				r.line("white_tiles*5|grimy_tiles*3");
				for (int x = r.x0 + 1; x <= r.x1 - 1; x++) {
					d.put(x, y, r.midZ(), x % 2 == 0 ? "cooker" : "lab_bench", Draft.N);
				}
				if (r.alongBlank("refrigerator", "refrigerator_top", 2) > 0) {
					r.store("small_crate", "food", 1);
				}
				r.along("washbasin", 2);
				r.along("metal_shelf", 2);
				r.mount("hanging_pans", 2);
				r.store("sacks", "food", 1);
			}
			case "library" -> {
				r.floor("carpet_burgundy");
				// Double rows, back to back, with an aisle on either side.
				for (int x = r.x0 + 1; x < r.x1; x += 4) {
					for (int z = r.z0 + 1; z < r.z1; z++) {
						for (int side = 0; side < 2; side++) {
							Direction f = side == 0 ? Draft.W : Draft.E;
							if (d.free(x + side, y, z)) {
								d.set(x + side, y, z, rng.chance(0.4) ? "ransacked_bookcase" : "bookcase", f);
								if (rng.chance(0.8)) {
									d.set(x + side, y + 1, z, rng.chance(0.4) ? "ransacked_bookcase" : "bookcase", f);
								}
							}
						}
					}
				}
				r.along("armchair", 2);
				r.along("lectern", 1);
			}
			case "lockers" -> {
				for (Room.Slot s : r.slots()) {
					if (rng.chance(0.75) && d.free(s.x(), y, s.z())) {
						d.set(s.x(), y, s.z(), "locker", s.facing());
						if (d.air(s.x(), y + 1, s.z())) {
							d.set(s.x(), y + 1, s.z(), "locker", s.facing());
						}
						d.loot(s.x(), y, s.z(), "locker");
					}
				}
				for (int x = r.x0 + 2; x <= r.x1 - 2; x++) {
					d.put(x, y, r.midZ(), "park_bench", Draft.N);
				}
			}
			case "dormitory" -> {
				for (int x = r.x0; x <= r.x1; x += 2) {
					d.bed(x, y, farZ, "iron_bed", toHall);
					if (x + 1 <= r.x1) {
						d.loot(x + 1, y, farZ, "small_crate", toHall, "footlocker");
					}
				}
				r.store("locker", "locker", 2);
				r.along("stool", 1);
				r.mount("civil_notice", 1);
				r.mount("calendar", 1);
			}
			case "armoury" -> {
				r.floor("tread_plate");
				r.store("ammo_crate", "ammo", 3);
				r.store("locker", "armoury", 2);
				r.along("metal_shelf", 3);
				r.along("workbench_vice", 1);
				r.mount("danger_poster", 1);
				r.mount("wall_tools", 1);
			}
			case "command" -> {
				r.floor("carpet_grey*4|linoleum_grey");
				for (int x = r.x0; x <= r.x1; x++) {
					d.put(x, y, farZ, rng.pick("control_panel", "computer", "terminal", "control_panel"), toHall);
					d.mount(x, y + 1, farZ, x % 3 == 0 ? "wall_map" : "electrical_panel", toHall);
				}
				for (int x = r.midX() - 1; x <= r.midX() + 1; x++) {
					d.put(x, y, r.midZ() + (r.l() > 4 ? toHall.getStepZ() : 0), "lab_bench", Draft.N);
				}
				r.along("office_chair", 2);
				r.mount("wall_clock", 2);
				r.along("server_rack", 1);
				r.mount("wall_telephone", 1);
				r.store("filing_cabinet", "archive", 1);
			}
			case "lobby", "reception" -> {
				int cz = r.midZ();
				for (int x = r.x0; x <= r.x0 + 2; x++) {
					d.put(x, y, cz, x == r.x0 + 1 ? "computer" : "lab_bench", Draft.E);
				}
				d.put(r.x0 + 1, y, cz + 1, chair(d, "office_chair"), Draft.N);
				for (int z = r.z0 + 1; z < r.z1; z++) {
					d.put(r.x1, y, z, rng.chance(0.2) ? "toppled_chair" : "armchair", Draft.W);
				}
				r.along("dead_potted_plant", 2);
				r.store("vending_machine", "vending", 1);
				r.mount("public_message", 1);
				r.mount("notice_board", 1);
				r.mount("wall_clock", 1);
			}
			case "gym" -> {
				r.floor("polished_floorboards");
				r.along("bare_mattress", 2);
				r.along("park_bench", 2);
				r.along("tyre_stack", 1);
			}
			case "music" -> {
				r.along("piano", 1);
				for (int x = r.x0 + 1; x <= r.x1 - 1; x += 2) {
					d.put(x, y, r.midZ(), chair(d, "wooden_chair"), Draft.N);
				}
				r.mount("show_poster", 2);
				r.along("bookcase", 1);
			}
			case "nursery" -> {
				r.floor("carpet_blue*3|carpet_burgundy");
				for (int x = r.x0; x <= r.x1; x += 3) {
					d.bed(x, y, farZ, "hospital_bed", toHall);
				}
				r.along("stool", 2);
				r.along("small_crate", 1);
				r.mount("botanical_plate", 2);
			}
			case "workshop" -> {
				r.along("workbench_vice", 3);
				r.along("lathe", 2);
				r.mount("wall_tools", 3);
				r.store("small_crate", "tools", 2);
				r.along("steel_drum", 1);
			}
			case "laundry" -> {
				r.line("white_tiles*4|grimy_tiles*2");
				r.along("washing_machine", 5);
				r.along("sacks", 2);
				r.along("washbasin", 1);
			}
			case "flat" -> flat(r, toHall, farZ, hallZ);
			default -> {
				r.along("open_box", 1);
				r.along("toppled_chair", 1);
				r.store("cardboard_box", "warehouse", 1);
			}
		}
	}

	private static void desk(Room r, Direction toHall, int farZ, String loot) {
		Draft d = r.d;
		int z = farZ + 2 * toHall.getStepZ();
		d.put(r.midX(), r.y, z, d.dice(0.5) ? "computer" : "desk_lamp", toHall.getOpposite());
		d.put(r.midX() + 1, r.y, z, "lab_bench", toHall.getOpposite());
		d.put(r.midX(), r.y, z - toHall.getStepZ(), chair(d, "office_chair"), toHall);
		r.store("filing_cabinet", loot, 2);
		r.along("bookcase", 1);
		r.along(d.dice(0.5) ? "dead_potted_plant" : "waste_bin", 1);
		r.mount(d.rng.pick("calendar", "landscape_painting", "civil_notice"), 1);
		r.mount("wall_telephone", 1);
	}

	/** A small flat inside one room: living space by the door, bedroom and bathroom behind partitions. */
	private static void flat(Room r, Direction toHall, int farZ, int hallZ) {
		Draft d = r.d;
		Rng rng = d.rng;
		String paper = rng.pick("wallpaper_sage*4|wallpaper_peeling", "wallpaper_rose*4|wallpaper_peeling", "wallpaper_floral*4|wallpaper_peeling", "wallpaper_navy*4|wallpaper_peeling", "plaster_cream*4|plaster_mouldy");
		r.line(paper);
		int y = r.y;
		if (r.w() < 8) {
			r.bed("quilted_bed");
			r.along("cooker", 1);
			r.store("dresser", "home", 1);
			return;
		}
		boolean left = rng.chance(0.5);
		int split = left ? r.x0 + 4 : r.x1 - 4;
		int bx0 = left ? r.x0 : split + 1, bx1 = left ? split - 1 : r.x1;
		int lx0 = left ? split + 1 : r.x0, lx1 = left ? r.x1 : split - 1;
		d.fill(split, y, r.z0, split, y + 2, r.z1, paper);
		// Bathroom nearest the corridor, bedroom at the window. The front door may open into either half, so both connect.
		int bz = hallZ - 2 * toHall.getStepZ();
		boolean doorInBath = false;
		for (int x = bx0; x <= bx1; x++) {
			doorInBath |= d.plan.isReserved(d.wx(x, hallZ), d.wy(y), d.wz(x, hallZ));
		}
		d.door(split, y, farZ + toHall.getStepZ(), "panelled_door", Draft.E, rng.chance(0.5), false);
		if (doorInBath) {
			d.gap(split, y, hallZ - toHall.getStepZ(), Draft.E);
		} else {
			d.fill(bx0, y, bz, bx1, y + 2, bz, paper);
			d.door(split, y, hallZ, "panelled_door", Draft.E, rng.chance(0.5), true);
			Room bath = d.room("bathroom", bx0, Math.min(hallZ, bz + toHall.getStepZ()), bx1, Math.max(hallZ, bz + toHall.getStepZ()), y, 3);
			bath.line("blue_tiles*3|white_tiles*3|grimy_tiles*2");
			bath.floor("checker_tiles");
			bath.along("toilet", 1);
			bath.along("washbasin", 1);
			bath.along("shower", 1);
			bath.mount("mirror", 1);
		}
		Room bed = d.room("bedroom", bx0, doorInBath ? r.z0 : Math.min(farZ, bz - toHall.getStepZ()), bx1, doorInBath ? r.z1 : Math.max(farZ, bz - toHall.getStepZ()), y, 3);
		bed.bed(rng.chance(0.7) ? "quilted_bed" : "iron_bed");
		bed.alongBlank("wardrobe", "wardrobe_top", 1);
		bed.store("nightstand", "bedroom", 1);
		Room live = d.room("living", lx0, r.z0, lx1, r.z1, y, 3);
		live.along("cooker", 1);
		live.alongBlank("refrigerator", "refrigerator_top", 1);
		live.along("washbasin", 1);
		live.along("television", 1);
		live.along("armchair", 1);
		live.store("dresser", "home", 1);
		Furnish.table(d, live.midX(), y, live.midZ(), "round_table", chair(d, "wooden_chair"), 2);
		live.mount(rng.pick("travel_poster", "show_poster", "portrait", "landscape_painting"), 2);
	}
}
