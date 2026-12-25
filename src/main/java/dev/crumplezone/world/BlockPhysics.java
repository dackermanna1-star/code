package dev.crumplezone.world;

import dev.crumplezone.CrumpleZone;
import dev.crumplezone.physics.Terrain;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.Registries;
import net.minecraft.tags.BlockTags;
import net.minecraft.tags.TagKey;
import net.minecraft.world.level.EmptyBlockGetter;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.SlabBlock;
import net.minecraft.world.level.block.StairBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.Half;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.VoxelShape;

import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** How a block behaves when a tonne and a half of steel meets it. */
public final class BlockPhysics {
	/** Ground whose one-block steps are treated as slopes. */
	public static final TagKey<Block> SMOOTH = tag("smooth_terrain");
	public static final TagKey<Block> ROAD = tag("road");
	public static final TagKey<Block> LOOSE = tag("loose");
	public static final TagKey<Block> FLIMSY = tag("flimsy");

	public static final float UNBREAKABLE = 1e9f;

	public static final Terrain.Surface PAVED = Terrain.ROAD;
	public static final Terrain.Surface HARD = new Terrain.Surface("hard", 0.93, 0.014, 0);
	public static final Terrain.Surface DIRT = new Terrain.Surface("dirt", 0.72, 0.028, 0.7);
	public static final Terrain.Surface GRASS = new Terrain.Surface("grass", 0.66, 0.032, 0.7);
	public static final Terrain.Surface SAND = new Terrain.Surface("sand", 0.58, 0.075, 1.0);
	public static final Terrain.Surface GRAVEL = new Terrain.Surface("gravel", 0.68, 0.034, 0.8);
	public static final Terrain.Surface SNOW = new Terrain.Surface("snow", 0.36, 0.045, 0.6);
	public static final Terrain.Surface ICE = new Terrain.Surface("ice", 0.13, 0.010, 0.1);
	public static final Terrain.Surface WOOD = new Terrain.Surface("wood", 0.80, 0.016, 0);
	public static final Terrain.Surface SOFT = new Terrain.Surface("soft", 0.75, 0.060, 0.2);
	public static final Terrain.Surface METAL = new Terrain.Surface("metal", 0.70, 0.010, 0);

	/** Order matters: clients refer to surfaces by index. */
	public static final Terrain.Surface[] SURFACES = {PAVED, HARD, DIRT, GRASS, SAND, GRAVEL, SNOW, ICE, WOOD, SOFT, METAL};
	private static final Map<Terrain.Surface, Terrain.Surface> WET = new ConcurrentHashMap<>();

	/** What the solver needs to know about one block state. */
	public static final class Info {
		public byte type;
		public double[] boxes;
		public Terrain.Surface surface;
		public float strength;
		/** Height of the top if the block covers its whole footprint, otherwise -1. */
		public float floor = -1;
		/** Whether a full step onto this block may be smoothed into a slope. */
		public boolean natural;
		public boolean dynamic;
	}

	private static final Map<BlockState, Info> CACHE = new ConcurrentHashMap<>();

	private BlockPhysics() {
	}

	private static TagKey<Block> tag(String name) {
		return TagKey.create(Registries.BLOCK, CrumpleZone.id(name));
	}

	/** Tags changed. */
	public static void clear() {
		CACHE.clear();
	}

	public static int surfaceIndex(Terrain.Surface s) {
		if (s != null) {
			for (int i = 0; i < SURFACES.length; i++) {
				if (SURFACES[i].name.equals(s.name)) {
					return i;
				}
			}
		}
		return 0;
	}

	/** The same surface after some rain. */
	public static Terrain.Surface wet(Terrain.Surface s) {
		return WET.computeIfAbsent(s, k -> {
			double g = k == ICE || k == SNOW ? 0.9 : k == SAND ? 1.05 : k == DIRT || k == GRASS ? 0.78 : 0.74;
			return new Terrain.Surface(k.name, k.grip * g, k.rolling * 1.15, k.loose);
		});
	}

	public static Info of(BlockState state, BlockGetter level, BlockPos pos) {
		Info i = CACHE.get(state);
		if (i == null) {
			i = build(state, EmptyBlockGetter.INSTANCE, BlockPos.ZERO);
			i.dynamic = state.getBlock().hasDynamicShape();
			CACHE.put(state, i);
		}
		return i.dynamic ? build(state, level, pos) : i;
	}

