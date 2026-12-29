package dev.terraphonic.acoustics;

import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.tags.BlockTags;
import net.minecraft.tags.FluidTags;
import net.minecraft.world.level.EmptyBlockGetter;
import net.minecraft.world.level.block.AbstractFurnaceBlock;
import net.minecraft.world.level.block.BaseFireBlock;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.BushBlock;
import net.minecraft.world.level.block.CampfireBlock;
import net.minecraft.world.level.block.DoorBlock;
import net.minecraft.world.level.block.FenceGateBlock;
import net.minecraft.world.level.block.LeavesBlock;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.TrapDoorBlock;
import net.minecraft.world.level.block.VegetationBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.material.FluidState;
import net.minecraft.world.phys.shapes.VoxelShape;

import java.util.Arrays;

/**
 * Condenses every {@link BlockState} into one int, computed once per state. Everything downstream
 * (ray tracing, reverb estimation, emitter discovery) works on these ints instead of block states,
 * which is what keeps a section snapshot in the tens of microseconds.
 *
 * <pre>
 * bits 0-3   {@link Material}
 * bits 4-5   coverage: 0 open, 1 slight, 2 partial (blocks sound paths), 3 full cube
 * bits 8-12  {@link #FEATURE_NONE feature}: what this block could sound like on its own
 * bits 16-19 {@link Theme}: architectural hint used to recognise structures
 * </pre>
 *
 * Only the client thread fills the table.
 */
public final class BlockTraits {
	public static final int FEATURE_NONE = 0;
	public static final int FEATURE_BROADLEAF = 1;
	public static final int FEATURE_CONIFER = 2;
	public static final int FEATURE_GRASS = 3;
	public static final int FEATURE_WATER_STILL = 4;
	public static final int FEATURE_WATER_FLOWING = 5;
	public static final int FEATURE_WATER_FALLING = 6;
	public static final int FEATURE_LAVA = 7;
	public static final int FEATURE_FIRE = 8;
	public static final int FEATURE_CAMPFIRE = 9;
	public static final int FEATURE_TORCH = 10;
	public static final int FEATURE_FURNACE = 11;
	public static final int FEATURE_DRIPSTONE = 12;
	public static final int FEATURE_COUNT = 13;

	/** Families of building material; a high count nearby tells the ambience what kind of place this is. */
	public enum Theme {
		NONE, TIMBER, MASONRY, DEEPSLATE_WORKS, METALWORK, CHAINS, COBWEB, RAIL, SCULK, NETHER_WORKS, PRISMARINE;
		static final Theme[] VALUES = values();
	}

	private static final int UNSET = -1;
	private static int[] table = new int[0];

	private BlockTraits() {
	}

	public static int of(BlockState state) {
		int id = Block.getId(state);
		if (id >= table.length) {
			int old = table.length;
			table = Arrays.copyOf(table, Math.max(id + 1024, Block.BLOCK_STATE_REGISTRY.size()));
			Arrays.fill(table, old, table.length, UNSET);
		}
		int traits = table[id];
		if (traits == UNSET) {
			traits = compute(state);
			table[id] = traits;
		}
		return traits;
	}

	/** Block tags drive classification, so the table is rebuilt whenever a server sends new tags. */
	public static void invalidate() {
		table = new int[0];
	}

	public static Material material(int traits) {
		return Material.byId(traits & 0xF);
	}

	public static int coverage(int traits) {
		return traits >> 4 & 3;
	}

	/** The byte stored in section snapshots: material plus coverage. */
	public static byte cell(int traits) {
		return (byte) (traits & 0x3F);
	}

	public static int feature(int traits) {
		return traits >> 8 & 0x1F;
	}

	public static Theme theme(int traits) {
		return Theme.VALUES[traits >> 16 & 0xF];
	}

