package dev.wherespaceexists.terrain;

import dev.wherespaceexists.WhereSpaceExists;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.core.Holder;
import net.minecraft.core.IdMap;
import net.minecraft.core.registries.Registries;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.chunk.ChunkGenerator;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.levelgen.NoiseBasedChunkGenerator;
import net.minecraft.world.level.levelgen.RandomState;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/** Answers terrain requests on background threads. Nothing here loads, generates or touches a chunk. */
public final class PlanetTileService {
	/** Requests a single player may have waiting. The client keeps well below this. */
	private static final int MAX_PENDING_PER_PLAYER = 64;
	/** How far from a player a tile may be, in tiles. Stops a client from using the server to map the world. */
	private static final int MAX_TILE_DISTANCE = 8;

	private final Map<UUID, AtomicInteger> pending = new ConcurrentHashMap<>();
	private final AtomicInteger threadNumber = new AtomicInteger();
	private volatile ExecutorService workers;

	/** Samplers hold caches, so each thread keeps its own and replaces it when the world changes. */
	private final ThreadLocal<Source> source = new ThreadLocal<>();

	private record Source(ServerLevel level, TerrainSampler sampler) {
	}

	public void request(ServerPlayer player, TileRequestPayload request) {
		ServerLevel level = player.level();
		if (level.dimension() != Level.OVERWORLD || request.level() < 0 || request.level() >= TileLayout.LEVELS || !this.isNear(player, request)) {
			return;
		}

		AtomicInteger waiting = this.pending.computeIfAbsent(player.getUUID(), id -> new AtomicInteger());
		if (waiting.incrementAndGet() > MAX_PENDING_PER_PLAYER) {
			waiting.decrementAndGet();
			return;
		}

		this.workers().execute(() -> {
			try {
				TilePayload tile = this.sample(level, request);
				level.getServer().execute(() -> {
					if (!player.hasDisconnected() && ServerPlayNetworking.canSend(player, TilePayload.TYPE)) {
						ServerPlayNetworking.send(player, tile);
					}
				});
			} catch (RuntimeException e) {
				WhereSpaceExists.LOGGER.error("Could not sample planet tile {}", request, e);
			} finally {
				waiting.decrementAndGet();
			}
		});
	}

	private boolean isNear(ServerPlayer player, TileRequestPayload request) {
		int span = TileLayout.tileSpan(request.level());
		return Math.abs(Math.floorDiv(player.getBlockX(), span) - request.x()) <= MAX_TILE_DISTANCE
				&& Math.abs(Math.floorDiv(player.getBlockZ(), span) - request.z()) <= MAX_TILE_DISTANCE;
	}

	public void forget(UUID player) {
		this.pending.remove(player);
	}

	public synchronized void stop() {
		if (this.workers != null) {
			this.workers.shutdownNow();
			this.workers = null;
		}
		this.pending.clear();
	}

	private synchronized ExecutorService workers() {
		if (this.workers == null) {
			// Leave most cores to the game itself. On an M1 this comes to three threads.
			int threads = Math.clamp(Runtime.getRuntime().availableProcessors() / 2 - 1, 1, 6);
			this.workers = new ThreadPoolExecutor(threads, threads, 0L, TimeUnit.SECONDS, new LinkedBlockingQueue<>(), task -> {
				Thread thread = new Thread(task, "Planet sampler " + this.threadNumber.incrementAndGet());
				thread.setDaemon(true);
				thread.setPriority(Thread.MIN_PRIORITY);
				return thread;
			});
		}
		return this.workers;
	}

