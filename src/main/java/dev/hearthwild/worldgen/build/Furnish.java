package dev.hearthwild.worldgen.build;

import dev.hearthwild.landscape.Rng;
import net.minecraft.core.Direction;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;

/** Fits out inhabited rooms. Every routine works for any room size and never blocks a doorway. */
final class Furnish {
	private static final String[] BEDS = {"red_bed", "blue_bed", "green_bed", "white_bed", "brown_bed", "yellow_bed", "light_blue_bed", "orange_bed"};
	private static final String[] CARPETS = {"red_carpet", "blue_carpet", "green_carpet", "brown_carpet", "orange_carpet", "cyan_carpet"};

	private Furnish() {
	}

	static BlockState lantern(boolean hanging) {
		return Draft.s("lantern").setValue(BlockStateProperties.HANGING, hanging);
	}

	/** A table with chairs drawn up to it. */
	static boolean table(Draft d, int x, int y, int z, String table, String chair, int seats) {
		if (!d.put(x, y, z, table, Draft.N)) {
			return false;
		}
		int k = d.rng.below(4);
		for (int i = 0; i < 4 && seats > 0; i++) {
			Direction s = Draft.SIDES[k + i & 3];
			if (d.put(x + s.getStepX(), y, z + s.getStepZ(), chair, s.getOpposite())) {
				seats--;
			}
		}
		return true;
	}

	static void rug(Room r, String carpet, int hx, int hz) {
		for (int x = r.midX() - hx; x <= r.midX() + hx; x++) {
			for (int z = r.midZ() - hz; z <= r.midZ() + hz; z++) {
				if (r.d.air(x, r.y, z) && r.d.solid(x, r.y - 1, z) && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) {
					r.d.set(x, r.y, z, carpet);
				}
			}
		}
	}

	static void living(Room r) {
		Draft d = r.d;
		Rng rng = d.rng;
		r.alongBlank("bookcase", "bookcase", 1 + r.area() / 24);
		r.along("armchair", 2);
		if (rng.chance(0.3)) {
			r.along("piano", 1);
		} else {
			r.along("grandfather_clock", 1);
		}
		r.store("dresser", "home", 1);
		d.put(r.midX(), r.y, r.midZ(), "coffee_table", Draft.SIDES[rng.below(4)]);
		if (rng.chance(0.7)) {
			rug(r, rng.pick(CARPETS), Math.min(2, r.w() / 3), Math.min(1, r.l() / 3));
		}
		r.along(rng.pick("potted_palm", "flower_pot_clay", "globe"), 1);
		r.mount("portrait", 1);
		r.mount("landscape_painting", 1);
		if (rng.chance(0.4)) {
			r.mount("wall_clock", 1);
		}
	}

	static void kitchen(Room r) {
		Draft d = r.d;
		Rng rng = d.rng;
		r.along(rng.chance(0.5) ? "smoker" : "cooker", 1);
		r.along("water_cauldron[level=3]", 1);
		r.store("stocked_shelf", "kitchen", 1);
		r.store("dresser", "kitchen", 1);
		r.along("crafting_table", 1);
		r.along("barrel[facing=up]", 1 + rng.below(2));
		r.mount("hanging_pans", 2);
		if (r.area() >= 12) {
			table(d, r.midX(), r.y, r.midZ(), "round_table", "wooden_chair", 3);
		}
		if (rng.chance(0.4)) {
			r.along("sacks", 1);
		}
	}

	/** Returns the number of villagers who sleep here. */
	static int bedroom(Room r, int beds) {
		Draft d = r.d;
		String bed = d.rng.pick(BEDS);
		int n = 0;
		for (int i = 0; i < beds; i++) {
			if (r.bed(bed)) {
				n++;
			}
		}
		r.store("nightstand", "bedroom", 1);
		for (Room.Slot s : r.slots()) {
			if (d.solid(s.x() - s.facing().getStepX(), r.y + 1, s.z() - s.facing().getStepZ()) && d.tall(s.x(), r.y, s.z(), "wardrobe", "wardrobe_top", s.facing())) {
				d.loot(s.x(), r.y, s.z(), "wardrobe");
				break;
			}
		}
		if (d.rng.chance(0.5)) {
			r.store("dresser", "bedroom", 1);
		}
		r.mount(d.rng.pick("mirror", "portrait", "landscape_painting"), 1);
		if (d.rng.chance(0.6)) {
			rug(r, d.rng.pick(CARPETS), 1, 0);
		}
		return n;
	}

