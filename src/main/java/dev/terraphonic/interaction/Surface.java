package dev.terraphonic.interaction;

import dev.terraphonic.sound.SoundFamily;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.world.level.block.LeavesBlock;
import net.minecraft.world.level.block.state.BlockState;

import static dev.terraphonic.sound.SoundFamily.*;

/**
 * What a block sounds like when stepped on, hit or broken. A null family means Minecraft's own
 * recording is kept, which is the right call for things like wool, glass, amethyst or slime.
 */
public enum Surface {
	GRASS(STEP_GRASS, DIG_SOIL, BREAK_SOIL, DEBRIS_DIRT),
	DIRT(STEP_DIRT, DIG_SOIL, BREAK_SOIL, DEBRIS_DIRT),
	MUD(STEP_MUD, DIG_SOIL, BREAK_SOIL, null),
	GRAVEL(STEP_GRAVEL, DIG_SOIL, BREAK_SOIL, DEBRIS_DIRT),
	SAND(STEP_SAND, DIG_SOIL, BREAK_SOIL, DEBRIS_DIRT),
	SNOW(STEP_SNOW, null, null, null),
	LEAVES(STEP_LEAVES, STEP_LEAVES, BREAK_LEAVES, null),
	PLANT(null, null, BREAK_LEAVES, null),
	STONE(STEP_STONE, DIG_STONE, BREAK_STONE, DEBRIS_STONE),
	WOOD(STEP_WOOD, DIG_WOOD, BREAK_WOOD, DEBRIS_WOOD),
	METAL(STEP_METAL, null, null, null);

	public final SoundFamily step;
	public final SoundFamily dig;
	public final SoundFamily broken;
	public final SoundFamily debris;

	Surface(SoundFamily step, SoundFamily dig, SoundFamily broken, SoundFamily debris) {
		this.step = step;
		this.dig = dig;
		this.broken = broken;
		this.debris = debris;
	}

	public boolean isSoil() {
		return this == GRASS || this == DIRT || this == MUD || this == GRAVEL || this == SAND;
	}

	/**
	 * @param type  middle part of a vanilla block sound such as {@code block.gravel.step}
	 * @param state the block believed to have caused it, or null
	 * @return null for materials this mod leaves alone
	 */
	public static Surface of(String type, BlockState state) {
		// The state only refines the sound type if it really is what made the sound: near an edge
		// the block under one's feet is not always the block being walked on.
		String path = "";
		if (state != null && !state.isAir() && state.getSoundType().getStepSound().location().getPath().equals("block." + type + ".step")) {
			path = BuiltInRegistries.BLOCK.getKey(state.getBlock()).getPath();
			if (state.getBlock() instanceof LeavesBlock) {
				return LEAVES;
			}
		}
		return switch (type) {
			case "grass" -> path.isEmpty() || state.canOcclude() || path.equals("dirt_path") ? GRASS : PLANT;
			// Vanilla treats bare earth as gravel.
			case "gravel" -> path.isEmpty() || path.contains("gravel") ? GRAVEL : DIRT;
			case "suspicious_gravel" -> GRAVEL;
			case "packed_mud", "rooted_dirt", "soul_soil" -> DIRT;
			case "mud", "muddy_mangrove_roots" -> MUD;
			case "sand", "suspicious_sand" -> SAND;
			case "snow", "powder_snow" -> SNOW;
			case "azalea_leaves", "cherry_leaves", "leaf_litter" -> LEAVES;
			case "wood", "cherry_wood", "nether_wood", "bamboo_wood", "stem", "chiseled_bookshelf", "shelf", "mangrove_roots" -> WOOD;
			case "stone", "deepslate", "deepslate_bricks", "deepslate_tiles", "polished_deepslate", "basalt", "calcite", "tuff", "tuff_bricks", "polished_tuff",
					"dripstone_block", "nether_bricks", "mud_bricks", "ancient_debris", "gilded_blackstone", "nether_gold_ore", "nether_ore", "netherrack",
					"lodestone", "resin_bricks" -> STONE;
			case "metal", "iron", "copper", "copper_grate", "netherite_block", "heavy_core", "anvil" -> METAL;
			default -> null;
		};
	}

	public static Surface of(BlockState state) {
		String[] parts = state.getSoundType().getStepSound().location().getPath().split("\\.");
		return parts.length == 3 ? of(parts[1], state) : null;
	}
}
