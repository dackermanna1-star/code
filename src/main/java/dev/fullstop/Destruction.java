package dev.fullstop;

import it.unimi.dsi.fastutil.longs.LongIterator;
import it.unimi.dsi.fastutil.longs.LongOpenHashSet;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.tags.BlockTags;
import net.minecraft.util.Mth;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.FallingBlock;
import net.minecraft.world.level.block.LeavesBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;

/**
 * Terrain carving. Shapes are eaten away as a moving front over many ticks, which both looks right and keeps each tick cheap.
 * Blocks go straight to air without neighbour updates; a repair pass then wakes only the water, sand and plants on the rim.
 */
public final class Destruction {
	private static final int CARVE = Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE | Block.UPDATE_SUPPRESS_DROPS;
	private static final int DEBRIS_PER_TICK = 26;
	private static final Map<Block, BlockState> BATTERED = Map.ofEntries(
		Map.entry(Blocks.STONE, Blocks.COBBLESTONE.defaultBlockState()),
		Map.entry(Blocks.DEEPSLATE, Blocks.COBBLED_DEEPSLATE.defaultBlockState()),
		Map.entry(Blocks.GRASS_BLOCK, Blocks.COARSE_DIRT.defaultBlockState()),
		Map.entry(Blocks.DIRT, Blocks.COARSE_DIRT.defaultBlockState()),
		Map.entry(Blocks.STONE_BRICKS, Blocks.CRACKED_STONE_BRICKS.defaultBlockState()),
		Map.entry(Blocks.DEEPSLATE_BRICKS, Blocks.CRACKED_DEEPSLATE_BRICKS.defaultBlockState()),
		Map.entry(Blocks.DEEPSLATE_TILES, Blocks.CRACKED_DEEPSLATE_TILES.defaultBlockState()),
		Map.entry(Blocks.NETHER_BRICKS, Blocks.CRACKED_NETHER_BRICKS.defaultBlockState()),
		Map.entry(Blocks.POLISHED_BLACKSTONE_BRICKS, Blocks.CRACKED_POLISHED_BLACKSTONE_BRICKS.defaultBlockState()),
		Map.entry(Blocks.SANDSTONE, Blocks.SAND.defaultBlockState()));

	private Destruction() {
	}

	/** One bite of terrain: collects debris samples while carving, then repairs the rim. */
	static final class Bite {
		final ServerLevel level;
		private final LongOpenHashSet rim = new LongOpenHashSet();
		private final List<BlockState> states = new ArrayList<>();
		private final List<BlockPos> at = new ArrayList<>();
		private int seen;

		Bite(ServerLevel level) {
			this.level = level;
		}

		boolean carve(BlockPos pos) {
			BlockState s = this.level.getBlockState(pos);
			if (s.isAir() || !breakable(this.level, pos, s)) return false;
			this.level.setBlock(pos, Blocks.AIR.defaultBlockState(), CARVE);
			if (s.getFluidState().isEmpty()) this.sample(pos, s);
			for (Direction d : Direction.values()) this.rim.add(BlockPos.offset(pos.asLong(), d));
			return true;
		}

		void batter(BlockPos pos) {
			BlockState to = BATTERED.get(this.level.getBlockState(pos).getBlock());
			if (to != null) this.level.setBlock(pos, to, CARVE);
		}

		/** Reservoir sampling keeps the debris representative however much is removed. */
		private void sample(BlockPos pos, BlockState s) {
			this.seen++;
			if (this.states.size() < DEBRIS_PER_TICK) {
				this.states.add(s);
				this.at.add(pos.immutable());
			} else {
				int i = this.level.random.nextInt(this.seen);
				if (i < DEBRIS_PER_TICK) {
					this.states.set(i, s);
					this.at.set(i, pos.immutable());
				}
			}
		}

		int removed() {
			return this.seen;
		}

