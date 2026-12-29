package dev.hearthwild.block;

import dev.hearthwild.HearthwildConfig;
import dev.hearthwild.landscape.Noise;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;

/** Decides where rain collects: in the same shallow dips every time, and only on ground that does not soak it up. */
public final class Puddles {
	private static final Noise DIPS = new Noise(0x5EAD);

	private Puddles() {
	}

	public static void rainAt(ServerLevel level, BlockPos column) {
		if (!level.isRaining() || !HearthwildConfig.get().puddles) {
			return;
		}
		BlockPos pos = level.getHeightmapPos(Heightmap.Types.MOTION_BLOCKING, column);
		if (!dip(pos.getX(), pos.getZ())) {
			return;
		}
		BlockState here = level.getBlockState(pos), below = level.getBlockState(pos.below());
		boolean puddle = here.getBlock() instanceof PuddleBlock;
		if (!puddle && !here.isAir() || !below.is(HwBlocks.HOLDS_PUDDLES) || !below.isFaceSturdy(level, pos.below(), Direction.UP)) {
			return;
		}
		if (level.getBiome(pos).value().getPrecipitationAt(pos, level.getSeaLevel()) != Biome.Precipitation.RAIN) {
			return;
		}
		BlockState puddleState = HwBlocks.get("puddle").defaultBlockState();
		if (!puddle) {
			level.setBlock(pos, puddleState, Block.UPDATE_CLIENTS);
		} else if (!here.getValue(PuddleBlock.FULL) && neighbours(level, pos) >= 2) {
			level.setBlock(pos, here.setValue(PuddleBlock.FULL, true), Block.UPDATE_CLIENTS);
		}
	}

	private static int neighbours(ServerLevel level, BlockPos pos) {
		int n = 0;
		for (Direction d : Direction.Plane.HORIZONTAL) {
			n += level.getBlockState(pos.relative(d)).getBlock() instanceof PuddleBlock ? 1 : 0;
		}
		return n;
	}

	private static boolean dip(int x, int z) {
		return DIPS.at(x * 0.17, z * 0.17) > 0.22;
	}
}
