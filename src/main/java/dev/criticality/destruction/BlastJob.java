package dev.criticality.destruction;

import dev.criticality.config.GameplayConfig;
import dev.criticality.detonation.DetonationInfo;
import dev.criticality.detonation.ShockFront;
import dev.criticality.profile.DetonationProfile;
import dev.criticality.profile.DetonationProfile.ResolvedScale;
import dev.criticality.registry.ModBlocks;
import dev.criticality.registry.ModRegistries;
import dev.criticality.registry.ModTags;
import it.unimi.dsi.fastutil.longs.LongArrays;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.tags.BlockTags;
import net.minecraft.tags.FluidTags;
import net.minecraft.util.Mth;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.block.BaseFireBlock;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.SnowLayerBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.LevelChunk;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.material.FluidState;
import net.minecraft.world.phys.Vec3;

/**
 * Applies one detonation to the terrain: crater, collapsed buildings, charred trees, scorched and fused ground.
 *
 * <p>The work list is the set of chunks inside the affected radius, ordered from the centre outwards. Each tick handles
 * as many columns as fit into the time budget and never runs ahead of the blast wave. That bounds the cost per tick for
 * any yield, keeps destruction in step with the visuals and makes the job resumable after a restart.
 */
public final class BlastJob {
	/** Block updates go to clients only. Neighbour updates, drops and container spills would multiply the cost. */
	private static final int FLAGS = Block.UPDATE_CLIENTS | Block.UPDATE_SKIP_ALL_SIDEEFFECTS;
	private static final int LOOKAHEAD = 12;
	private static final int LOAD_PATIENCE = 60;
	private static final int MAX_BUILDING_DEPTH = 96;
	private static final int MAX_FIRES = 700;

	private final DetonationInfo info;
	private final DetonationProfile profile;
	private final ResolvedScale size;
	private final BlockRules rules = new BlockRules();
	private final ThermalHorizon horizon = new ThermalHorizon();
	private final long[] chunks;
	private final double centerX;
	private final double centerZ;
	private final double burstY;
	private final float craterRadius;
	private final float craterDepth;
	private final double radius;
	private final long noiseSeed;

	private int chunkIndex;
	private int column;
	private int waited;
	private int fires;
	private boolean rimSettled;

	private final BlockPos.MutableBlockPos cursor = new BlockPos.MutableBlockPos();
	private final BlockPos.MutableBlockPos probe = new BlockPos.MutableBlockPos();

	public BlastJob(DetonationInfo info, DetonationProfile profile, ResolvedScale size, int progress) {
		this.info = info;
		this.profile = profile;
		this.size = size;
		GameplayConfig config = GameplayConfig.get();
		Vec3 burst = info.burstPoint();
		centerX = burst.x;
		centerZ = burst.z;
		burstY = burst.y;
		// How much of the fireball couples into the ground: all of it on the surface, nothing for a true air burst.
		float contact = 1.0F - Mth.clamp((float) (info.burstHeight() / (size.fireballRadius() * 1.1F)), 0.0F, 1.0F);
		craterRadius = config.craters ? size.craterRadius() * (float) Math.sqrt(contact) : 0.0F;
		craterDepth = craterRadius * 0.40F * Math.min(profile.blast().crater(), 2.0F);
		double affected = size.blastRadius() * 1.8 * Math.sqrt(Math.max(profile.blast().destruction() * config.destructionScale, 0.0F));
		radius = Math.min(affected, config.maxDestructionRadius);
		noiseSeed = Float.floatToIntBits(info.seed()) * 0x9E3779B97F4A7C15L;
		chunks = collectChunks();
		chunkIndex = Mth.clamp(progress, 0, chunks.length);
	}

	private long[] collectChunks() {
		int minX = Mth.floor(centerX - radius) >> 4;
		int maxX = Mth.floor(centerX + radius) >> 4;
		int minZ = Mth.floor(centerZ - radius) >> 4;
		int maxZ = Mth.floor(centerZ + radius) >> 4;
		long[] found = new long[(maxX - minX + 1) * (maxZ - minZ + 1)];
		int n = 0;
		for (int x = minX; x <= maxX; x++) {
			for (int z = minZ; z <= maxZ; z++) {
				if (nearest(x, z) <= radius) {
					found[n++] = ChunkPos.asLong(x, z);
				}
			}
		}
		found = LongArrays.trim(found, n);
		LongArrays.quickSort(found, (a, b) -> {
			int order = Double.compare(middle(a), middle(b));
			return order != 0 ? order : Long.compare(a, b);
		});
		return found;
	}

