package dev.stratus.client.surface;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.tags.BlockTags;
import net.minecraft.tags.FluidTags;
import net.minecraft.world.level.EmptyBlockGetter;
import net.minecraft.world.level.block.AzaleaBlock;
import net.minecraft.world.level.block.BambooStalkBlock;
import net.minecraft.world.level.block.BaseCoralPlantTypeBlock;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.CactusFlowerBlock;
import net.minecraft.world.level.block.CaveVines;
import net.minecraft.world.level.block.FlowerBedBlock;
import net.minecraft.world.level.block.HangingMossBlock;
import net.minecraft.world.level.block.HangingRootsBlock;
import net.minecraft.world.level.block.KelpBlock;
import net.minecraft.world.level.block.KelpPlantBlock;
import net.minecraft.world.level.block.LeafLitterBlock;
import net.minecraft.world.level.block.LeavesBlock;
import net.minecraft.world.level.block.LightBlock;
import net.minecraft.world.level.block.MushroomBlock;
import net.minecraft.world.level.block.SeagrassBlock;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.SugarCaneBlock;
import net.minecraft.world.level.block.TallSeagrassBlock;
import net.minecraft.world.level.block.TwistingVinesBlock;
import net.minecraft.world.level.block.TwistingVinesPlantBlock;
import net.minecraft.world.level.block.VegetationBlock;
import net.minecraft.world.level.block.VineBlock;
import net.minecraft.world.level.block.WaterlilyBlock;
import net.minecraft.world.level.block.WeepingVinesBlock;
import net.minecraft.world.level.block.WeepingVinesPlantBlock;
import net.minecraft.world.level.block.state.BlockState;

import java.util.Set;

/**
 * Per-block-state classification, computed once and cached in a flat array.
 *
 * <p>Classification relies on block classes, tags and sound types rather than block ids, so blocks from other mods are
 * handled sensibly without a compatibility list.
 */
public final class BlockTraits {
	private static final Set<SoundType> STONE_SOUNDS = Set.of(
			SoundType.STONE, SoundType.DEEPSLATE, SoundType.DEEPSLATE_BRICKS, SoundType.DEEPSLATE_TILES,
			SoundType.POLISHED_DEEPSLATE, SoundType.TUFF, SoundType.TUFF_BRICKS, SoundType.POLISHED_TUFF, SoundType.CALCITE,
			SoundType.BASALT, SoundType.DRIPSTONE_BLOCK, SoundType.POINTED_DRIPSTONE, SoundType.NETHER_BRICKS,
			SoundType.MUD_BRICKS, SoundType.LODESTONE, SoundType.GILDED_BLACKSTONE, SoundType.BONE_BLOCK, SoundType.RESIN_BRICKS);
	private static final Set<SoundType> SMOOTH_SOUNDS = Set.of(
			SoundType.GLASS, SoundType.METAL, SoundType.COPPER, SoundType.COPPER_BULB, SoundType.COPPER_GRATE,
			SoundType.NETHERITE_BLOCK, SoundType.ANVIL, SoundType.IRON, SoundType.HEAVY_CORE, SoundType.CHAIN,
			SoundType.LANTERN, SoundType.AMETHYST, SoundType.AMETHYST_CLUSTER);
	private static final Set<SoundType> FOLIAGE_SOUNDS = Set.of(
			SoundType.AZALEA_LEAVES, SoundType.CHERRY_LEAVES, SoundType.MOSS, SoundType.MOSS_CARPET, SoundType.AZALEA,
			SoundType.FLOWERING_AZALEA, SoundType.WET_GRASS, SoundType.VINE, SoundType.CROP, SoundType.LEAF_LITTER,
			SoundType.PINK_PETALS, SoundType.BIG_DRIPLEAF, SoundType.SMALL_DRIPLEAF);

	/** Zero means "not computed yet"; {@link #COMPUTED} is set on every valid entry. Races only repeat work. */
	private static volatile int[] cache = new int[0];
	private static final int COMPUTED = 1 << 31;

	private BlockTraits() {
	}

	/**
	 * Layout: bits 0-3 {@link MotionKind}, bits 4-6 {@link SurfaceKind}, bits 8-15 water retention, bits 16-20 height of
	 * the collision shape in sixteenths.
	 */
	public static int of(BlockState state) {
		int id = Block.getId(state);
		int[] table = cache;
		if (id >= table.length) {
			table = grow(id);
		}

		int traits = table[id];
		if (traits == 0) {
			traits = compute(state) | COMPUTED;
			table[id] = traits;
		}

		return traits;
	}

	private static synchronized int[] grow(int id) {
		if (id >= cache.length) {
			cache = new int[Math.max(Block.BLOCK_STATE_REGISTRY.size(), id + 1)];
		}

		return cache;
	}

	public static int motion(int traits) {
		return traits & 15;
	}

	public static int surface(int traits) {
		return traits >> 4 & 7;
	}

	/** The low seven bits: motion and surface kind, ready to be packed into a vertex. */
	public static int vertexClass(int traits) {
		return traits & 127;
	}

	public static int retention(int traits) {
		return traits >> 8 & 255;
	}

	public static float height(int traits) {
		return (traits >> 16 & 31) / 16.0F;
	}

