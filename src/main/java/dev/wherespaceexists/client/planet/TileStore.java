package dev.wherespaceexists.client.planet;

import dev.wherespaceexists.WhereSpaceExists;
import dev.wherespaceexists.terrain.TileLayout;
import dev.wherespaceexists.terrain.TilePayload;
import dev.wherespaceexists.terrain.TileRequestPayload;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.util.Util;
import org.jspecify.annotations.Nullable;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Requests tiles, turns replies into texels off the render thread, and keeps the most recently used ones. */
final class TileStore {
	private static final int LIMIT = 640;
	/** Enough to keep every sampler thread busy without burying tiles that matter more once the player moves. */
	private static final int MAX_WAITING = 24;
	private static final long TIMEOUT_MS = 15_000L;
	/** Coarser levels are too far away, and too blurred, for explored detail to show. */
	private static final int EXPLORED_LEVELS = 5;

	private final ExecutorService worker = Executors.newSingleThreadExecutor(task -> {
		Thread thread = new Thread(task, "Planet tile builder");
		thread.setDaemon(true);
		thread.setPriority(Thread.MIN_PRIORITY);
		return thread;
	});
	private final Map<Long, Tile> tiles = new LinkedHashMap<>(256, 0.75F, true) {
		@Override
		protected boolean removeEldestEntry(Map.Entry<Long, Tile> eldest) {
			return this.size() > LIMIT;
		}
	};
	private final Map<Long, Long> waiting = new HashMap<>();
	private final ExploredChunks explored;
	/** Goes up whenever the world changes, so late replies for the old world are ignored. */
	private volatile int generation;
	private int received;

	TileStore(ExploredChunks explored) {
		this.explored = explored;
	}

	void clear() {
		this.generation++;
		this.tiles.clear();
		this.waiting.clear();
	}

	int waiting() {
		return this.waiting.size();
	}

	int received() {
		return this.received;
	}

	@Nullable Tile get(int level, int x, int z) {
		return this.tiles.get(TileLayout.key(level, x, z));
	}

	/** Asks for a tile unless it is already on its way. Quietly does nothing when enough are in flight. */
	void request(int level, int x, int z) {
		if (this.waiting.size() >= MAX_WAITING || !ClientPlayNetworking.canSend(TileRequestPayload.TYPE)) {
			return;
		}
		long key = TileLayout.key(level, x, z);
		if (this.waiting.putIfAbsent(key, Util.getMillis()) == null) {
			ClientPlayNetworking.send(new TileRequestPayload(level, x, z));
		}
	}

	void dropLateRequests() {
		long now = Util.getMillis();
		this.waiting.values().removeIf(sent -> now - sent > TIMEOUT_MS);
	}

	void receive(TilePayload payload, BiomePalette palette, java.util.concurrent.Executor renderThread) {
		int expected = this.generation;
		this.worker.execute(() -> {
			try {
				Tile tile = this.build(payload, palette);
				renderThread.execute(() -> {
					if (expected == this.generation) {
						long key = TileLayout.key(tile.level, tile.x, tile.z);
						this.waiting.remove(key);
						this.tiles.put(key, tile);
						this.received++;
					}
				});
			} catch (RuntimeException e) {
				WhereSpaceExists.LOGGER.error("Could not build planet tile {} {} {}", payload.level(), payload.x(), payload.z(), e);
			}
		});
	}

	private Tile build(TilePayload payload, BiomePalette palette) {
		Tile tile = new Tile(payload.level(), payload.x(), payload.z());
		BiomePalette.Result result = new BiomePalette.Result();
		int spacing = TileLayout.spacing(payload.level());
		int originX = payload.x() * TileLayout.tileSpan(payload.level());
		int originZ = payload.z() * TileLayout.tileSpan(payload.level());
		boolean clumps = payload.level() < 2;
		short[] heights = payload.heights();
		float slopeScale = 1.0F / (TileLayout.HEIGHT_SCALE * 2.0F * spacing);
		for (int j = 0; j < TileLayout.TILE; j++) {
			for (int i = 0; i < TileLayout.TILE; i++) {
				int index = i + j * TileLayout.TILE;
				int at = i + 1 + (j + 1) * TileLayout.BORDERED;
				float height = heights[at] / TileLayout.HEIGHT_SCALE;
				float slopeX = (heights[at + 1] - heights[at - 1]) * slopeScale;
				float slopeZ = (heights[at + TileLayout.BORDERED] - heights[at - TileLayout.BORDERED]) * slopeScale;
				float slope = (float) Math.sqrt(slopeX * slopeX + slopeZ * slopeZ);
				int x = originX + i * spacing;
				int z = originZ + j * spacing;
				palette.describe(payload.biomes()[index], x, z, height, payload.seaLevel(), slope, clumps, result);
				tile.set(index, result.height, result.color, result.water);
				float length = (float) Math.sqrt(1.0F + slope * slope);
				boolean flat = height < payload.seaLevel() - 0.5F;
				tile.setSlope(index, flat ? 0.0F : -slopeX / length, flat ? 0.0F : -slopeZ / length);
				if (payload.level() < EXPLORED_LEVELS) {
					this.explored.apply(tile, index, x, z);
				}
			}
		}
		return tile;
	}

	/** Paints a freshly explored chunk into every tile already in memory that covers it. */
	void paintExplored(int chunkX, int chunkZ, java.util.function.Consumer<Tile> changed) {
		for (int level = 0; level < EXPLORED_LEVELS; level++) {
			int span = TileLayout.tileSpan(level);
			int spacing = TileLayout.spacing(level);
			Tile tile = this.tiles.get(TileLayout.key(level, Math.floorDiv(chunkX * 16, span), Math.floorDiv(chunkZ * 16, span)));
			if (tile == null) {
				continue;
			}
			int step = Math.max(spacing, 1);
			boolean any = false;
			for (int z = Math.ceilDiv(chunkZ * 16, step) * step; z < chunkZ * 16 + 16; z += step) {
				for (int x = Math.ceilDiv(chunkX * 16, step) * step; x < chunkX * 16 + 16; x += step) {
					int index = Math.floorMod(x, span) / spacing + Math.floorMod(z, span) / spacing * TileLayout.TILE;
					any |= this.explored.apply(tile, index, x, z);
				}
			}
			if (any) {
				changed.accept(tile);
			}
		}
	}
}