	private double middle(long chunk) {
		return Math.hypot(ChunkPos.getX(chunk) * 16 + 8 - centerX, ChunkPos.getZ(chunk) * 16 + 8 - centerZ);
	}

	/** Distance from the burst axis to the closest point of a chunk. */
	private double nearest(int chunkX, int chunkZ) {
		double x = Mth.clamp(centerX, chunkX * 16.0, chunkX * 16.0 + 16.0) - centerX;
		double z = Mth.clamp(centerZ, chunkZ * 16.0, chunkZ * 16.0 + 16.0) - centerZ;
		return Math.hypot(x, z);
	}

	public int progress() {
		return chunkIndex;
	}

	public int totalChunks() {
		return chunks.length;
	}

	public boolean isDone() {
		return chunkIndex >= chunks.length;
	}

	/** Works until the blast wave, the deadline or the end of the list is reached. */
	public void advance(ServerLevel level, float front, long deadline) {
		boolean load = GameplayConfig.get().loadChunks;
		if (load) {
			requestChunks(level, front);
		}
		while (chunkIndex < chunks.length) {
			int x = ChunkPos.getX(chunks[chunkIndex]);
			int z = ChunkPos.getZ(chunks[chunkIndex]);
			if (nearest(x, z) > front) {
				return;
			}
			LevelChunk chunk = level.getChunkSource().getChunkNow(x, z);
			if (chunk == null && load && waited++ < LOAD_PATIENCE) {
				return;
			}
			if (chunk != null) {
				// Columns nearer to the burst come first, so that hills shield what is behind them.
				boolean flipX = x * 16 + 8 < centerX;
				boolean flipZ = z * 16 + 8 < centerZ;
				while (column < 256) {
					int cx = flipX ? 15 - (column >> 4) : column >> 4;
					int cz = flipZ ? 15 - (column & 15) : column & 15;
					column++;
					processColumn(level, chunk, x * 16 + cx, z * 16 + cz);
					if (System.nanoTime() >= deadline) {
						return;
					}
				}
			}
			column = 0;
			waited = 0;
			chunkIndex++;
		}
		if (!rimSettled) {
			rimSettled = true;
			settleFluids(level);
		}
	}

	private void requestChunks(ServerLevel level, float front) {
		int end = Math.min(chunkIndex + LOOKAHEAD, chunks.length);
		for (int i = chunkIndex; i < end; i++) {
			ChunkPos pos = new ChunkPos(chunks[i]);
			if (nearest(pos.x, pos.z) <= front + 48.0F && level.getChunkSource().getChunkNow(pos.x, pos.z) == null) {
				level.getChunkSource().addTicketWithRadius(ModRegistries.BLAST_TICKET, pos, 0);
			}
		}
	}

	private void processColumn(ServerLevel level, LevelChunk chunk, int x, int z) {
		double dx = x + 0.5 - centerX;
		double dz = z + 0.5 - centerZ;
		double distance = Math.hypot(dx, dz);
		if (distance > radius) {
			return;
		}
		int minY = level.getMinY();
		int top = chunk.getHeight(Heightmap.Types.WORLD_SURFACE, x & 15, z & 15);
		if (top < minY) {
			return;
		}

		// Separate the building or tree from the ground it stands on.
		int groundY = top;
		int waterTop = Integer.MIN_VALUE;
		int floor = Math.max(minY, top - MAX_BUILDING_DEPTH);
		BlockState ground = Blocks.AIR.defaultBlockState();
		for (; groundY > floor; groundY--) {
			ground = chunk.getBlockState(cursor.set(x, groundY, z));
			if (ground.is(ModTags.NATURAL_GROUND)) {
				break;
			}
			if (waterTop == Integer.MIN_VALUE && ground.getFluidState().is(FluidTags.WATER)) {
				waterTop = groundY;
			}
		}

		float coarse = noise(x, z, 9.0);
		float fine = hash(x, z, 1);
		float shadow = horizon.shadow(dx, dz, distance, groundY + 0.5 - burstY);
		double height = burstY - groundY;
		double slant = Math.sqrt(distance * distance + height * height);
		GameplayConfig config = GameplayConfig.get();
		// The wave bends over ridges and loses strength, light does not bend at all.
		float pressure = ShockFront.overpressure((float) slant, size.blastRadius()) * profile.blast().destruction() * config.destructionScale
				* (0.72F + 0.56F * coarse) / (1.0F + shadow * 5.0F);
		float hot = (float) (size.fireballRadius() * 1.55 / Math.max(slant, 1.0));
		float heat = shadow > 0.035F ? 0.0F : hot * hot * (0.8F + 0.4F * coarse) * (level.isRainingAt(cursor.set(x, top + 1, z)) ? 0.6F : 1.0F);

		float bowl = (float) (distance / Math.max(craterRadius * (0.88F + 0.24F * coarse), 0.01F));
		if (craterRadius > 1.5F && bowl < 1.0F) {
			excavate(level, chunk, x, z, top, groundY, waterTop, ground, bowl, fine);
			return;
		}
		int rubble = strike(level, chunk, x, z, top, groundY, pressure, heat, slant);
		if (waterTop == Integer.MIN_VALUE && groundY > floor) {
			float rim = craterRadius > 1.5F ? Mth.clamp(1.0F - (bowl - 1.0F) / 0.45F, 0.0F, 1.0F) : 0.0F;
			scorch(level, chunk, x, z, groundY, ground, pressure, heat, coarse, fine, rubble, rim);
		}
	}