	private static Info build(BlockState state, BlockGetter level, BlockPos pos) {
		Info i = new Info();
		i.type = Terrain.EMPTY;
		i.surface = surface(state);
		i.natural = state.is(SMOOTH);
		VoxelShape shape;
		try {
			shape = state.getCollisionShape(level, pos, CollisionContext.empty());
		} catch (RuntimeException e) {
			// Some modded blocks insist on their block entity.
			i.type = Terrain.EMPTY;
			return i;
		}
		if (shape.isEmpty()) {
			return i;
		}
		List<AABB> list = shape.toAabbs();
		i.boxes = new double[list.size() * 6];
		int o = 0;
		for (AABB b : list) {
			i.boxes[o++] = b.minX;
			i.boxes[o++] = b.minY;
			i.boxes[o++] = b.minZ;
			i.boxes[o++] = b.maxX;
			i.boxes[o++] = Math.min(b.maxY, 1.0);
			i.boxes[o++] = b.maxZ;
			if (b.minX <= 0.001 && b.minZ <= 0.001 && b.maxX >= 0.999 && b.maxZ >= 0.999) {
				i.floor = Math.max(i.floor, (float) Math.min(1, b.maxY));
			}
		}
		boolean full = list.size() == 1 && i.floor >= 0.999f && list.get(0).minY <= 0.001;
		i.type = full ? Terrain.FULL : Terrain.BOXES;
		if (state.getBlock() instanceof StairBlock && state.getValue(StairBlock.HALF) == Half.BOTTOM) {
			// Its two half-steps average out to a gentle kerb once smoothed with the neighbours.
			i.floor = 0.5f;
		}
		i.strength = strength(state, level, pos);
		return i;
	}

	private static Terrain.Surface surface(BlockState s) {
		if (s.is(ROAD)) {
			return PAVED;
		}
		if (s.is(BlockTags.ICE)) {
			return ICE;
		}
		if (s.is(BlockTags.SNOW) || s.is(Blocks.POWDER_SNOW)) {
			return SNOW;
		}
		if (s.is(BlockTags.SAND) || s.is(Blocks.SOUL_SAND)) {
			return SAND;
		}
		if (s.is(LOOSE)) {
			return GRAVEL;
		}
		if (s.is(Blocks.GRASS_BLOCK) || s.is(Blocks.MOSS_BLOCK) || s.is(Blocks.PALE_MOSS_BLOCK) || s.is(Blocks.WARPED_NYLIUM) || s.is(Blocks.CRIMSON_NYLIUM)) {
			return GRASS;
		}
		if (s.is(BlockTags.DIRT) || s.is(Blocks.FARMLAND) || s.is(Blocks.DIRT_PATH) || s.is(Blocks.SOUL_SOIL)) {
			return DIRT;
		}
		if (s.is(BlockTags.PLANKS) || s.is(BlockTags.LOGS) || s.is(BlockTags.WOODEN_SLABS) || s.is(BlockTags.WOODEN_STAIRS)) {
			return WOOD;
		}
		if (s.is(BlockTags.WOOL) || s.is(BlockTags.LEAVES) || s.is(BlockTags.WOOL_CARPETS) || s.is(Blocks.HAY_BLOCK)) {
			return SOFT;
		}
		if (s.is(Blocks.IRON_BLOCK) || s.is(Blocks.GOLD_BLOCK) || s.is(Blocks.IRON_BARS) || s.is(Blocks.NETHERITE_BLOCK)) {
			return METAL;
		}
		return HARD;
	}

	/** Newtons one block can take. For scale: a family car hitting a rigid wall at 50 km/h peaks near 400 kN in total. */
	private static float strength(BlockState s, BlockGetter level, BlockPos pos) {
		float h = s.getDestroySpeed(level, pos);
		if (h < 0 || h >= 25) {
			return UNBREAKABLE;
		}
		if (h == 0) {
			return 700;
		}
		if (s.is(BlockTags.LEAVES)) {
			return 2600;
		}
		if (s.is(FLIMSY)) {
			return 2500 + h * 4500;
		}
		if (s.is(BlockTags.IMPERMEABLE) || s.is(BlockTags.ICE)) {
			return 7000;
		}
		if (s.is(BlockTags.LOGS)) {
			return 160000;
		}
		if (s.is(SMOOTH)) {
			return s.requiresCorrectToolForDrops() ? 700000 : 260000;
		}
		float f = s.requiresCorrectToolForDrops() ? 90000 + 170000 * h : 9000 + 30000 * h;
		// Slabs, fences and other thin shapes have less material behind them.
		return s.getBlock() instanceof SlabBlock ? f * 0.6f : f;
	}
}
