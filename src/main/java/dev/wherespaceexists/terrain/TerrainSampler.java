package dev.wherespaceexists.terrain;

import net.minecraft.core.Holder;
import net.minecraft.core.QuartPos;
import net.minecraft.util.Mth;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.biome.BiomeSource;
import net.minecraft.world.level.biome.Climate;
import net.minecraft.world.level.levelgen.DensityFunction;
import net.minecraft.world.level.levelgen.NoiseGeneratorSettings;
import net.minecraft.world.level.levelgen.NoiseRouter;
import net.minecraft.world.level.levelgen.NoiseSettings;
import net.minecraft.world.level.levelgen.RandomState;

import java.util.List;

/**
 * Reads terrain height and biome straight from the world's own noise, without generating any chunks.
 *
 * <p>Not thread-safe: each worker owns one.
 */
public final class TerrainSampler {
	/** The game evaluates its terrain noise on an 8-block vertical lattice and interpolates between. */
	private static final int CELL = 8;

	private final BiomeSource biomes;
	private final Climate.Sampler climate;
	private final DensityFunction depth;
	private final DensityFunction density;
	private final int minY;
	private final int maxY;
	private final int seaLevel;
	private final Point point = new Point();

	public TerrainSampler(NoiseGeneratorSettings settings, RandomState random, BiomeSource biomes) {
		NoiseRouter router = random.router().mapAll(CachedDensity.visitor());
		NoiseSettings noise = settings.noiseSettings();
		this.biomes = biomes;
		this.depth = router.depth();
		this.density = router.finalDensity();
		this.climate = new Climate.Sampler(router.temperature(), router.vegetation(), router.continents(), router.erosion(),
				router.depth(), router.ridges(), List.of());
		this.minY = noise.minY();
		this.maxY = noise.minY() + noise.height();
		this.seaLevel = settings.seaLevel();
	}

	public int seaLevel() {
		return this.seaLevel;
	}

	/**
	 * Broad terrain height from one evaluation. The depth function falls by exactly 1/128 per block, so its value at
	 * y = 0 already tells us where it reaches zero, which is the surface.
	 */
	public float roughHeight(int x, int z) {
		return (float) Mth.clamp(this.depth.compute(this.point.at(x, 0, z)) * 128.0, this.minY, this.maxY);
	}

	/** Exact terrain height on the generator's own 4-block lattice, found by walking down the real density field. */
	public float exactHeight(int x, int z) {
		float rough = this.roughHeight(x, z);
		int y = Math.min(this.maxY, Mth.ceil((rough + 24.0F) / CELL) * CELL);
		double above = this.density.compute(this.point.at(x, y, z));

		// Jagged peaks can stand far above the rough height. Climb until there is clear air.
		while (above > 0.0 && y < this.maxY) {
			y += CELL;
			above = this.density.compute(this.point.at(x, y, z));
		}

		while (y > this.minY) {
			int below = y - CELL;
			double value = this.density.compute(this.point.at(x, below, z));
			if (value > 0.0) {
				return (float) (below + CELL * (value / (value - above)));
			}
			above = value;
			y = below;
		}
		return this.minY;
	}

	public Holder<Biome> biome(int x, int y, int z) {
		return this.biomes.getNoiseBiome(QuartPos.fromBlock(x), QuartPos.fromBlock(y), QuartPos.fromBlock(z), this.climate);
	}

	/** Reused context, so sampling millions of points allocates nothing. */
	private static final class Point implements DensityFunction.FunctionContext {
		private int x;
		private int y;
		private int z;

		private Point at(int x, int y, int z) {
			this.x = x;
			this.y = y;
			this.z = z;
			return this;
		}

		@Override
		public int blockX() {
			return this.x;
		}

		@Override
		public int blockY() {
			return this.y;
		}

		@Override
		public int blockZ() {
			return this.z;
		}
	}
}