	/** Digs the crater. Below a body of water the hole fills up instead of leaving a wall of sea around it. */
	private void excavate(ServerLevel level, LevelChunk chunk, int x, int z, int top, int groundY, int waterTop, BlockState ground, float bowl, float fine) {
		float depth = craterDepth * (1.0F - bowl * bowl) + (fine - 0.5F) * 1.6F;
		int bottom = Math.max(groundY - Math.max(Math.round(depth), 0), level.getMinY() + 1);
		BlockState air = Blocks.AIR.defaultBlockState();
		BlockState water = Blocks.WATER.defaultBlockState();
		for (int y = top; y > bottom; y--) {
			BlockState state = chunk.getBlockState(cursor.set(x, y, z));
			BlockState fill = y <= waterTop ? water : air;
			if (state != fill && !(state.isAir() && fill.isAir()) && rules.strength(state, level, cursor) != BlockRules.INDESTRUCTIBLE) {
				level.setBlock(cursor, fill, FLAGS);
			}
		}
		BlockState floorState = chunk.getBlockState(cursor.set(x, bottom, z));
		if (floorState.isAir() || !floorState.getFluidState().isEmpty() || rules.strength(floorState, level, cursor) == BlockRules.INDESTRUCTIBLE) {
			return;
		}
		boolean wet = waterTop != Integer.MIN_VALUE;
		boolean sandy = ground.is(ModTags.FUSIBLE);
		float r = hash(x, z, 2);
		BlockState lining;
		if (!wet && GameplayConfig.get().fires && r < 0.42F * (1.0F - bowl)) {
			lining = r < 0.05F ? Blocks.MAGMA_BLOCK.defaultBlockState() : ModBlocks.SMOLDERING_RUBBLE.defaultBlockState();
		} else if (sandy && r < 0.8F) {
			lining = ModBlocks.TRINITITE.defaultBlockState();
		} else {
			lining = r < 0.7F ? ModBlocks.SCORCHED_STONE.defaultBlockState() : ModBlocks.RUBBLE.defaultBlockState();
		}
		level.setBlock(cursor, lining, FLAGS);
		if (bottom - 1 > level.getMinY()) {
			BlockState below = chunk.getBlockState(cursor.set(x, bottom - 1, z));
			if (below.is(ModTags.NATURAL_GROUND) && hash(x, z, 3) < 0.7F) {
				level.setBlock(cursor, ModBlocks.SCORCHED_STONE.defaultBlockState(), FLAGS);
			}
		}
	}

	/** Breaks and burns everything that stands on the ground. Returns the number of solid blocks that came down. */
	private int strike(ServerLevel level, LevelChunk chunk, int x, int z, int top, int groundY, float pressure, float heat, double slant) {
		int fallen = 0;
		float collapse = 1.0F;
		double ball = size.fireballRadius() * 0.92;
		double horizontal = Math.hypot(x + 0.5 - centerX, z + 0.5 - centerZ);
		for (int y = groundY + 1; y <= top; y++) {
			BlockState state = chunk.getBlockState(cursor.set(x, y, z));
			if (state.isAir()) {
				continue;
			}
			FluidState fluid = state.getFluidState();
			if (!fluid.isEmpty() && !state.blocksMotion()) {
				continue;
			}
			float strength = rules.strength(state, level, cursor);
			if (strength == BlockRules.INDESTRUCTIBLE) {
				continue;
			}
			// Dynamic pressure grows with height, and what loses its footing falls more easily.
			float load = pressure * collapse * (1.0F + Math.min(y - groundY, 40) * 0.012F) * (0.82F + 0.36F * hash(x + y * 31, z, 4));
			boolean consumed = Math.hypot(horizontal, y + 0.5 - burstY) < ball;
			BlockState charred = heat > 0.42F ? BlockRules.charred(state) : null;
			if (consumed || load > strength || heat > 0.42F && charred == null && state.ignitedByLava() && !state.is(BlockTags.LOGS)) {
				level.setBlock(cursor, Blocks.AIR.defaultBlockState(), FLAGS);
				if (strength > 0.25F && !consumed) {
					fallen++;
					collapse = Math.min(collapse * 1.10F, 2.0F);
				}
			} else if (charred != null) {
				level.setBlock(cursor, charred, FLAGS);
				if (heat < 2.0F && hash(x, z + y * 17, 5) < 0.06F) {
					ignite(level, cursor.above());
				}
			}
		}
		return fallen;
	}

