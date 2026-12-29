package dev.stratus.client.surface;

import com.mojang.blaze3d.platform.NativeImage;
import com.mojang.blaze3d.systems.CommandEncoder;
import com.mojang.blaze3d.systems.GpuDevice;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.textures.GpuTexture;
import com.mojang.blaze3d.textures.GpuTextureView;
import com.mojang.blaze3d.textures.TextureFormat;
import it.unimi.dsi.fastutil.ints.IntArrayFIFOQueue;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.core.BlockPos;
import net.minecraft.core.SectionPos;
import net.minecraft.tags.BlockTags;
import net.minecraft.util.Mth;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.LevelChunk;
import net.minecraft.world.level.chunk.status.ChunkStatus;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.lighting.LayerLightEventListener;
import net.minecraft.world.phys.Vec3;
import org.lwjgl.system.MemoryUtil;

import java.nio.ByteBuffer;
import java.util.Arrays;

/**
 * A 256x256 block map of the landscape around the player, kept on the CPU and mirrored in two GPU textures.
 *
 * <p>It answers the question that nearly every effect asks: "what is the first thing rain hits in this column, and how
 * does it behave when wet?" Shaders use it to keep rain, wetness, fog and light shafts out of covered places, and
 * the particle and audio code uses the CPU copy.
 *
 * <p>The map is addressed toroidally (world coordinate modulo 256), so walking only replaces the chunks that enter the
 * window. Heights come from the heightmaps the client already maintains; there is no block scan. Work is capped to a
 * few chunks per tick.
 *
 * <pre>
 * top texture     RG = height of the highest surface (leaves included), B = puddle affinity,
 *                 A  = precipitation type (bits 0-1), surface kind (bits 2-4), under canopy (bit 5)
 * ground texture  RG = height of the highest surface that is not foliage, B = valley factor,
 *                 A = block light just above it
 * </pre>
 *
 * Heights are 16-bit fixed point: {@code (y + 2048) * 16}.
 */
public final class SurfaceMap implements AutoCloseable {
	public static final int SIZE = 256;
	/** Beyond this distance a column might already have been overwritten by the opposite edge. */
	public static final int VALID_RADIUS = 112;

	public static final int PRECIPITATION_NONE = 0;
	public static final int PRECIPITATION_RAIN = 1;
	public static final int PRECIPITATION_SNOW = 2;

	private static final int TILES = SIZE / 16;
	private static final int MAX_TILES_PER_TICK = 10;
	private static final int RELIGHT_DELAY = 4;
	private static final long NO_CHUNK = Long.MIN_VALUE;
	/** Tile offsets around the centre, nearest first. */
	private static final int[] ORDER = nearestFirst();

	private final float[] top = new float[SIZE * SIZE];
	private final float[] ground = new float[SIZE * SIZE];
	private final byte[] kind = new byte[SIZE * SIZE];
	private final byte[] precipitation = new byte[SIZE * SIZE];
	private final byte[] retention = new byte[SIZE * SIZE];
	private final byte[] lamp = new byte[SIZE * SIZE];
	/** Pairs of a tick and a tile: when the light engine should be done with a changed lamp, that tile is sampled again. */
	private final IntArrayFIFOQueue relight = new IntArrayFIFOQueue();
	private final long[] tileChunk = new long[TILES * TILES];
	private final boolean[] tileLoaded = new boolean[TILES * TILES];
	private final boolean[] tileDirty = new boolean[TILES * TILES];
	private final float[] tileMean = new float[TILES * TILES];
	private final byte[] tilePrecipitation = new byte[TILES * TILES];

	private final ByteBuffer topUpload = MemoryUtil.memAlloc(16 * 16 * 4);
	private final ByteBuffer groundUpload = MemoryUtil.memAlloc(16 * 16 * 4);
	private final GpuTexture topTexture;
	private final GpuTexture groundTexture;
	private final GpuTextureView topView;
	private final GpuTextureView groundView;

