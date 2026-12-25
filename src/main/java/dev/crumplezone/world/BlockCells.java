package dev.crumplezone.world;

import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;

import dev.crumplezone.block.RampBlock;
import dev.crumplezone.physics.CellType;
import dev.crumplezone.physics.Surface;
import dev.crumplezone.registry.ModBlocks;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.tags.BlockTags;
import net.minecraft.tags.FluidTags;
import net.minecraft.world.level.EmptyBlockGetter;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.LeavesBlock;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.shapes.VoxelShape;

/** Translates block states into what the solver needs to know: shape, grip and strength. Main thread only. */
public final class BlockCells {
	private static final Map<BlockState, CellType> CACHE = new IdentityHashMap<>();
	private static final double UNBREAKABLE = Double.POSITIVE_INFINITY;

	private BlockCells() {
	}

	public static CellType of(BlockState state, ServerLevel level, BlockPos pos) {
		if (state.isAir()) {
			return CellType.AIR;
		}

		CellType cached = CACHE.get(state);

		if (cached == null) {
			if (state.getBlock().hasDynamicShape()) {
				// Shape depends on surroundings or a block entity (shulker boxes, moving pistons), so look every time.
				return build(state, state.getCollisionShape(level, pos));
			}

			cached = build(state, state.getCollisionShape(EmptyBlockGetter.INSTANCE, BlockPos.ZERO));
			CACHE.put(state, cached);
		}

		return cached;
	}

	private static CellType build(BlockState state, VoxelShape shape) {
		if (state.getBlock() instanceof RampBlock) {
			return RampBlock.cell(state);
		}

		if (shape.isEmpty()) {
			return state.getFluidState().is(FluidTags.WATER) || state.getFluidState().is(FluidTags.LAVA) ? CellType.WATER : CellType.AIR;
		}

		List<AABB> parts = shape.toAabbs();
		double[] boxes = new double[parts.size() * 6];
		double volume = 0;

		for (int i = 0; i < parts.size(); i++) {
			AABB b = parts.get(i);
			boxes[i * 6] = b.minX;
			boxes[i * 6 + 1] = b.minY;
			boxes[i * 6 + 2] = b.minZ;
			boxes[i * 6 + 3] = b.maxX;
			// Fences are taller than they look to stop sheep, which need not concern a car.
			boxes[i * 6 + 4] = Math.min(1, b.maxY);
			boxes[i * 6 + 5] = b.maxZ;
			volume += (b.maxX - b.minX) * (Math.min(1, b.maxY) - b.minY) * (b.maxZ - b.minZ);
		}

		Surface surface = surface(state);
		boolean natural = natural(state);
		boolean thin = volume < 0.13 && parts.size() == 1 && parts.getFirst().maxY < 0.13;
		return new CellType(boxes, null, surface, natural, thin ? UNBREAKABLE : strength(state, volume), false);
	}

