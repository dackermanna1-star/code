package dev.hearthwild.worldgen;

import com.mojang.serialization.Codec;
import com.mojang.serialization.MapCodec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import dev.hearthwild.landscape.Column;
import dev.hearthwild.landscape.Landscape;
import dev.hearthwild.landscape.Settings;
import dev.hearthwild.worldgen.build.SiteStructure;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Holder;
import net.minecraft.core.HolderLookup;
import net.minecraft.server.level.WorldGenRegion;
import net.minecraft.util.Util;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.LevelHeightAccessor;
import net.minecraft.world.level.NaturalSpawner;
import net.minecraft.world.level.NoiseColumn;
import net.minecraft.world.level.StructureManager;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.biome.BiomeManager;
import net.minecraft.world.level.biome.BiomeSource;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.chunk.ChunkGenerator;
import net.minecraft.world.level.chunk.ChunkGeneratorStructureState;
import net.minecraft.world.level.chunk.LevelChunkSection;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.levelgen.LegacyRandomSource;
import net.minecraft.world.level.levelgen.RandomState;
import net.minecraft.world.level.levelgen.RandomSupport;
import net.minecraft.world.level.levelgen.WorldgenRandom;
import net.minecraft.world.level.levelgen.blending.Blender;
import net.minecraft.world.level.levelgen.structure.StructureSet;
import org.jspecify.annotations.Nullable;

/**
 * Overworld generator driven by {@link Landscape}. The seed becomes known in {@link #createState}, which the server
 * calls exactly once per level before any chunk is generated.
 */
public final class HearthwildGenerator extends ChunkGenerator {
	private static final Codec<Double> DENSITY = Codec.doubleRange(0, 3);
	private static final Codec<Settings> SETTINGS = RecordCodecBuilder.create(i -> i.group(
		DENSITY.optionalFieldOf("structure_density", 1.0).forGetter(Settings::structureDensity),
		DENSITY.optionalFieldOf("vegetation_density", 1.0).forGetter(Settings::vegetationDensity),
		DENSITY.optionalFieldOf("detail_density", 1.0).forGetter(Settings::detailDensity),
		Codec.BOOL.optionalFieldOf("roads", true).forGetter(Settings::roads)
	).apply(i, Settings::new));
	public static final MapCodec<HearthwildGenerator> CODEC = RecordCodecBuilder.mapCodec(i -> i.group(
		BiomeSource.CODEC.fieldOf("biome_source").forGetter(g -> g.biomeSource),
		SETTINGS.optionalFieldOf("settings").forGetter(g -> java.util.Optional.of(g.settings))
	).apply(i, i.stable((source, settings) -> new HearthwildGenerator(source, settings.orElseGet(WorldOptions::current)))));

	/** Vanilla structure sets that suit this terrain. Surface structures are replaced by the mod's own settlements. */
	private static final Set<String> VANILLA_SETS = Set.of("ancient_cities", "buried_treasures", "mineshafts", "ocean_monuments", "ocean_ruins", "shipwrecks", "trial_chambers");

	private final Settings settings;
	private volatile @Nullable World world;

	private record World(Landscape land, Terrain terrain, SurfacePainter painter) {
	}

	public HearthwildGenerator(BiomeSource source, Settings settings) {
		super(source);
		this.settings = settings;
	}

	public Settings settings() {
		return settings;
	}

	private World world() {
		World w = world;
		if (w == null) {
			throw new IllegalStateException("Hearthwild generator used before the level seed is known");
		}
		return w;
	}

	/** The landscape of the running level, or null before the level exists. */
	public @Nullable Landscape landscape() {
		World w = world;
		return w == null ? null : w.land;
	}

	@Override
	protected MapCodec<? extends ChunkGenerator> codec() {
		return CODEC;
	}

	@Override
	public ChunkGeneratorStructureState createState(HolderLookup<StructureSet> sets, RandomState random, long seed) {
		World w = world;
		if (w == null || w.land.seed != seed) {
			Landscape land = new Landscape(seed, settings);
			SiteStructure.activate(land);
			world = new World(land, new Terrain(land), new SurfacePainter(land));
			if (biomeSource instanceof RegionBiomeSource source) {
				source.bind(land);
			}
		}
		return ChunkGeneratorStructureState.createForFlat(random, seed, biomeSource, sets.listElements().filter(h -> {
			var id = h.key().identifier();
			return !id.getNamespace().equals("minecraft") || VANILLA_SETS.contains(id.getPath());
		}).map(h -> (Holder<StructureSet>) h));
	}

	@Override
	public CompletableFuture<ChunkAccess> fillFromNoise(Blender blender, RandomState random, StructureManager structures, ChunkAccess chunk) {
		World w = world();
		return CompletableFuture.supplyAsync(() -> {
			Set<LevelChunkSection> held = new HashSet<>();
			for (LevelChunkSection s : chunk.getSections()) {
				s.acquire();
				held.add(s);
			}
			try {
				w.terrain.fill(chunk);
			} finally {
				held.forEach(LevelChunkSection::release);
			}
			return chunk;
		}, Util.backgroundExecutor().forName("wgen_fill_noise"));
	}

	@Override
	public void buildSurface(WorldGenRegion region, StructureManager structures, RandomState random, ChunkAccess chunk) {
		world().painter.paint(chunk);
	}

	@Override
	public void applyCarvers(WorldGenRegion region, long seed, RandomState random, BiomeManager biomes, StructureManager structures, ChunkAccess chunk) {
		// Caves are part of Terrain.fill, where rivers and foundations can protect themselves from them.
	}

	@Override
	public void spawnOriginalMobs(WorldGenRegion region) {
		ChunkPos pos = region.getCenter();
		Holder<Biome> biome = region.getBiome(pos.getWorldPosition().atY(region.getMaxY()));
		WorldgenRandom random = new WorldgenRandom(new LegacyRandomSource(RandomSupport.generateUniqueSeed()));
		random.setDecorationSeed(region.getSeed(), pos.getMinBlockX(), pos.getMinBlockZ());
		NaturalSpawner.spawnMobsForChunkGeneration(region, biome, pos, random);
	}

	@Override
	public int getGenDepth() {
		return Terrain.MAX_Y - Terrain.MIN_Y;
	}

	@Override
	public int getSeaLevel() {
		return Landscape.SEA;
	}

	@Override
	public int getMinY() {
		return Terrain.MIN_Y;
	}

	@Override
	public int getBaseHeight(int x, int z, Heightmap.Types type, LevelHeightAccessor level, RandomState random) {
		Column c = new Column();
		world().land.column(x + 0.5, z + 0.5, c);
		boolean floor = type == Heightmap.Types.OCEAN_FLOOR || type == Heightmap.Types.OCEAN_FLOOR_WG;
		return floor || !c.submerged() ? c.ground : c.water;
	}

	@Override
	public NoiseColumn getBaseColumn(int x, int z, LevelHeightAccessor level, RandomState random) {
		Column c = new Column();
		world().land.column(x + 0.5, z + 0.5, c);
		int min = level.getMinY();
		BlockState[] states = new BlockState[Math.max(c.ground, c.submerged() ? c.water : c.ground) - min];
		for (int i = 0; i < states.length; i++) {
			states[i] = (i + min < c.ground ? Blocks.STONE : Blocks.WATER).defaultBlockState();
		}
		return new NoiseColumn(min, states);
	}

	@Override
	public void addDebugScreenInfo(List<String> out, RandomState random, BlockPos pos) {
	}
}