	private int refreshCursor;
	private int tickCount;
	private float referenceGround = 63.0F;

	public SurfaceMap() {
		GpuDevice device = RenderSystem.getDevice();
		int usage = GpuTexture.USAGE_COPY_DST | GpuTexture.USAGE_TEXTURE_BINDING;
		this.topTexture = device.createTexture("Stratus surface map: top", usage, TextureFormat.RGBA8, SIZE, SIZE, 1, 1);
		this.groundTexture = device.createTexture("Stratus surface map: ground", usage, TextureFormat.RGBA8, SIZE, SIZE, 1, 1);
		this.topView = device.createTextureView(this.topTexture);
		this.groundView = device.createTextureView(this.groundTexture);
		this.reset();
	}

	public void reset() {
		Arrays.fill(this.tileChunk, NO_CHUNK);
		Arrays.fill(this.tileLoaded, false);
		Arrays.fill(this.tileDirty, false);
		Arrays.fill(this.tilePrecipitation, (byte) 0);
		this.relight.clear();
	}

	public void markDirty(BlockPos pos, boolean lightChanged) {
		int chunkX = SectionPos.blockToSectionCoord(pos.getX());
		int chunkZ = SectionPos.blockToSectionCoord(pos.getZ());
		this.tileDirty[tileIndex(chunkX, chunkZ)] = true;
		if (lightChanged && this.relight.size() < 256) {
			for (int dz = -1; dz <= 1; dz++) {
				for (int dx = -1; dx <= 1; dx++) {
					this.relight.enqueue(this.tickCount + RELIGHT_DELAY);
					this.relight.enqueue(tileIndex(chunkX + dx, chunkZ + dz));
				}
			}
		}
	}

	public void tick(ClientLevel level, Vec3 camera) {
		this.tickCount++;
		int centerX = SectionPos.blockToSectionCoord(Mth.floor(camera.x));
		int centerZ = SectionPos.blockToSectionCoord(Mth.floor(camera.z));
		this.updateReferenceGround(centerX, centerZ);
		while (!this.relight.isEmpty() && this.relight.firstInt() <= this.tickCount) {
			this.relight.dequeueInt();
			this.tileDirty[this.relight.dequeueInt()] = true;
		}

		int budget = MAX_TILES_PER_TICK;
		for (int offset : ORDER) {
			int chunkX = centerX + (offset & 255) - TILES / 2;
			int chunkZ = centerZ + (offset >> 8) - TILES / 2;
			int tile = tileIndex(chunkX, chunkZ);
			boolean stale = this.tileChunk[tile] != key(chunkX, chunkZ);
			boolean awaitingChunk = !this.tileLoaded[tile] && (this.tickCount + tile) % 8 == 0;
			if (stale || awaitingChunk || this.tileDirty[tile]) {
				this.updateTile(level, chunkX, chunkZ, tile);
				if (--budget == 0) {
					return;
				}
			}
		}

		// Slow background refresh. Picks up basins that span chunks which loaded at different times.
		int offset = ORDER[this.refreshCursor];
		this.refreshCursor = (this.refreshCursor + 1) % ORDER.length;
		int chunkX = centerX + (offset & 255) - TILES / 2;
		int chunkZ = centerZ + (offset >> 8) - TILES / 2;
		this.updateTile(level, chunkX, chunkZ, tileIndex(chunkX, chunkZ));
	}

	private void updateTile(ClientLevel level, int chunkX, int chunkZ, int tile) {
		LevelChunk chunk = level.getChunkSource().getChunk(chunkX, chunkZ, ChunkStatus.FULL, false);
		this.tileChunk[tile] = key(chunkX, chunkZ);
		this.tileDirty[tile] = false;
		this.tileLoaded[tile] = chunk != null;
		if (chunk == null) {
			this.clearTile(chunkX, chunkZ);
		} else {
			this.sampleTile(level, chunk, tile);
		}

		this.uploadTile(chunkX, chunkZ, tile);
	}