	private static int compute(BlockState state) {
		if (state.isAir()) {
			return 0;
		}
		int coverage = coverageOf(state);
		Material material = materialOf(state);
		int feature = featureOf(state);
		FluidState fluid = state.getFluidState();
		if (!fluid.isEmpty() && coverage < 2) {
			material = fluid.is(FluidTags.LAVA) ? Material.LAVA : Material.WATER;
			coverage = 2;
		} else if (coverage == 0) {
			material = material == Material.FOLIAGE ? Material.FOLIAGE : Material.AIR;
		}
		return material.ordinal() | coverage << 4 | feature << 8 | themeOf(state).ordinal() << 16;
	}

	private static int coverageOf(BlockState state) {
		if (state.getBlock() instanceof LeavesBlock) {
			return 1;
		}
		if (state.hasProperty(DoorBlock.OPEN) && (state.getBlock() instanceof DoorBlock || state.getBlock() instanceof TrapDoorBlock || state.getBlock() instanceof FenceGateBlock)) {
			return state.getValue(DoorBlock.OPEN) || state.getBlock() instanceof FenceGateBlock ? 1 : 2;
		}
		VoxelShape shape;
		try {
			shape = state.getCollisionShape(EmptyBlockGetter.INSTANCE, BlockPos.ZERO);
		} catch (RuntimeException e) {
			return state.canOcclude() ? 3 : 0; // some modded shapes insist on a real level
		}
		if (shape.isEmpty()) {
			return 0;
		}
		if (Block.isShapeFullBlock(shape)) {
			return 3;
		}
		double[] volume = {0};
		shape.forAllBoxes((x0, y0, z0, x1, y1, z1) -> volume[0] += (x1 - x0) * (y1 - y0) * (z1 - z0));
		return volume[0] >= 0.8 ? 3 : volume[0] >= 0.42 ? 2 : volume[0] >= 0.1 ? 1 : 0;
	}

	public static Material materialOf(BlockState state) {
		SoundType type = state.getSoundType();
		Block block = state.getBlock();
		if (block instanceof LeavesBlock || block instanceof VegetationBlock || block instanceof BushBlock) {
			return Material.FOLIAGE;
		}
		if (state.is(BlockTags.WOOL) || state.is(BlockTags.WOOL_CARPETS) || state.is(BlockTags.BEDS) || type == SoundType.MOSS || type == SoundType.MOSS_CARPET) {
			return Material.CLOTH;
		}
		if (state.is(BlockTags.SNOW) || type == SoundType.SNOW || type == SoundType.POWDER_SNOW) {
			return Material.SNOW;
		}
		if (state.is(BlockTags.ICE)) {
			return Material.ICE;
		}
		if (state.is(BlockTags.PLANKS) || state.is(BlockTags.LOGS) || state.is(BlockTags.MINEABLE_WITH_AXE)) {
			return Material.WOOD;
		}
		if (state.is(BlockTags.SAND)) {
			return Material.SAND;
		}
		if (state.is(BlockTags.DIRT) || state.is(BlockTags.MINEABLE_WITH_SHOVEL)) {
			return Material.SOIL;
		}
		if (type == SoundType.GLASS) {
			return Material.GLASS;
		}
		if (type == SoundType.METAL || type == SoundType.COPPER || type == SoundType.COPPER_BULB || type == SoundType.COPPER_GRATE
				|| type == SoundType.NETHERITE_BLOCK || type == SoundType.ANVIL || type == SoundType.CHAIN || type == SoundType.LANTERN || type == SoundType.IRON) {
			return Material.METAL;
		}
		if (type == SoundType.WOOD || type == SoundType.LADDER || type == SoundType.SCAFFOLDING || type == SoundType.BAMBOO) {
			return Material.WOOD;
		}
		if (type == SoundType.GRASS || type == SoundType.CROP || type == SoundType.VINE || type == SoundType.ROOTS || type == SoundType.AZALEA) {
			return state.canOcclude() ? Material.SOIL : Material.FOLIAGE;
		}
		if (type == SoundType.SLIME_BLOCK || type == SoundType.HONEY_BLOCK || type == SoundType.SCULK) {
			return Material.CLOTH;
		}
		return Material.STONE;
	}

