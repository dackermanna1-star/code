package net.alicemod.brain;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import net.alicemod.entity.AliceEntity;
import net.alicemod.util.Names;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Holder;
import net.minecraft.core.registries.Registries;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.tags.BiomeTags;
import net.minecraft.tags.BlockTags;
import net.minecraft.tags.FluidTags;
import net.minecraft.util.RandomSource;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.animal.Animal;
import net.minecraft.world.entity.monster.Enemy;
import net.minecraft.world.entity.monster.EnderMan;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.levelgen.structure.StructureStart;
import org.jspecify.annotations.Nullable;

/**
 * Looks around at a leisurely pace: cheap things twice a second, creatures every second, blocks a
 * few at a time. Nothing here scans a large area in one tick.
 */
public final class EnvironmentSensor {
	private static final int BLOCK_SAMPLES = 60;

	private final AliceEntity body;
	private final RandomSource random;
	private Surroundings current = Surroundings.UNKNOWN;
	private List<LivingEntity> hostiles = List.of();
	private List<LivingEntity> animals = List.of();
	private String structure = "";
	private boolean water;
	private boolean lava;
	private boolean campfire;
	private int waterSeen = -1000;
	private int lavaSeen = -1000;
	private int campfireSeen = -1000;
	private Surroundings.@Nullable Interest interest;
	private int interestSeen;

	public EnvironmentSensor(AliceEntity body) {
		this.body = body;
		this.random = body.getRandom();
	}

	public Surroundings current() {
		return this.current;
	}

	/** Returns true if a new picture of the surroundings is available. */
	public boolean tick() {
		int now = this.body.tickCount;
		if (now % 10 != 0 && this.current != Surroundings.UNKNOWN) {
			return false;
		}
		ServerLevel level = (ServerLevel) this.body.level();
		BlockPos pos = this.body.blockPosition();
		if (now % 20 == 0 || this.current == Surroundings.UNKNOWN) {
			this.lookForCreatures(level);
		}
		if (now % 100 == 0 || this.current == Surroundings.UNKNOWN) {
			this.structure = structureAt(level, pos);
		}
		this.sampleBlocks(level, pos, now);
		this.current = this.describe(level, pos);
		return true;
	}

	private void lookForCreatures(ServerLevel level) {
		List<LivingEntity> hostile = new ArrayList<>();
		List<LivingEntity> animal = new ArrayList<>();
		for (LivingEntity entity : level.getEntitiesOfClass(LivingEntity.class, this.body.getBoundingBox().inflate(18.0, 7.0, 18.0), e -> e != this.body && e.isAlive())) {
			if (isThreat(entity) && this.body.hasLineOfSight(entity)) {
				hostile.add(entity);
			} else if (entity instanceof Animal && entity.distanceToSqr(this.body) < 14.0 * 14.0) {
				animal.add(entity);
			}
		}
		Comparator<LivingEntity> nearest = Comparator.comparingDouble(e -> e.distanceToSqr(this.body));
		hostile.sort(nearest);
		animal.sort(nearest);
		this.hostiles = List.copyOf(hostile);
		this.animals = List.copyOf(animal);
	}

	/** Endermen and other neutral monsters only count once they are after somebody. */
	public static boolean isThreat(LivingEntity entity) {
		if (!(entity instanceof Enemy) || !(entity instanceof Mob mob) || mob.isNoAi()) {
			return false;
		}
		return !(entity instanceof EnderMan) && !(entity instanceof net.minecraft.world.entity.NeutralMob) || mob.getTarget() != null;
	}

	private void sampleBlocks(ServerLevel level, BlockPos center, int now) {
		BlockPos.MutableBlockPos pos = new BlockPos.MutableBlockPos();
		for (int i = 0; i < BLOCK_SAMPLES; i++) {
			int dx = this.random.nextInt(19) - 9;
			int dz = this.random.nextInt(19) - 9;
			pos.set(center.getX() + dx, center.getY() + this.random.nextInt(7) - 3, center.getZ() + dz);
			if (!level.isLoaded(pos)) {
				continue;
			}
			BlockState state = level.getBlockState(pos);
			if (state.isAir()) {
				continue;
			}
			if (state.getFluidState().is(FluidTags.WATER)) {
				this.waterSeen = now;
			} else if (state.getFluidState().is(FluidTags.LAVA)) {
				this.lavaSeen = now;
			} else if (state.is(BlockTags.CAMPFIRES)) {
				this.campfireSeen = now;
			}
			String kind = interestOf(state);
			if (kind != null && level.getBlockState(pos.above()).isAir()) {
				this.interest = new Surroundings.Interest(kind, Names.of(state.getBlock()), pos.immutable(), null);
				this.interestSeen = now;
			}
		}
		this.water = now - this.waterSeen < 200;
		this.lava = now - this.lavaSeen < 200;
		this.campfire = now - this.campfireSeen < 400;
		if (!this.animals.isEmpty() && this.random.nextInt(12) == 0) {
			LivingEntity animal = this.animals.get(this.random.nextInt(this.animals.size()));
			this.interest = new Surroundings.Interest("animal", Names.of(animal.getType()), animal.blockPosition(), animal);
			this.interestSeen = now;
		}
		if (this.interest != null && now - this.interestSeen > 300) {
			this.interest = null;
		}
	}

