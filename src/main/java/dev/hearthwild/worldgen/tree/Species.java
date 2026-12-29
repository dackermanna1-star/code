package dev.hearthwild.worldgen.tree;

import static dev.hearthwild.block.HwBlocks.state;

import java.util.Locale;
import net.minecraft.world.level.block.state.BlockState;

/** Tree species: growth habit plus the blocks they are made of. */
public enum Species {
	BEECH(Habit.BROAD, "beech_log", "beech", "beech_leaves", null, 15, 24, 0.46, 5.2),
	OAK(Habit.SPREADING, "oak_log", "oak", "oak_leaves", null, 11, 17, 0.42, 6.2),
	OLD_OAK(Habit.SPREADING, "oak_log", "oak", "oak_leaves", null, 17, 23, 0.34, 9.5),
	BIRCH(Habit.SLENDER, "birch_log", "birch", "birch_leaves", null, 12, 19, 0.42, 2.9),
	MAPLE_RED(Habit.BROAD, "maple_log", "maple", "red_maple_leaves", "orange_maple_leaves", 13, 21, 0.44, 5.0),
	MAPLE_ORANGE(Habit.BROAD, "maple_log", "maple", "orange_maple_leaves", "gold_maple_leaves", 13, 21, 0.44, 5.0),
	MAPLE_GOLD(Habit.BROAD, "maple_log", "maple", "gold_maple_leaves", "orange_maple_leaves", 13, 21, 0.44, 4.8),
	ASPEN(Habit.SLENDER, "birch_log", "birch", "aspen_leaves", "golden_aspen_leaves", 12, 20, 0.45, 2.5),
	ASPEN_GOLD(Habit.SLENDER, "birch_log", "birch", "golden_aspen_leaves", "aspen_leaves", 12, 20, 0.45, 2.5),
	PINE(Habit.SCOTS, "pine_log", "pine", "pine_needles", null, 16, 28, 0.62, 4.4),
	SPRUCE(Habit.CONIFER, "spruce_log", "spruce", "spruce_leaves", null, 16, 29, 0.2, 4.2),
	FIR(Habit.CONIFER, "spruce_log", "spruce", "spruce_leaves", null, 26, 40, 0.34, 5.0),
	LARCH(Habit.CONIFER, "spruce_log", "spruce", "larch_needles", null, 14, 24, 0.28, 3.4),
	WILLOW(Habit.WEEPING, "willow_log", "willow", "willow_leaves", null, 11, 16, 0.4, 6.2),
	KAPOK(Habit.EMERGENT, "kapok_log", "kapok", "kapok_leaves", null, 32, 44, 0.62, 11),
	JUNGLE(Habit.BROAD, "jungle_log", "jungle", "jungle_leaves", null, 17, 27, 0.58, 5.4),
	PALM(Habit.PALM, "palm_trunk", "jungle", "palm_fronds", null, 7, 13, 1, 5),
	OLIVE(Habit.SPREADING, "olive_log", "olive", "olive_leaves", null, 5, 8, 0.28, 3.7),
	CYPRESS(Habit.COLUMN, "spruce_log", "spruce", "cypress_foliage", null, 10, 18, 0.10, 1.7),
	BALD_CYPRESS(Habit.SWAMP, "willow_log", "willow", "mangle_leaves", null, 16, 26, 0.55, 5.2),
	BLOSSOM(Habit.SPREADING, "cherry_log", "cherry", "blossom_leaves", "cherry_leaves", 10, 14, 0.4, 5.6),
	ACACIA(Habit.UMBRELLA, "acacia_log", "acacia", "acacia_leaves", null, 8, 13, 0.55, 5.6),
	DEAD(Habit.SPREADING, "deadwood_log", "deadwood", null, null, 7, 15, 0.35, 4.4),
	ELDER(Habit.ELDER, "oak_log", "oak", "oak_leaves", "beech_leaves", 34, 40, 0.34, 14);

	/** Overall shape. */
	enum Habit {
		BROAD, SPREADING, SLENDER, SCOTS, CONIFER, WEEPING, EMERGENT, PALM, COLUMN, SWAMP, UMBRELLA, ELDER
	}

	final Habit habit;
	final int minHeight;
	final int maxHeight;
	/** Fraction of the trunk that is bare. */
	final double clear;
	final double crown;
	private final String log;
	private final String limb;
	private final String leaves;
	private final String alt;
	private Blocks blocks;

	record Blocks(BlockState log, BlockState wood, BlockState limb, BlockState twig, BlockState leaves, BlockState alt) {
	}

	Species(Habit habit, String log, String limb, String leaves, String alt, int minHeight, int maxHeight, double clear, double crown) {
		this.habit = habit;
		this.log = log;
		this.limb = limb;
		this.leaves = leaves;
		this.alt = alt;
		this.minHeight = minHeight;
		this.maxHeight = maxHeight;
		this.clear = clear;
		this.crown = crown;
	}

	Blocks blocks() {
		Blocks b = blocks;
		if (b == null) {
			BlockState leaf = leaves == null ? null : state(leaves);
			b = new Blocks(state(log), state(log.endsWith("_log") && !log.startsWith("dead") ? log.replace("_log", "_wood") : log), state(limb + "_branch"), state(limb + "_twig"), leaf, alt == null ? leaf : state(alt));
			blocks = b;
		}
		return b;
	}

	/** Species grown from a sapling. */
	public static Species ofSapling(String name, dev.hearthwild.landscape.Rng rng) {
		return switch (name) {
			case "maple" -> rng.pick(MAPLE_RED, MAPLE_ORANGE, MAPLE_GOLD);
			case "aspen" -> rng.chance(0.4) ? ASPEN_GOLD : ASPEN;
			default -> valueOf(name.toUpperCase(Locale.ROOT));
		};
	}

}