	private void clearTile(int chunkX, int chunkZ) {
		for (int z = 0; z < 16; z++) {
			int row = index(chunkX << 4, (chunkZ << 4) + z);
			Arrays.fill(this.top, row, row + 16, this.referenceGround);
			Arrays.fill(this.ground, row, row + 16, this.referenceGround);
			Arrays.fill(this.kind, row, row + 16, (byte) SurfaceKind.INERT.ordinal());
			Arrays.fill(this.precipitation, row, row + 16, (byte) PRECIPITATION_NONE);
			Arrays.fill(this.retention, row, row + 16, (byte) 0);
			Arrays.fill(this.lamp, row, row + 16, (byte) 0);
		}
	}

	private void sampleTile(ClientLevel level, LevelChunk chunk, int tile) {
		BlockPos.MutableBlockPos cursor = new BlockPos.MutableBlockPos();
		LayerLightEventListener blockLight = level.getLightEngine().getLayerListener(LightLayer.BLOCK);
		int minX = chunk.getPos().getMinBlockX();
		int minZ = chunk.getPos().getMinBlockZ();
		int seaLevel = level.getSeaLevel();
		float sum = 0.0F;
		float forestFloor = Float.NaN;
		int types = 0;
		for (int cellZ = 0; cellZ < 16; cellZ += 4) {
			for (int cellX = 0; cellX < 16; cellX += 4) {
				byte type = this.samplePrecipitation(level, chunk, cursor.set(minX + cellX + 2, 0, minZ + cellZ + 2), seaLevel);
				types |= 1 << type;
				for (int z = cellZ; z < cellZ + 4; z++) {
					for (int x = cellX; x < cellX + 4; x++) {
						int i = index(minX + x, minZ + z);
						int topY = chunk.getHeight(Heightmap.Types.MOTION_BLOCKING, x, z);
						int groundY = chunk.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, x, z);
						BlockState state = chunk.getBlockState(cursor.set(minX + x, topY, minZ + z));
						int traits = BlockTraits.of(state);
						this.top[i] = topY + BlockTraits.height(traits);
						this.kind[i] = (byte) BlockTraits.surface(traits);
						this.precipitation[i] = type;
						if (groundY == topY) {
							this.ground[i] = this.top[i];
							this.retention[i] = (byte) BlockTraits.retention(traits);
						} else {
							BlockState below = chunk.getBlockState(cursor.setY(groundY));
							// A trunk under its own crown is not terrain; continue the forest floor next to it.
							this.ground[i] = below.is(BlockTags.LOGS) && !Float.isNaN(forestFloor)
									? forestFloor
									: groundY + BlockTraits.height(BlockTraits.of(below));
							this.retention[i] = 0;
						}

						forestFloor = this.ground[i];
						this.lamp[i] = (byte) blockLight.getLightValue(cursor.setY(groundY + 1));
						sum += this.ground[i];
					}
				}
			}
		}

