package dev.criticality.client.sim;

import dev.criticality.registry.ModBlocks;
import java.util.ArrayList;
import java.util.List;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.core.BlockPos;
import net.minecraft.core.SectionPos;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.block.BaseFireBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.chunk.status.ChunkStatus;
import net.minecraft.world.level.levelgen.Heightmap;

/**
 * Finds real burning blocks around ground zero by probing random columns, so smoke columns stand exactly where fires
 * are and vanish when rain or players put them out. The server does not have to announce them.
 */
public final class FireTracker {
	public static final int CAPACITY = 64;
	private static final int PROBES_PER_TICK = 40;
	private static final float RISE = 0.04F;
	private static final float DECAY = 0.02F;

	/** One tracked fire. {@code strength} eases in and out. */
	public static final class Fire {
		public final BlockPos pos;
		public final float size;
		public float strength;
		boolean burning = true;

		Fire(BlockPos pos, float size) {
			this.pos = pos;
			this.size = size;
		}
	}

	private final List<Fire> fires = new ArrayList<>(CAPACITY);
	private final RandomSource random = RandomSource.create();
	private int checkIndex;

	public List<Fire> fires() {
		return fires;
	}

	/** Average strength relative to a landscape full of fires, for the sound of the aftermath. */
	public float intensity() {
		float sum = 0.0F;
		for (Fire f : fires) {
			sum += f.strength;
		}
		return Math.min(sum / 20.0F, 1.0F);
	}

	public void tick(ClientLevel level, double x, double z, float radius, int limit) {
		if (fires.size() < limit) {
			float spacing = Math.max(radius / (float) Math.sqrt(limit) * 0.75F, 4.0F);
			for (int i = 0; i < PROBES_PER_TICK && fires.size() < limit; i++) {
				double angle = random.nextDouble() * Math.PI * 2.0;
				double distance = Math.sqrt(random.nextDouble()) * radius;
				probe(level, (int) Math.floor(x + Math.cos(angle) * distance), (int) Math.floor(z + Math.sin(angle) * distance), spacing);
			}
		}
		if (!fires.isEmpty()) {
			// One liveness check per tick is plenty: fires last for minutes.
			Fire checked = fires.get(checkIndex++ % fires.size());
			if (level.hasChunkAt(checked.pos)) {
				checked.burning = isBurning(level.getBlockState(checked.pos)) || isBurning(level.getBlockState(checked.pos.below()));
			}
		}
		for (int i = fires.size() - 1; i >= 0; i--) {
			Fire f = fires.get(i);
			f.strength = f.burning && i < limit ? Math.min(f.strength + RISE, f.size) : f.strength - DECAY;
			if (f.strength <= 0.0F) {
				fires.remove(i);
			}
		}
	}

	private void probe(ClientLevel level, int x, int z, float spacing) {
		ChunkAccess chunk = level.getChunk(SectionPos.blockToSectionCoord(x), SectionPos.blockToSectionCoord(z), ChunkStatus.FULL, false);
		if (chunk == null) {
			return;
		}
		// Fire does not block motion, so it stands on the reported surface; glowing rubble is the surface itself.
		int y = chunk.getHeight(Heightmap.Types.MOTION_BLOCKING, x & 15, z & 15);
		BlockPos pos = new BlockPos(x, y + 1, z);
		if (!isBurning(chunk.getBlockState(pos))) {
			if (!isBurning(chunk.getBlockState(pos.below()))) {
				return;
			}
		}
		for (Fire f : fires) {
			if (f.pos.distSqr(pos) < spacing * spacing) {
				return;
			}
		}
		fires.add(new Fire(pos, 0.45F + random.nextFloat() * random.nextFloat() * 0.75F));
	}

	private static boolean isBurning(BlockState state) {
		return state.getBlock() instanceof BaseFireBlock || state.is(ModBlocks.SMOLDERING_RUBBLE);
	}
}