		void finish(Vec3 origin, Vec3 dir, float power) {
			if (!this.states.isEmpty()) {
				Net.around(this.level, origin, 192, new Net.Debris(origin, dir, power,
					this.states.stream().mapToInt(Block::getId).toArray(), this.at.stream().mapToLong(BlockPos::asLong).toArray()));
			}
			BlockPos.MutableBlockPos p = new BlockPos.MutableBlockPos();
			LongIterator it = this.rim.iterator();
			while (it.hasNext()) {
				p.set(it.nextLong());
				BlockState s = this.level.getBlockState(p);
				if (s.isAir()) continue;
				if (!s.getFluidState().isEmpty()) {
					this.level.scheduleTick(p.immutable(), s.getFluidState().getType(), 6 + this.level.random.nextInt(14));
				} else if (s.getBlock() instanceof FallingBlock) {
					this.level.scheduleTick(p.immutable(), s.getBlock(), 4 + this.level.random.nextInt(10));
				} else if (!s.canSurvive(this.level, p)) {
					this.level.setBlock(p, Blocks.AIR.defaultBlockState(), CARVE);
				}
			}
		}
	}

	static boolean breakable(ServerLevel level, BlockPos pos, BlockState s) {
		if (!Config.get().terrainDamage || level.isOutsideBuildHeight(pos) || !level.isLoaded(pos)) return false;
		if (s.getFluidState().isEmpty() && s.getDestroySpeed(level, pos) < 0) return false;
		return !(Config.get().protectContainers && s.hasBlockEntity());
	}

	/** Lumpy radius so nothing looks machined. */
	private static float wobble(int x, int y, int z) {
		return Mth.sin(x * 0.61F + z * 0.23F) * 0.4F + Mth.sin(y * 0.73F - x * 0.31F) * 0.35F + Mth.sin(z * 0.57F + y * 0.41F) * 0.4F;
	}

