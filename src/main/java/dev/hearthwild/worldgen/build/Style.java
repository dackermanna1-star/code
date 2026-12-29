package dev.hearthwild.worldgen.build;

import dev.hearthwild.landscape.Geology;
import dev.hearthwild.landscape.Region;
import dev.hearthwild.landscape.Rng;

/**
 * Regional building tradition: what the walls, frames and roofs of a settlement are made from. Materials follow the
 * local bedrock and timber, so a village looks as if it was built from its surroundings.
 *
 * @param base foundation and plinth
 * @param wall masonry or render of the ground floor
 * @param upper masonry or render of upper floors and gables
 * @param frame timber-frame panel family, or null for solid walls
 * @param post corner posts and beams
 * @param roof roof family, or null for flat roofs
 */
public record Style(String base, String wall, String upper, String frame, String post, String roof, String floor, String door, String window, String wood, String plank, String chimney, String fence, String inner, String paving) {
	boolean flat() {
		return roof == null;
	}

	static Style of(Region r, Geology g, Rng rng) {
		String stone = switch (g) {
			case LIMESTONE -> "limestone_ashlar*5|mossy_limestone_ashlar*2|limestone_bricks";
			case SANDSTONE, RED_STRATA -> "cut_sandstone*3|sandstone*2|smooth_sandstone";
			case BASALT, SLATE -> "fieldstone*4|mossy_fieldstone*2|granite_ashlar";
			case GRANITE -> "fieldstone*5|mossy_fieldstone*2";
		};
		String rubble = g == Geology.LIMESTONE ? "limestone*4|limestone_bricks*2|mossy_limestone" : "fieldstone*6|mossy_fieldstone*2|drystone";
		return switch (r) {
			case BROADWOOD, ROLLING_MEADOWS -> {
				String f = rng.pick("oak_timber_frame", "oak_timber_frame", "ochre_timber_frame");
				yield new Style(stone, rng.chance(0.4) ? rubble : null, null, f, "timber_beam", rng.pick("thatch", "thatch", "shingle_roof"), "worn_floorboards*4|oak_planks", "cottage_door", "leaded_window_pane", "oak", "oak_planks", "red_bricks*3|weathered_bricks", "picket_fence", "plaster_cream", "flagstones*3|mossy_ground|gravel_path");
			}
			case AMBERWOOD -> {
				boolean brick = rng.chance(0.55);
				yield new Style(stone, "red_bricks*5|weathered_bricks*2", brick ? "red_bricks*5|weathered_bricks*2" : null, brick ? null : rng.pick("oak_timber_frame", "grey_timber_frame"), "timber_beam", rng.pick("slate_roof", "shingle_roof"), "polished_floorboards*3|maple_planks", "panelled_door", "cottage_window_pane", "maple", "maple_planks", "red_bricks*3|weathered_bricks", "wrought_iron_fence", "wallpaper_sage", "flagstones*3|cobble_setts");
			}
			case ASPEN_GROVE, ALPINE_MEADOW -> new Style(stone, rubble, rng.pick("pine_planks", "peeling_siding*2|white_siding*3", "spruce_planks"), null, "stripped_pine_log", rng.pick("shingle_roof", "weathered_shingle_roof"), "pine_planks", "panelled_door", "cottage_window_pane", "pine", "pine_planks", rubble, "pine_fence", "pine_planks", "gravel_path*3|flagstones");
			case HEATHER_MOOR -> new Style("drystone*4|mossy_fieldstone", "fieldstone*5|mossy_fieldstone*3|drystone*2", "fieldstone*5|mossy_fieldstone*2", null, "weathered_beam", rng.pick("slate_roof", "thatch"), "flagstones*3|worn_floorboards", "boarded_door", "leaded_window_pane", "spruce", "spruce_planks", "fieldstone*4|mossy_fieldstone", "wattle_fence", "plaster_white", "flagstones*3|mossy_ground");
			case PINEWOOD, CONIFER_FOREST -> new Style(rubble, rng.chance(0.5) ? "stripped_pine_log[axis=x]" : rubble, rng.pick("pine_planks", "spruce_planks"), null, "pine_log", rng.pick("weathered_shingle_roof", "shingle_roof"), "pine_planks", "boarded_door", "cottage_window_pane", "pine", "pine_planks", rubble, "split_rail_fence", "pine_planks", "gravel_path*3|mossy_ground");
			case FROSTPINE, FROZEN_BARRENS -> new Style(stone, rng.pick("red_siding", "blue_siding", "stripped_spruce_log[axis=x]"), rng.pick("red_siding", "blue_siding"), null, "stripped_spruce_log", "shingle_roof", "spruce_planks", "panelled_door", "cottage_window_pane", "spruce", "spruce_planks", rubble, "spruce_fence", "wainscot", "gravel_path*3|cobble_setts");
			case OLIVE_COAST -> new Style(stone, rng.pick("whitewashed_bricks", "plaster_cream", "limestone*3|limestone_bricks", "plaster_ochre", "plaster_rose"), rng.pick("plaster_white", "plaster_cream"), null, "weathered_beam", "terracotta_roof", "terracotta_tiles", "panelled_door", "cottage_window_pane", "olive", "olive_planks", "whitewashed_bricks", "drystone_wall", "plaster_white", "terracotta_tiles*2|gravel_path*3");
			case BLOSSOM_VALE -> new Style(stone, null, null, "grey_timber_frame", "dark_oak_log", "slate_roof", "polished_floorboards", "panelled_door", "leaded_window_pane", "cherry", "cherry_planks", "whitewashed_bricks", "cherry_fence", "plaster_white", "flagstones*3|gravel_path*2");
			case GOLDEN_STEPPE -> new Style("mud_bricks*3|packed_mud", rng.pick("plaster_ochre", "plaster_umber", "packed_mud*2|mud_bricks*3"), rng.pick("plaster_ochre", "plaster_cream"), null, "weathered_beam", rng.chance(0.5) ? "thatch" : null, "terracotta_tiles", "boarded_door", "cottage_window_pane", "acacia", "acacia_planks", "mud_bricks", "wattle_fence", "plaster_cream", "steppe_ground*2|gravel_path");
			case DUNE_SEA, PAINTED_CANYON -> new Style("cut_sandstone*3|sandstone", rng.pick("plaster_umber", "plaster_ochre", "smooth_sandstone*3|cut_sandstone", "mud_bricks*4|packed_mud"), rng.pick("plaster_ochre", "plaster_cream", "smooth_sandstone"), null, "weathered_beam", null, "terracotta_tiles*4|cut_sandstone", "boarded_door", "cottage_window_pane", "acacia", "acacia_planks", "mud_bricks", "wattle_fence", "plaster_cream", "smooth_sandstone*2|cut_sandstone");
			case RAINFOREST -> new Style("fieldstone*2|mossy_fieldstone*4", "jungle_planks*2|bamboo_planks", "bamboo_planks*2|jungle_planks", null, "stripped_jungle_log", "thatch", "jungle_planks", "jungle_door", "cottage_window_pane", "jungle", "jungle_planks", "mossy_fieldstone", "jungle_fence", "bamboo_planks", "gravel_path*2|mossy_ground*2");
			default -> new Style(stone, rubble, null, "oak_timber_frame", "timber_beam", "shingle_roof", "worn_floorboards", "cottage_door", "cottage_window_pane", "oak", "oak_planks", "red_bricks", "oak_fence", "plaster_cream", "flagstones*3|gravel_path");
		};
	}
}