	private static @Nullable String interestOf(BlockState state) {
		if (state.is(BlockTags.SMALL_FLOWERS) || state.is(Blocks.SUNFLOWER) || state.is(Blocks.LILAC) || state.is(Blocks.ROSE_BUSH) || state.is(Blocks.PEONY)) {
			return "flower";
		}
		if (state.is(Blocks.RED_MUSHROOM) || state.is(Blocks.BROWN_MUSHROOM)) {
			return "mushroom";
		}
		if (state.is(Blocks.AMETHYST_CLUSTER) || state.is(Blocks.BUDDING_AMETHYST)) {
			return "crystal";
		}
		if (state.is(BlockTags.DIAMOND_ORES) || state.is(BlockTags.EMERALD_ORES)) {
			return "treasure";
		}
		if (state.is(Blocks.PUMPKIN) || state.is(Blocks.MELON) || state.is(Blocks.SWEET_BERRY_BUSH)) {
			return "harvest";
		}
		if (state.is(Blocks.BEE_NEST)) {
			return "bees";
		}
		return state.is(BlockTags.CAMPFIRES) ? "campfire" : null;
	}

	private static String structureAt(ServerLevel level, BlockPos pos) {
		if (!level.structureManager().hasAnyStructureAt(pos)) {
			return "";
		}
		StructureStart start = level.structureManager().getStructureWithPieceAt(pos, holder -> true);
		if (!start.isValid()) {
			return "";
		}
		var key = level.registryAccess().lookupOrThrow(Registries.STRUCTURE).getKey(start.getStructure());
		return key == null ? "" : Names.structure(key.getPath());
	}

	private Surroundings describe(ServerLevel level, BlockPos pos) {
		Holder<Biome> biome = level.getBiome(pos);
		boolean skyAbove = level.canSeeSky(pos.above());
		int surface = level.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, pos.getX(), pos.getZ());
		boolean overworld = level.dimension() == Level.OVERWORLD;
		int skyLight = level.getBrightness(LightLayer.SKY, pos.above());
		boolean underground = overworld && !skyAbove && pos.getY() < surface - 6 && skyLight < 7;
		boolean precipitation = level.isRaining() && biome.value().hasPrecipitation();
		boolean snow = precipitation && biome.value().coldEnoughToSnow(pos, level.getSeaLevel());
		double nearest = this.hostiles.isEmpty() ? Double.MAX_VALUE : this.hostiles.getFirst().distanceTo(this.body);
		return new Surroundings(
			dimension(level), Names.biome(biome), land(biome, level), biome.value().getBaseTemperature(), WorldClock.phase(level), WorldClock.isNight(level),
			precipitation && !snow, precipitation && level.isThundering(), snow, underground, underground && pos.getY() < 0, !skyAbove && !underground && skyLight < 14 && overworld,
			overworld && pos.getY() > 115 && skyAbove, skyAbove, level.getMaxLocalRawBrightness(pos), this.structure,
			this.hostiles, nearest, this.animals, this.interest, this.water, this.lava, this.campfire
		);
	}

	private static String dimension(ServerLevel level) {
		return level.dimension() == Level.NETHER ? "nether" : level.dimension() == Level.END ? "end" : level.dimension() == Level.OVERWORLD ? "overworld" : "elsewhere";
	}

	/** Folds the sixty-odd biomes into the landscapes she has something to say about. */
	private static String land(Holder<Biome> biome, ServerLevel level) {
		String path = biome.unwrapKey().map(k -> k.identifier().getPath()).orElse("");
		switch (path) {
			case "cherry_grove" -> {
				return "cherry";
			}
			case "mushroom_fields" -> {
				return "mushroom";
			}
			case "flower_forest", "sunflower_plains", "meadow" -> {
				return "flowers";
			}
			case "dark_forest", "pale_garden" -> {
				return "dark forest";
			}
			case "lush_caves" -> {
				return "lush cave";
			}
			case "dripstone_caves" -> {
				return "dripstone";
			}
			case "deep_dark" -> {
				return "deep dark";
			}
			case "swamp", "mangrove_swamp" -> {
				return "swamp";
			}
			case "desert" -> {
				return "desert";
			}
			default -> {
			}
		}
		if (biome.is(BiomeTags.IS_NETHER)) {
			return "nether";
		}
		if (biome.is(BiomeTags.IS_END)) {
			return "end";
		}
		if (biome.is(BiomeTags.IS_OCEAN)) {
			return "ocean";
		}
		if (biome.is(BiomeTags.IS_BEACH)) {
			return "beach";
		}
		if (biome.is(BiomeTags.IS_RIVER)) {
			return "river";
		}
		if (path.contains("snowy") || path.contains("frozen") || path.contains("ice") || path.contains("grove")) {
			return "snowy";
		}
		if (biome.is(BiomeTags.IS_JUNGLE)) {
			return "jungle";
		}
		if (biome.is(BiomeTags.IS_BADLANDS)) {
			return "badlands";
		}
		if (biome.is(BiomeTags.IS_SAVANNA)) {
			return "savanna";
		}
		if (biome.is(BiomeTags.IS_MOUNTAIN) || biome.is(BiomeTags.IS_HILL)) {
			return "mountain";
		}
		if (biome.is(BiomeTags.IS_TAIGA)) {
			return "taiga";
		}
		return biome.is(BiomeTags.IS_FOREST) ? "forest" : "plains";
	}
}