	private static int compute(BlockState state) {
		MotionKind motion = classifyMotion(state);
		SurfaceKind surface = classifySurface(state);
		return motion.ordinal() | surface.ordinal() << 4 | classifyRetention(state, surface) << 8 | classifyHeight(state) << 16;
	}

	private static MotionKind classifyMotion(BlockState state) {
		Block block = state.getBlock();
		if (block instanceof LeavesBlock || block instanceof VineBlock || block instanceof BambooStalkBlock || block instanceof AzaleaBlock) {
			return MotionKind.LEAVES;
		}

		if (block instanceof SeagrassBlock || block instanceof TallSeagrassBlock || block instanceof KelpBlock
				|| block instanceof KelpPlantBlock || block instanceof BaseCoralPlantTypeBlock) {
			return MotionKind.AQUATIC;
		}

		if (block instanceof WaterlilyBlock) {
			return MotionKind.WATER_SURFACE;
		}

		if (block instanceof CaveVines || block instanceof HangingMossBlock || block instanceof HangingRootsBlock
				|| block instanceof WeepingVinesBlock || block instanceof WeepingVinesPlantBlock) {
			return MotionKind.HANGING;
		}

		if (block instanceof LeafLitterBlock || block instanceof FlowerBedBlock || block instanceof MushroomBlock
				|| block instanceof CactusFlowerBlock) {
			return MotionKind.NONE;
		}

		if (block instanceof VegetationBlock || block instanceof SugarCaneBlock || block instanceof TwistingVinesBlock
				|| block instanceof TwistingVinesPlantBlock) {
			return MotionKind.PLANT;
		}

		return MotionKind.NONE;
	}

	private static SurfaceKind classifySurface(BlockState state) {
		if (state.getFluidState().is(FluidTags.WATER) && !state.blocksMotion()) {
			return SurfaceKind.WATER;
		}

		SoundType sound = state.getSoundType();
		if (state.getFluidState().is(FluidTags.LAVA) || state.is(BlockTags.SNOW) || sound == SoundType.SNOW
				|| sound == SoundType.POWDER_SNOW || state.getBlock() instanceof LightBlock || state.is(Blocks.MAGMA_BLOCK)) {
			return SurfaceKind.INERT;
		}

		if (state.is(BlockTags.LEAVES) || state.getBlock() instanceof VegetationBlock || classifyMotion(state) != MotionKind.NONE
				|| FOLIAGE_SOUNDS.contains(sound)) {
			return SurfaceKind.FOLIAGE;
		}

		if (state.is(BlockTags.SAND) || sound == SoundType.SAND || sound == SoundType.SOUL_SAND) {
			return SurfaceKind.SAND;
		}

		if (state.is(BlockTags.DIRT) || state.is(Blocks.FARMLAND) || state.is(Blocks.DIRT_PATH) || sound == SoundType.GRASS
				|| sound == SoundType.GRAVEL || sound == SoundType.MUD || sound == SoundType.ROOTED_DIRT) {
			return SurfaceKind.SOIL;
		}

		if (STONE_SOUNDS.contains(sound)) {
			return SurfaceKind.STONE;
		}

		return state.is(BlockTags.ICE) || SMOOTH_SOUNDS.contains(sound) ? SurfaceKind.SMOOTH : SurfaceKind.POROUS;
	}

	/** How readily standing water collects on top: paths and stone hold it, sand swallows it. */
	private static int classifyRetention(BlockState state, SurfaceKind surface) {
		float retention = switch (surface) {
			case POROUS -> 0.5F;
			case SOIL -> state.is(Blocks.DIRT_PATH) || state.is(Blocks.MUD) || state.is(Blocks.FARMLAND) ? 1.0F
					: state.is(Blocks.GRAVEL) ? 0.6F : state.is(Blocks.GRASS_BLOCK) ? 0.60F : 0.85F;
			case SAND -> 0.22F;
			case STONE -> 0.95F;
			case SMOOTH -> 0.35F;
			case FOLIAGE, WATER, INERT -> 0.0F;
		};
		if (!state.isCollisionShapeFullBlock(EmptyBlockGetter.INSTANCE, BlockPos.ZERO) && !state.is(Blocks.DIRT_PATH) && !state.is(Blocks.FARMLAND)) {
			// Slabs, stairs and fences shed water.
			retention *= 0.45F;
		}

		return Math.round(retention * 255.0F);
	}

	private static int classifyHeight(BlockState state) {
		if (!state.getFluidState().isEmpty() && !state.blocksMotion()) {
			return state.getFluidState().isSource() ? 14 : Math.max(1, Math.round(state.getFluidState().getOwnHeight() * 16.0F));
		}

		if (state.isCollisionShapeFullBlock(EmptyBlockGetter.INSTANCE, BlockPos.ZERO)) {
			return 16;
		}

		double max = state.getCollisionShape(EmptyBlockGetter.INSTANCE, BlockPos.ZERO).max(Direction.Axis.Y);
		// Fences and walls collide 1.5 blocks high but are drawn one block high.
		return Double.isFinite(max) ? (int) Math.round(Math.min(Math.max(max, 0.0), 1.0) * 16.0) : 16;
	}
}
