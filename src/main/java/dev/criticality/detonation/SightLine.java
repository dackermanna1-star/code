package dev.criticality.detonation;

import net.minecraft.core.BlockPos;
import net.minecraft.core.SectionPos;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.chunk.status.ChunkStatus;
import net.minecraft.world.phys.Vec3;

/**
 * Long distance visibility test which never loads chunks. Vanilla ray casts would generate terrain synchronously for
 * every unloaded chunk between two points several hundred blocks apart.
 */
public final class SightLine {
	private static final int MAX_STEPS = 700;

	private SightLine() {
	}

	/** Whether nothing solid lies between the points. Unloaded chunks and the open sky count as clear. */
	public static boolean isClear(Level level, Vec3 from, Vec3 to) {
		Vec3 delta = to.subtract(from);
		double length = delta.length();
		if (length < 1.0) {
			return true;
		}
		Vec3 step = delta.scale(1.0 / length);
		int steps = (int) Math.min(length, MAX_STEPS);
		BlockPos.MutableBlockPos pos = new BlockPos.MutableBlockPos();
		ChunkAccess chunk = null;
		int chunkX = Integer.MIN_VALUE;
		int chunkZ = Integer.MIN_VALUE;
		for (int i = 1; i < steps; i++) {
			pos.set(from.x + step.x * i, from.y + step.y * i, from.z + step.z * i);
			if (level.isOutsideBuildHeight(pos)) {
				continue;
			}
			int cx = SectionPos.blockToSectionCoord(pos.getX());
			int cz = SectionPos.blockToSectionCoord(pos.getZ());
			if (cx != chunkX || cz != chunkZ) {
				chunkX = cx;
				chunkZ = cz;
				chunk = level.getChunk(cx, cz, ChunkStatus.FULL, false);
			}
			if (chunk != null) {
				BlockState state = chunk.getBlockState(pos);
				if (state.canOcclude()) {
					return false;
				}
			}
		}
		return true;
	}
}