	private static int featureOf(BlockState state) {
		Block block = state.getBlock();
		if (block instanceof LeavesBlock) {
			String path = path(block);
			return path.startsWith("spruce") || path.contains("pine") || path.contains("fir") || path.contains("redwood") || path.contains("larch")
					? FEATURE_CONIFER : FEATURE_BROADLEAF;
		}
		if (block instanceof BaseFireBlock) {
			return FEATURE_FIRE;
		}
		if (block instanceof CampfireBlock) {
			return CampfireBlock.isLitCampfire(state) ? FEATURE_CAMPFIRE : FEATURE_NONE;
		}
		if (block instanceof AbstractFurnaceBlock) {
			return state.getValue(AbstractFurnaceBlock.LIT) ? FEATURE_FURNACE : FEATURE_NONE;
		}
		FluidState fluid = state.getFluidState();
		if (!fluid.isEmpty()) {
			if (fluid.is(FluidTags.LAVA)) {
				return FEATURE_LAVA;
			}
			if (fluid.isSource()) {
				return FEATURE_WATER_STILL;
			}
			return fluid.hasProperty(net.minecraft.world.level.material.FlowingFluid.FALLING) && fluid.getValue(net.minecraft.world.level.material.FlowingFluid.FALLING)
					? FEATURE_WATER_FALLING : FEATURE_WATER_FLOWING;
		}
		String path = path(block);
		if (path.endsWith("torch") && !path.startsWith("redstone")) {
			return FEATURE_TORCH;
		}
		if (path.equals("pointed_dripstone")) {
			return FEATURE_DRIPSTONE;
		}
		if (state.is(BlockTags.CROPS) || path.equals("short_grass") || path.equals("tall_grass") || path.equals("fern") || path.equals("large_fern")
				|| path.equals("bush") || path.equals("tall_dry_grass") || path.equals("short_dry_grass") || path.equals("sugar_cane")) {
			return FEATURE_GRASS;
		}
		return FEATURE_NONE;
	}

	private static Theme themeOf(BlockState state) {
		String path = path(state.getBlock());
		if (path.equals("cobweb")) {
			return Theme.COBWEB;
		}
		if (path.endsWith("rail")) {
			return Theme.RAIL;
		}
		if (path.startsWith("sculk")) {
			return Theme.SCULK;
		}
		if (path.contains("chain") || path.endsWith("lantern")) {
			return Theme.CHAINS;
		}
		if (path.contains("deepslate") && (path.contains("brick") || path.contains("tile") || path.contains("polished") || path.contains("chiseled"))) {
			return Theme.DEEPSLATE_WORKS;
		}
		if (path.contains("nether_brick") || path.contains("polished_blackstone")) {
			return Theme.NETHER_WORKS;
		}
		if (path.contains("prismarine")) {
			return Theme.PRISMARINE;
		}
		if (path.contains("copper") || path.startsWith("iron_") || path.equals("heavy_core") || path.equals("trial_spawner")) {
			return path.endsWith("ore") ? Theme.NONE : Theme.METALWORK;
		}
		if (path.contains("stone_brick") || path.contains("tuff_brick") || path.contains("cobblestone") || path.endsWith("bricks")) {
			return Theme.MASONRY;
		}
		if (state.is(BlockTags.PLANKS) || state.is(BlockTags.WOODEN_FENCES) || state.is(BlockTags.WOODEN_STAIRS) || state.is(BlockTags.WOODEN_SLABS)) {
			return Theme.TIMBER;
		}
		return Theme.NONE;
	}

	private static String path(Block block) {
		return BuiltInRegistries.BLOCK.getKey(block).getPath();
	}
}