	/**
	 * A cone-tipped tunnel eaten along {@code dir}.
	 *
	 * @param onFront called once per tick with the centre of the advancing front
	 */
	static void tunnel(ServerPlayer hero, Vec3 origin, Vec3 dir, float length, float radius, float speed, Consumer<Vec3> onFront, Runnable onEnd) {
		ServerLevel level = hero.level();
		float scale = Config.get().terrainScale;
		float reach = length * scale;
		float r1 = radius * scale;
		float[] at = {1.6F};
		WorldTasks.add(() -> {
			float from = at[0], to = Math.min(reach, from + speed);
			at[0] = to;
			// opens like a cone, then holds, then rounds off
			float open = Mth.clamp(to / (r1 * 2.2F), 0.18F, 1);
			float close = Mth.sqrt(Mth.clamp((reach - from) / (r1 * 1.5F), 0, 1));
			float r = Math.max(1, r1 * open * close);
			Vec3 a = origin.add(dir.scale(from)), b = origin.add(dir.scale(to));
			HeroServer.sweep(hero, a, b, r + 1.6F, dir, 1.0F + r1 * 0.16F);
			Bite bite = new Bite(level);
			int pad = Mth.ceil(r + 2.4F);
			BlockPos lo = BlockPos.containing(Math.min(a.x, b.x) - pad, Math.min(a.y, b.y) - pad, Math.min(a.z, b.z) - pad);
			BlockPos hi = BlockPos.containing(Math.max(a.x, b.x) + pad, Math.max(a.y, b.y) + pad, Math.max(a.z, b.z) + pad);
			for (BlockPos p : BlockPos.betweenClosed(lo, hi)) {
				double dx = p.getX() + 0.5 - origin.x, dy = p.getY() + 0.5 - origin.y, dz = p.getZ() + 0.5 - origin.z;
				double t = dx * dir.x + dy * dir.y + dz * dir.z;
				if (t < from || t >= to) continue;
				double d = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - t * t)) - wobble(p.getX(), p.getY(), p.getZ());
				if (d < r) bite.carve(p);
				else if (d < r + 1.5 && level.random.nextFloat() < 0.5F) {
					if (level.random.nextFloat() < 0.3F) bite.carve(p);
					else bite.batter(p);
				}
			}
			bite.finish(b, dir, 1.0F + r * 0.1F);
			onFront.accept(b);
			if (to < reach) return true;
			onEnd.run();
			return false;
		});
	}

	/** Pressure strips the greenery: wild leaves, vines, grass and flowers, but nothing anyone planted as a hedge. */
	static void strip(ServerLevel level, Vec3 center, float inner, float outer) {
		Bite bite = new Bite(level);
		int pad = Mth.ceil(outer);
		BlockPos c = BlockPos.containing(center);
		for (BlockPos p : BlockPos.betweenClosed(c.offset(-pad, -2, -pad), c.offset(pad, pad, pad))) {
			double d = p.distToCenterSqr(center);
			if (d < inner * inner || d >= outer * outer) continue;
			BlockState s = level.getBlockState(p);
			if (s.isAir() || !s.getFluidState().isEmpty()) continue;
			boolean wild = s.hasProperty(LeavesBlock.PERSISTENT) ? !s.getValue(LeavesBlock.PERSISTENT)
				: s.is(Blocks.VINE) || s.is(BlockTags.FLOWERS) || s.is(BlockTags.REPLACEABLE_BY_TREES);
			if (wild) bite.carve(p);
		}
		bite.finish(center, new Vec3(0, 1, 0), 0.7F);
	}

	/** A bowl with a thrown-up lip, excavated outward from the centre over a few ticks. */
	static void crater(ServerPlayer hero, Vec3 center, float radius, float depth) {
		ServerLevel level = hero.level();
		float big = radius * Config.get().terrainScale, deep = depth * Config.get().terrainScale;
		int steps = Math.max(3, Mth.ceil(big / 3.0F));
		int[] step = {0};
		WorldTasks.add(() -> {
			float k0 = (float) step[0] / steps, k1 = (float) ++step[0] / steps;
			Bite bite = new Bite(level);
			int pad = Mth.ceil(big + 1);
			BlockPos c = BlockPos.containing(center);
			for (BlockPos p : BlockPos.betweenClosed(c.offset(-pad, -Mth.ceil(deep) - 1, -pad), c.offset(pad, 5, pad))) {
				double dx = p.getX() + 0.5 - center.x, dy = p.getY() + 0.5 - center.y, dz = p.getZ() + 0.5 - center.z;
				double h = Math.sqrt(dx * dx + dz * dz) - wobble(p.getX(), p.getY(), p.getZ()) * 1.3;
				double k = Math.sqrt(h * h / (big * big) + (dy < 0 ? dy * dy / (deep * deep) : dy * dy / 36));
				if (k >= k0 && k < k1) bite.carve(p);
				else if (k1 >= 1 && k >= 1 && k < 1.16 && level.random.nextFloat() < 0.45F) bite.batter(p);
			}
			if (k1 >= 1) lip(level, center, big);
			bite.finish(center, new Vec3(0, 1, 0), 1.2F);
			return step[0] < steps;
		});
	}

	private static void lip(ServerLevel level, Vec3 center, float radius) {
		if (!Config.get().terrainDamage) return;
		int n = (int) (radius * 9);
		for (int i = 0; i < n; i++) {
			double a = level.random.nextDouble() * Math.PI * 2, r = radius + 0.4 + Math.abs(level.random.nextGaussian()) * 1.3;
			BlockPos.MutableBlockPos p = BlockPos.containing(center.x + Math.cos(a) * r, center.y + 4, center.z + Math.sin(a) * r).mutable();
			for (int y = 0; y < 9 && !level.getBlockState(p).isCollisionShapeFullBlock(level, p); y++) p.move(Direction.DOWN);
			BlockState ground = level.getBlockState(p);
			BlockPos above = p.above();
			if (!ground.isCollisionShapeFullBlock(level, p) || ground.hasBlockEntity() || ground.is(BlockTags.LOGS) || ground.is(BlockTags.LEAVES)) continue;
			if (ground.getDestroySpeed(level, p) < 0 || !level.getBlockState(above).canBeReplaced() || !level.getFluidState(above).isEmpty()) continue;
			level.setBlock(above, BATTERED.getOrDefault(ground.getBlock(), ground), CARVE);
		}
	}

	/** A clean spherical bite, all at once. */
	static void blast(ServerPlayer hero, Vec3 center, float radius) {
		ServerLevel level = hero.level();
		float r = radius * Config.get().terrainScale;
		Bite bite = new Bite(level);
		int pad = Mth.ceil(r + 1);
		BlockPos c = BlockPos.containing(center);
		for (BlockPos p : BlockPos.betweenClosed(c.offset(-pad, -pad, -pad), c.offset(pad, pad, pad))) {
			double d = p.getCenter().distanceTo(center) - wobble(p.getX(), p.getY(), p.getZ()) * Math.min(1, r * 0.25F);
			if (d < r) bite.carve(p);
			else if (d < r + 1.2 && level.random.nextFloat() < 0.4F) bite.batter(p);
		}
		bite.finish(center, new Vec3(0, 0.6, 0), 0.8F + r * 0.08F);
	}
}