	/** Reworks the ground surface, from fused glass near the fireball to singed grass far away. */
	private void scorch(ServerLevel level, LevelChunk chunk, int x, int z, int groundY, BlockState ground, float pressure, float heat, float coarse, float fine, int rubble, float rim) {
		BlockPos.MutableBlockPos pos = cursor.set(x, groundY, z);
		if (rules.strength(ground, level, pos) == BlockRules.INDESTRUCTIBLE) {
			return;
		}
		GameplayConfig config = GameplayConfig.get();
		float severity = pressure * 0.55F + Math.min(heat, 2.5F) * 0.55F + (fine - 0.5F) * 0.28F + (coarse - 0.5F) * 0.35F;
		BlockState skin = null;
		if (ground.is(ModTags.MELTS)) {
			skin = heat > 0.3F ? Blocks.AIR.defaultBlockState() : null;
		} else if (severity > 1.05F) {
			if (config.fires && heat > 1.4F && fine < 0.10F) {
				skin = ModBlocks.SMOLDERING_RUBBLE.defaultBlockState();
			} else if (ground.is(ModTags.FUSIBLE)) {
				skin = heat > 1.1F && fine > 0.25F ? ModBlocks.TRINITITE.defaultBlockState() : null;
			} else if (ground.is(ModTags.SOIL)) {
				skin = ModBlocks.SCORCHED_EARTH.defaultBlockState();
			} else {
				skin = fine < 0.75F ? ModBlocks.SCORCHED_STONE.defaultBlockState() : null;
			}
		} else if (severity > 0.42F) {
			if (ground.is(ModTags.SOIL)) {
				float r = 0.45F * hash(x, z, 6) + 0.55F * noise(x + 911, z, 5.0) + (severity - 0.42F) * 1.1F;
				skin = r > 0.95F ? ModBlocks.SCORCHED_EARTH.defaultBlockState() : r > 0.45F ? Blocks.COARSE_DIRT.defaultBlockState() : Blocks.DIRT.defaultBlockState();
			}
		} else if (severity > 0.17F && ground.is(Blocks.GRASS_BLOCK)
				&& 0.35F * hash(x, z, 6) + 0.65F * noise(x + 911, z, 5.0) < 0.15F + (severity - 0.17F) * 2.8F) {
			skin = hash(x, z, 7) < 0.5F ? Blocks.COARSE_DIRT.defaultBlockState() : Blocks.DIRT.defaultBlockState();
		}
		if (skin != null && skin != ground) {
			level.setBlock(pos, skin, FLAGS);
			if (skin.isAir()) {
				return;
			}
		}

		// Ejecta lip around the crater, and heaps of what used to be buildings.
		int pile = Math.min(rubble == 0 ? 0 : 1 + rubble / 7, 4);
		pile = Math.max(pile, Math.round(rim * (1.0F + craterDepth * 0.16F) * (0.35F + 0.9F * coarse) + (fine - 0.6F) * rim));
		int y = groundY + 1;
		for (int i = 0; i < pile && level.isInsideBuildHeight(y); i++, y++) {
			if (!chunk.getBlockState(cursor.set(x, y, z)).canBeReplaced() || rubble > 0 && hash(x + i, z, 8) < 0.35F) {
				break;
			}
			boolean ember = config.fires && heat > 0.35F && hash(x, z + i, 9) < 0.09F;
			level.setBlock(cursor, (ember ? ModBlocks.SMOLDERING_RUBBLE : rim > 0.0F && ground.is(ModTags.SOIL) && hash(x, z, 10 + i) < 0.55F
					? ModBlocks.SCORCHED_EARTH : ModBlocks.RUBBLE).defaultBlockState(), FLAGS);
		}

		BlockState above = chunk.getBlockState(cursor.set(x, y, z));
		if (above.isAir()) {
			float r = hash(x, z, 12);
			if (heat > 0.22F && r < 0.016F * profile.blast().fires() * config.fireDensity * Math.min(heat * 2.0F, 2.0F)) {
				ignite(level, cursor.immutable());
			} else if (severity > 0.45F && severity < 1.9F) {
				// Ash settles in drifts.
				float drift = (noise(x - 4021, z, 7.0) - 0.62F) * 14.0F + r * 0.8F;
				if (drift > 0.0F) {
					BlockState ash = ModBlocks.ASH_LAYER.defaultBlockState().setValue(SnowLayerBlock.LAYERS, Math.min(1 + (int) drift, 4));
					if (ash.canSurvive(level, cursor)) {
						level.setBlock(cursor, ash, FLAGS);
					}
				}
			}
		}
	}