	static Surface surface(BlockState state) {
		Block block = state.getBlock();
		SoundType sound = state.getSoundType();
		String name = BuiltInRegistries.BLOCK.getKey(block).getPath();

		if (block == ModBlocks.ASPHALT || block == ModBlocks.ASPHALT_LINE || block == ModBlocks.ASPHALT_DOUBLE_LINE
				|| block == Blocks.BLACK_CONCRETE || block == Blocks.GRAY_CONCRETE) {
			return Surface.ASPHALT;
		} else if (state.is(BlockTags.ICE)) {
			return Surface.ICE;
		} else if (sound == SoundType.SNOW || sound == SoundType.POWDER_SNOW) {
			return Surface.SNOW;
		} else if (name.endsWith("concrete") || name.endsWith("terracotta") || name.contains("smooth_stone") || name.contains("brick")) {
			return Surface.CONCRETE;
		} else if (state.is(BlockTags.SAND) || sound == SoundType.SAND || sound == SoundType.SOUL_SAND || sound == SoundType.SUSPICIOUS_SAND
				|| name.endsWith("concrete_powder")) {
			return Surface.SAND;
		} else if (block == Blocks.GRAVEL || block == Blocks.SUSPICIOUS_GRAVEL) {
			return Surface.GRAVEL;
		} else if (block == Blocks.DIRT_PATH || block == Blocks.PACKED_MUD) {
			return Surface.DIRT;
		} else if (block == Blocks.GRASS_BLOCK || block == Blocks.MYCELIUM || block == Blocks.PODZOL || sound == SoundType.MOSS || sound == SoundType.NYLIUM) {
			return Surface.GRASS;
		} else if (sound == SoundType.MUD || block == Blocks.CLAY || sound == SoundType.SOUL_SOIL || block == Blocks.FARMLAND) {
			return Surface.MUD;
		} else if (state.is(BlockTags.DIRT) || sound == SoundType.GRAVEL || sound == SoundType.ROOTED_DIRT) {
			return Surface.DIRT;
		} else if (state.is(BlockTags.LEAVES) || sound == SoundType.WOOL || sound == SoundType.SLIME_BLOCK || sound == SoundType.HONEY_BLOCK
				|| block == Blocks.HAY_BLOCK || block == ModBlocks.TYRE_STACK) {
			return Surface.SOFT;
		} else if (state.is(BlockTags.PLANKS) || state.is(BlockTags.LOGS) || sound == SoundType.WOOD || sound == SoundType.CHERRY_WOOD
				|| sound == SoundType.NETHER_WOOD || sound == SoundType.BAMBOO_WOOD || sound == SoundType.SCAFFOLDING || sound == SoundType.LADDER) {
			return Surface.WOOD;
		} else if (sound == SoundType.METAL || sound == SoundType.IRON || sound == SoundType.COPPER || sound == SoundType.COPPER_GRATE || sound == SoundType.CHAIN
				|| sound == SoundType.ANVIL || sound == SoundType.NETHERITE_BLOCK) {
			return Surface.METAL;
		}

		return Surface.STONE;
	}

	/** Terrain as it generates, whose steps should not stop a car dead. */
	private static boolean natural(BlockState state) {
		Block block = state.getBlock();
		return state.is(BlockTags.DIRT) || state.is(BlockTags.SAND) || state.is(BlockTags.BASE_STONE_OVERWORLD) || state.is(BlockTags.BASE_STONE_NETHER)
				|| state.is(BlockTags.TERRACOTTA) || state.is(BlockTags.SNOW) || state.is(BlockTags.ICE) || block == Blocks.GRAVEL || block == Blocks.CLAY
				|| block == Blocks.DIRT_PATH || block == Blocks.SANDSTONE || block == Blocks.RED_SANDSTONE || block == Blocks.END_STONE
				|| block == Blocks.SOUL_SAND || block == Blocks.SOUL_SOIL || state.is(BlockTags.NYLIUM) || block == Blocks.FARMLAND;
	}

	/** Impulse in newton-seconds that knocks the block out within one tick. */
	private static double strength(BlockState state, double volume) {
		Block block = state.getBlock();
		SoundType sound = state.getSoundType();
		float hardness = block.defaultDestroyTime();

		if (hardness < 0 || hardness >= 20 || block == ModBlocks.CRASH_WALL || block == ModBlocks.RAMP) {
			return UNBREAKABLE;
		} else if (block == ModBlocks.CONE) {
			return 4;
		} else if (block == ModBlocks.BARRIER) {
			return 15000;
		} else if (block == ModBlocks.TYRE_STACK) {
			return 1900;
		}

		double base;

		if (block instanceof LeavesBlock) {
			base = 110;
		} else if (sound == SoundType.GLASS || sound == SoundType.LANTERN || sound == SoundType.CANDLE || sound == SoundType.DECORATED_POT) {
			base = 390;
		} else if (natural(state)) {
			base = 16000;
		} else if (state.is(BlockTags.LOGS)) {
			base = 13000;
		} else if (state.is(BlockTags.WOODEN_DOORS) || state.is(BlockTags.WOODEN_TRAPDOORS) || state.is(BlockTags.FENCE_GATES)) {
			return 700;
		} else if (state.is(BlockTags.WOODEN_FENCES)) {
			return 950;
		} else {
			base = switch (surface(state)) {
				case WOOD -> 1200 + 800 * hardness;
				case SOFT -> 700;
				case SNOW -> 900;
				case ICE -> 3500;
				case METAL -> 5000 + 4000 * hardness;
				case SAND, GRAVEL, DIRT, GRASS, MUD -> 9000;
				default -> 3500 + 3600 * hardness;
			};
		}

		if (hardness < 0.05) {
			base = Math.min(base, 60);
		}

		// Thin and partial shapes are weaker, but less so than their volume suggests.
		return base * (0.12 + 0.88 * Math.min(1, volume));
	}
}