	private TilePayload sample(ServerLevel level, TileRequestPayload request) {
		IdMap<Holder<Biome>> ids = level.registryAccess().lookupOrThrow(Registries.BIOME).asHolderIdMap();
		TerrainSampler sampler = this.sampler(level);
		short[] heights = new short[TileLayout.BORDERED * TileLayout.BORDERED];
		short[] biomes = new short[TileLayout.TILE * TileLayout.TILE];
		int spacing = TileLayout.spacing(request.level());
		int originX = request.x() * TileLayout.tileSpan(request.level());
		int originZ = request.z() * TileLayout.tileSpan(request.level());
		int seaLevel = level.getSeaLevel();

		if (sampler == null) {
			this.sampleUniform(level, ids, heights, biomes);
			return new TilePayload(request.level(), request.x(), request.z(), seaLevel, heights, biomes);
		}

		if (request.level() == 0) {
			this.sampleFine(sampler, heights, originX, originZ);
		} else {
			boolean exact = request.level() < TileLayout.EXACT_LEVELS;
			for (int j = 0; j < TileLayout.BORDERED; j++) {
				for (int i = 0; i < TileLayout.BORDERED; i++) {
					int x = originX + (i - 1) * spacing;
					int z = originZ + (j - 1) * spacing;
					heights[i + j * TileLayout.BORDERED] = encode(exact ? sampler.exactHeight(x, z) : sampler.roughHeight(x, z));
				}
			}
		}

		for (int j = 0; j < TileLayout.TILE; j++) {
			for (int i = 0; i < TileLayout.TILE; i++) {
				int y = (int) (heights[i + 1 + (j + 1) * TileLayout.BORDERED] / TileLayout.HEIGHT_SCALE);
				Holder<Biome> biome = sampler.biome(originX + i * spacing, Math.max(y, seaLevel - 1), originZ + j * spacing);
				biomes[i + j * TileLayout.TILE] = (short) ids.getId(biome);
			}
		}
		return new TilePayload(request.level(), request.x(), request.z(), seaLevel, heights, biomes);
	}

	/** Level 0 is finer than the generator's own 4-block lattice, so it interpolates exactly as the generator does. */
	private void sampleFine(TerrainSampler sampler, short[] heights, int originX, int originZ) {
		int size = TileLayout.TILE / 2 + 3;
		float[] lattice = new float[size * size];
		for (int j = 0; j < size; j++) {
			for (int i = 0; i < size; i++) {
				lattice[i + j * size] = sampler.exactHeight(originX + (i - 1) * 4, originZ + (j - 1) * 4);
			}
		}
		for (int j = 0; j < TileLayout.BORDERED; j++) {
			for (int i = 0; i < TileLayout.BORDERED; i++) {
				// Sample i sits at originX + 2(i - 1), which is lattice position (i + 1) / 2.
				int a = (i + 1) / 2 + (j + 1) / 2 * size;
				int stepX = (i + 1) % 2;
				int stepZ = (j + 1) % 2 * size;
				float height = (lattice[a] + lattice[a + stepX] + lattice[a + stepZ] + lattice[a + stepX + stepZ]) * 0.25F;
				heights[i + j * TileLayout.BORDERED] = encode(height);
			}
		}
	}

	/** Superflat and other generators without noise: the ground is the same everywhere. */
	private void sampleUniform(ServerLevel level, IdMap<Holder<Biome>> ids, short[] heights, short[] biomes) {
		ChunkGenerator generator = level.getChunkSource().getGenerator();
		RandomState random = level.getChunkSource().randomState();
		int height = generator.getBaseHeight(0, 0, Heightmap.Types.OCEAN_FLOOR_WG, level, random);
		Holder<Biome> biome = generator.getBiomeSource().getNoiseBiome(0, height >> 2, 0, random.sampler());
		java.util.Arrays.fill(heights, encode(height));
		java.util.Arrays.fill(biomes, (short) ids.getId(biome));
	}

	private TerrainSampler sampler(ServerLevel level) {
		Source current = this.source.get();
		if (current == null || current.level != level) {
			TerrainSampler sampler = null;
			if (level.getChunkSource().getGenerator() instanceof NoiseBasedChunkGenerator generator) {
				sampler = new TerrainSampler(generator.generatorSettings().value(), level.getChunkSource().randomState(), generator.getBiomeSource());
			}
			current = new Source(level, sampler);
			this.source.set(current);
		}
		return current.sampler;
	}

	private static short encode(float height) {
		return (short) Math.round(height * TileLayout.HEIGHT_SCALE);
	}
}