	/** A workplace that gives a villager a trade. */
	static void trade(Room r) {
		String job = r.d.rng.pick("loom[facing=north]", "cartography_table", "fletching_table", "stonecutter", "lectern", "brewing_stand", "composter", "cauldron");
		r.along(job, 1);
	}

	static void hearth(Draft d, int x, int y, int z, Direction in, String mat) {
		// The fire sits in the thickness of the chimney breast.
		Direction side = in.getClockWise();
		Mat m = Draft.mat(mat);
		for (int k = -1; k <= 1; k++) {
			for (int h = 0; h < 3; h++) {
				d.set(x + side.getStepX() * k, y + h, z + side.getStepZ() * k, m);
			}
		}
		d.set(x, y, z, Draft.s("campfire").setValue(BlockStateProperties.HORIZONTAL_FACING, in));
		d.set(x, y - 1, z, m);
		d.reserve(x + in.getStepX(), y, z + in.getStepZ());
	}

	static void cellar(Draft d, int x0, int z0, int x1, int z1, int hatchX, int hatchZ) {
		// Rooms under the house: stone walls, reached by a ladder from a trapdoor in the floor.
		int y = -5;
		d.walls(x0 - 1, y, z0 - 1, x1 + 1, y + 3, z1 + 1, "fieldstone*3|mossy_fieldstone*2|cobblestone");
		d.fill(x0 - 1, y - 1, z0 - 1, x1 + 1, y - 1, z1 + 1, "packed_mud*2|gravel_path|flagstones");
		d.fill(x0, y + 3, z0, x1, y + 3, z1, "fieldstone");
		d.clear(x0, y, z0, x1, y + 2, z1);
		for (int h = y; h < -1; h++) {
			d.set(hatchX, h, hatchZ, "ladder", Draft.S);
			d.set(hatchX, h, hatchZ - 1, "fieldstone");
			d.reserve(hatchX, h, hatchZ);
		}
		d.set(hatchX, -1, hatchZ, "spruce_trapdoor[half=top,facing=south]");
		d.set(hatchX, 0, hatchZ, Draft.AIR);
		d.set(hatchX, 1, hatchZ, Draft.AIR);
		d.reserve(hatchX, 0, hatchZ);
		d.reserve(hatchX, 1, hatchZ);
		d.reserve(hatchX, y, hatchZ + 1);
		Room r = d.room("cellar", x0, z0, x1, z1, y, 3);
		switch (d.rng.below(4)) {
			case 0 -> {
				r.store("barrel[facing=up]", "cellar", 3);
				r.along("rusted_drum", 0);
				r.store("small_crate", "cellar", 2);
				r.along("sacks", 2);
				r.mount("shelf_fungus", 1);
			}
			case 1 -> {
				r.along("brewing_stand", 1);
				r.along("bookcase", 2);
				r.along("glassware", 1);
				r.along("water_cauldron[level=2]", 1);
				r.store("small_crate", "alchemist", 1);
				r.along("skeleton_skull", 1);
				r.mount("star_chart", 1);
				r.strew("candles", 0.08);
			}
			case 2 -> {
				d.put(r.midX(), y, r.midZ(), "altar", Draft.N);
				r.along("candles", 4);
				r.store("chest", "hidden_shrine", 1);
				r.mount("wall_moss", 2);
			}
			default -> {
				r.store("wooden_crate", "smuggler", 2);
				r.along("open_box", 1);
				table(d, r.midX(), y, r.midZ(), "round_table", "stool", 2);
				r.mount("wall_map", 1);
				r.store("chest", "smuggler", 1);
			}
		}
		r.strew("corner_web", 0.03);
		d.hang(r.midX(), y + 2, r.midZ(), lantern(true));
	}
}
