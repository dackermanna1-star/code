package dev.hearthwild.worldgen.build;

/**
 * Finishes of an institutional building.
 *
 * @param pier façade piers, @param wall sill and infill, @param band floor bands, @param window glazing
 * @param period façade bay width including its pier, @param sill window sill height, @param tall window height
 */
record Look(String pier, String wall, String band, String window, int period, int sill, int tall, String lower, String dado, String upper, String hall, String room, String ceiling, String door, String cap) {
	static final String CONCRETE = "concrete_raw*5|concrete_stained*3|concrete_cracked";

	static Look hospital() {
		return new Look("limestone_ashlar", "plaster_white*6|concrete_stained*2|plaster_broken", CONCRETE, "industrial_window_pane", 4, 1, 2, "dado_green_lower", "dado_green", "institutional_wall*6|plaster_mouldy|plaster_broken", "checker_tiles*8|linoleum_torn", "linoleum_green*8|linoleum_torn*2|white_tiles", "acoustic_ceiling*7|stained_acoustic_ceiling*3", "ward_door", "limestone_ashlar_slab");
	}

	static Look school() {
		return new Look("red_bricks*5|weathered_bricks", "red_bricks*5|weathered_bricks*2", "limestone_ashlar", "industrial_window_pane", 5, 1, 2, "dado_blue_lower", "dado_blue", "institutional_wall*6|plaster_broken", "linoleum_grey*6|linoleum_torn", "parquet*6|worn_floorboards*2", "acoustic_ceiling*7|stained_acoustic_ceiling*2", "panelled_door", "limestone_ashlar_slab");
	}

	static Look barracks() {
		return new Look("concrete_formed", "buff_bricks*6|concrete_stained", CONCRETE, "industrial_window_pane", 4, 1, 1, "dado_green_lower", "dado_green", "institutional_wall*5|concrete_stained", "linoleum_grey", "linoleum_grey*4|concrete_raw", "concrete_raw*3|concrete_stained", "steel_door", "concrete_raw_slab");
	}

	static Look laboratory() {
		return new Look("concrete_formed", "white_tiles*8|grimy_tiles*2", "concrete_formed*5|concrete_stained", "curtain_wall_glass_pane", 5, 0, 3, "white_tiles*6|grimy_tiles", "white_tiles*6|grimy_tiles", "white_tiles*8|grimy_tiles*3", "terrazzo", "hex_tiles*5|white_tiles", "acoustic_ceiling*8|stained_acoustic_ceiling", "steel_door", "steel_plate_slab");
	}

	static Look tenement() {
		return new Look("concrete_raw*5|concrete_stained*3", "concrete_raw*4|concrete_stained*3|concrete_cracked", "concrete_stained*3|concrete_raw*2", "industrial_window_pane", 4, 1, 2, "dado_green_lower", "dado_green", "institutional_wall*4|plaster_mouldy", "terrazzo*4|concrete_stained", "parquet*4|worn_floorboards", "plaster_white*5|plaster_broken", "panelled_door", "concrete_raw_slab");
	}

	static Look bunker() {
		return new Look(CONCRETE, CONCRETE, CONCRETE, "iron_bars", 99, 1, 1, "concrete_formed*5|concrete_stained", "concrete_formed*5|concrete_stained", "concrete_raw*4|concrete_formed*3|concrete_stained", "concrete_stained*2|tread_plate", "concrete_raw*3|linoleum_grey*2", "concrete_raw*4|concrete_stained", "steel_door", "concrete_raw_slab");
	}

	static Look office() {
		return new Look("concrete_formed", "concrete_formed", "steel_plate", "curtain_wall_glass", 6, 0, 4, "plaster_white", "plaster_white", "plaster_white*8|plaster_mouldy", "marble_white*5|marble_green", "carpet_grey*6|carpet_blue*2", "acoustic_ceiling*8|stained_acoustic_ceiling", "glazed_door", "steel_plate_slab");
	}
}