	private void ignite(ServerLevel level, BlockPos pos) {
		if (GameplayConfig.get().fires && fires < MAX_FIRES && neighboursLoaded(level, pos) && level.getBlockState(pos).isAir()) {
			BlockState fire = BaseFireBlock.getState(level, pos);
			if (fire.canSurvive(level, pos)) {
				// Normal placement rules here, because fire has to schedule its own ticks to spread and burn out.
				level.setBlock(pos, fire, Block.UPDATE_CLIENTS);
				fires++;
			}
		}
	}

	/** Fire looks at the blocks around it. Across the border of a loaded area that would generate terrain on the spot. */
	private static boolean neighboursLoaded(ServerLevel level, BlockPos pos) {
		for (Direction side : Direction.Plane.HORIZONTAL) {
			int x = pos.getX() + side.getStepX() >> 4;
			int z = pos.getZ() + side.getStepZ() >> 4;
			if ((x != pos.getX() >> 4 || z != pos.getZ() >> 4) && level.getChunkSource().getChunkNow(x, z) == null) {
				return false;
			}
		}
		return true;
	}

	/** The job suppresses neighbour updates, so water cut open by the crater wall has to be woken up once. */
	private void settleFluids(ServerLevel level) {
		if (craterRadius < 1.5F) {
			return;
		}
		int groundY = Mth.floor(info.groundZero().y);
		int scheduled = 0;
		int samples = Mth.ceil(craterRadius * 14.0F);
		for (int ring = 0; ring < 3; ring++) {
			double r = craterRadius * (0.92 + ring * 0.12);
			for (int i = 0; i < samples && scheduled < 512; i++) {
				double angle = Math.PI * 2.0 * i / samples;
				int x = Mth.floor(centerX + Math.cos(angle) * r);
				int z = Mth.floor(centerZ + Math.sin(angle) * r);
				LevelChunk chunk = level.getChunkSource().getChunkNow(x >> 4, z >> 4);
				if (chunk == null) {
					continue;
				}
				for (int y = groundY + 2; y >= groundY - craterDepth - 1; y--) {
					FluidState fluid = chunk.getBlockState(cursor.set(x, y, z)).getFluidState();
					if (fluid.isEmpty()) {
						continue;
					}
					for (Direction side : Direction.Plane.HORIZONTAL) {
						if (level.isLoaded(probe.setWithOffset(cursor, side)) && level.getBlockState(probe).isAir()) {
							level.scheduleTick(cursor.immutable(), fluid.getType(), 5 + (scheduled & 15));
							scheduled++;
							break;
						}
					}
				}
			}
		}
	}

	/** Uniform random value per column. Deterministic, so a resumed job matches the part that was already done. */
	private float hash(int x, int z, int salt) {
		long h = noiseSeed + salt * 0x632BE59BD9B4E019L ^ x * 0x9E3779B97F4A7C15L ^ z * 0xC2B2AE3D27D4EB4FL;
		h = (h ^ h >>> 32) * 0xD6E8FEB86659FD93L;
		h = (h ^ h >>> 32) * 0xD6E8FEB86659FD93L;
		return (h >>> 40) / (float) (1 << 24);
	}

	/** Smooth value noise in 0..1. */
	private float noise(int x, int z, double wavelength) {
		double u = x / wavelength;
		double v = z / wavelength;
		int iu = Mth.floor(u);
		int iv = Mth.floor(v);
		float fu = smooth((float) (u - iu));
		float fv = smooth((float) (v - iv));
		return Mth.lerp(fv, Mth.lerp(fu, hash(iu, iv, 20), hash(iu + 1, iv, 20)), Mth.lerp(fu, hash(iu, iv + 1, 20), hash(iu + 1, iv + 1, 20)));
	}

	private static float smooth(float t) {
		return t * t * (3.0F - 2.0F * t);
	}
}