		this.tileMean[tile] = sum / 256.0F;
		this.tilePrecipitation[tile] = (byte) types;
	}

	private byte samplePrecipitation(ClientLevel level, LevelChunk chunk, BlockPos.MutableBlockPos pos, int seaLevel) {
		pos.setY(chunk.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, pos.getX() & 15, pos.getZ() & 15) + 1);
		Biome.Precipitation type = level.getBiome(pos).value().getPrecipitationAt(pos, seaLevel);
		return (byte) switch (type) {
			case NONE -> PRECIPITATION_NONE;
			case RAIN -> PRECIPITATION_RAIN;
			case SNOW -> PRECIPITATION_SNOW;
		};
	}

	private void uploadTile(int chunkX, int chunkZ, int tile) {
		int originX = chunkX << 4;
		int originZ = chunkZ << 4;
		float regionalMean = this.regionalMean(chunkX, chunkZ, this.tileMean[tile]);
		for (int z = 0; z < 16; z++) {
			for (int x = 0; x < 16; x++) {
				int i = index(originX + x, originZ + z);
				int offset = (z * 16 + x) * 4;
				boolean canopy = this.top[i] - this.ground[i] > 0.5F;
				putHeight(this.topUpload, offset, this.top[i]);
				this.topUpload.put(offset + 2, (byte) Math.round(this.puddleAffinity(originX + x, originZ + z, i) * 255.0F));
				this.topUpload.put(offset + 3, (byte) (this.precipitation[i] | this.kind[i] << 2 | (canopy ? 32 : 0)));
				putHeight(this.groundUpload, offset, this.ground[i]);
				float valley = Mth.clamp(0.5F + (regionalMean - this.ground[i]) / 28.0F, 0.0F, 1.0F);
				this.groundUpload.put(offset + 2, (byte) Math.round(valley * 255.0F));
				this.groundUpload.put(offset + 3, (byte) (this.lamp[i] * 17));
			}
		}

		CommandEncoder encoder = RenderSystem.getDevice().createCommandEncoder();
		int u = originX & SIZE - 1;
		int v = originZ & SIZE - 1;
		encoder.writeToTexture(this.topTexture, this.topUpload, NativeImage.Format.RGBA, 0, 0, u, v, 16, 16);
		encoder.writeToTexture(this.groundTexture, this.groundUpload, NativeImage.Format.RGBA, 0, 0, u, v, 16, 16);
	}

	/**
	 * Likelihood of standing water: the material's retention scaled by how much the surrounding surfaces enclose the
	 * column. Water runs off ledges and gathers where the neighbours are higher.
	 */
	private float puddleAffinity(int x, int z, int i) {
		int material = this.retention[i] & 255;
		if (material == 0) {
			return 0.0F;
		}

		float height = this.top[i];
		float basin = 0.0F;
		for (int dz = -1; dz <= 1; dz++) {
			for (int dx = -1; dx <= 1; dx++) {
				if ((dx | dz) != 0) {
					basin += this.relativeHeight(x + dx, z + dz, height) * 0.09F;
				}
			}
		}

		basin += (this.relativeHeight(x + 3, z, height) + this.relativeHeight(x - 3, z, height)
				+ this.relativeHeight(x, z + 3, height) + this.relativeHeight(x, z - 3, height)) * 0.07F;
		return material / 255.0F * Mth.clamp(0.62F + basin, 0.0F, 1.0F);
	}

	private float relativeHeight(int x, int z, float height) {
		int tile = tileIndex(x >> 4, z >> 4);
		if (this.tileChunk[tile] != key(x >> 4, z >> 4) || !this.tileLoaded[tile]) {
			return 0.0F;
		}

		// Losing water over an edge counts more than being next to a step.
		float difference = this.ground[index(x, z)] - height;
		return difference < 0.0F ? Math.max(difference * 1.3F, -1.3F) : Math.min(difference, 1.0F);
	}

	private float regionalMean(int chunkX, int chunkZ, float fallback) {
		float sum = 0.0F;
		int count = 0;
		for (int dz = -2; dz <= 2; dz++) {
			for (int dx = -2; dx <= 2; dx++) {
				int tile = tileIndex(chunkX + dx, chunkZ + dz);
				if (this.tileLoaded[tile] && this.tileChunk[tile] == key(chunkX + dx, chunkZ + dz)) {
					sum += this.tileMean[tile];
					count++;
				}
			}
		}

		return count == 0 ? fallback : sum / count;
	}

	private void updateReferenceGround(int centerX, int centerZ) {
		float mean = this.regionalMean(centerX, centerZ, Float.NaN);
		if (!Float.isNaN(mean)) {
			this.referenceGround = Math.abs(mean - this.referenceGround) > 64.0F ? mean : Mth.lerp(0.05F, this.referenceGround, mean);
		}
	}

	// Queries. Coordinates outside the window fall back to neutral values.

	public boolean contains(int x, int z) {
		int tile = tileIndex(x >> 4, z >> 4);
		return this.tileLoaded[tile] && this.tileChunk[tile] == key(x >> 4, z >> 4);
	}

	/** World height of the first surface that rain hits. */
	public float topHeight(int x, int z) {
		return this.contains(x, z) ? this.top[index(x, z)] : this.referenceGround;
	}

	/** Like {@link #topHeight} but looking through foliage. */
	public float groundHeight(int x, int z) {
		return this.contains(x, z) ? this.ground[index(x, z)] : this.referenceGround;
	}

	public SurfaceKind surfaceKind(int x, int z) {
		return this.contains(x, z) ? SurfaceKind.byIndex(this.kind[index(x, z)]) : SurfaceKind.INERT;
	}

	public int precipitationType(int x, int z) {
		return this.contains(x, z) ? this.precipitation[index(x, z)] : PRECIPITATION_NONE;
	}

	/** Whether any chunk within the given radius of a position receives this kind of precipitation. */
	public boolean hasPrecipitationNearby(double x, double z, int type, int chunkRadius) {
		int centerX = SectionPos.blockToSectionCoord(Mth.floor(x));
		int centerZ = SectionPos.blockToSectionCoord(Mth.floor(z));
		for (int dz = -chunkRadius; dz <= chunkRadius; dz++) {
			for (int dx = -chunkRadius; dx <= chunkRadius; dx++) {
				int tile = tileIndex(centerX + dx, centerZ + dz);
				if (this.tileLoaded[tile] && (this.tilePrecipitation[tile] >> type & 1) != 0) {
					return true;
				}
			}
		}

		return false;
	}

	/** Fraction of columns around a position that are covered above the given height; 0 outdoors, 1 deep inside. */
	public float shelter(double x, double y, double z, int radius) {
		int covered = 0;
		int total = 0;
		int blockX = Mth.floor(x);
		int blockZ = Mth.floor(z);
		for (int dz = -radius; dz <= radius; dz++) {
			for (int dx = -radius; dx <= radius; dx++) {
				if (this.contains(blockX + dx, blockZ + dz)) {
					total++;
					if (this.ground[index(blockX + dx, blockZ + dz)] > y + 0.5) {
						covered++;
					}
				}
			}
		}

		return total == 0 ? 0.0F : covered / (float) total;
	}

	/** Smoothed ground level around the player, used where the map has no data. */
	public float referenceGround() {
		return this.referenceGround;
	}

	public GpuTextureView topView() {
		return this.topView;
	}

	public GpuTextureView groundView() {
		return this.groundView;
	}

	@Override
	public void close() {
		this.topView.close();
		this.groundView.close();
		this.topTexture.close();
		this.groundTexture.close();
		MemoryUtil.memFree(this.topUpload);
		MemoryUtil.memFree(this.groundUpload);
	}

	private static void putHeight(ByteBuffer buffer, int offset, float height) {
		int fixed = Mth.clamp(Math.round((height + 2048.0F) * 16.0F), 0, 65535);
		buffer.put(offset, (byte) (fixed >> 8));
		buffer.put(offset + 1, (byte) fixed);
	}

	private static int index(int x, int z) {
		return (z & SIZE - 1) * SIZE + (x & SIZE - 1);
	}

	private static int tileIndex(int chunkX, int chunkZ) {
		return (chunkZ & TILES - 1) * TILES + (chunkX & TILES - 1);
	}

	private static long key(int chunkX, int chunkZ) {
		return (long) chunkX << 32 | chunkZ & 0xFFFFFFFFL;
	}

	private static int[] nearestFirst() {
		Integer[] order = new Integer[TILES * TILES];
		for (int i = 0; i < order.length; i++) {
			order[i] = i / TILES << 8 | i % TILES;
		}

		Arrays.sort(order, java.util.Comparator.comparingInt(o -> Mth.square((o & 255) - TILES / 2) + Mth.square((o >> 8) - TILES / 2)));
		return Arrays.stream(order).mapToInt(Integer::intValue).toArray();
	}
}
