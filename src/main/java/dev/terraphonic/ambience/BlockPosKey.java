package dev.terraphonic.ambience;

import net.minecraft.core.BlockPos;

/** Stable identities for emitters. */
final class BlockPosKey {
	private BlockPosKey() {
	}

	static long of(int x, int y, int z) {
		return BlockPos.asLong(x, y, z);
	}
}
