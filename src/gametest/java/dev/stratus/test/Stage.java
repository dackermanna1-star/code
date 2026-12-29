package dev.stratus.test;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.CrossCollisionBlock;
import net.minecraft.world.level.block.CropBlock;
import net.minecraft.world.level.block.LeavesBlock;
import net.minecraft.world.level.block.state.BlockState;

/** A hand-built set for close-up checks on a superflat world: street, house, pool, garden and samples of materials. */
final class Stage {
	/** Height of the first air block on the superflat ground. */
	static final int FLOOR = -60;

	private Stage() {
	}

	static void build(ServerLevel level) {
		RandomSource random = RandomSource.create(42L);
		// Street with shallow dips.
		fill(level, -3, FLOOR - 1, -24, 3, FLOOR - 1, 24, Blocks.STONE_BRICKS.defaultBlockState());
		fill(level, -1, FLOOR - 1, -6, 1, FLOOR - 1, -3, Blocks.AIR.defaultBlockState());
		fill(level, -1, FLOOR - 2, -6, 1, FLOOR - 2, -3, Blocks.STONE_BRICKS.defaultBlockState());
		fill(level, -8, FLOOR - 1, -24, -4, FLOOR - 1, 24, Blocks.DIRT_PATH.defaultBlockState());

		// House with a roof that hangs over, and windows on all sides.
		fill(level, 6, FLOOR, 0, 13, FLOOR + 3, 7, Blocks.OAK_PLANKS.defaultBlockState());
		fill(level, 7, FLOOR, 1, 12, FLOOR + 3, 6, Blocks.AIR.defaultBlockState());
		fill(level, 7, FLOOR - 1, 1, 12, FLOOR - 1, 6, Blocks.SPRUCE_PLANKS.defaultBlockState());
		fill(level, 5, FLOOR + 4, -1, 14, FLOOR + 4, 8, Blocks.DARK_OAK_PLANKS.defaultBlockState());
		BlockState pane = Blocks.GLASS_PANE.defaultBlockState();
		BlockState alongZ = pane.setValue(CrossCollisionBlock.NORTH, true).setValue(CrossCollisionBlock.SOUTH, true);
		fill(level, 6, FLOOR + 1, 3, 6, FLOOR + 2, 5, alongZ);
		fill(level, 6, FLOOR, 1, 6, FLOOR + 1, 1, Blocks.AIR.defaultBlockState());
		level.setBlock(new BlockPos(9, FLOOR + 3, 3), Blocks.GLOWSTONE.defaultBlockState(), Block.UPDATE_ALL);
		level.setBlock(new BlockPos(4, FLOOR, -8), Blocks.OAK_FENCE.defaultBlockState(), Block.UPDATE_ALL);
		level.setBlock(new BlockPos(4, FLOOR + 1, -8), Blocks.LANTERN.defaultBlockState(), Block.UPDATE_ALL);

		// Pool.
		fill(level, -18, FLOOR - 1, 2, -11, FLOOR - 1, 12, Blocks.WATER.defaultBlockState());
		fill(level, -18, FLOOR - 2, 2, -11, FLOOR - 2, 12, Blocks.SAND.defaultBlockState());

		// Material samples.
		Block[] samples = {Blocks.DIRT, Blocks.SAND, Blocks.GRAVEL, Blocks.SMOOTH_STONE, Blocks.IRON_BLOCK, Blocks.MUD, Blocks.WHITE_WOOL, Blocks.GLASS};
		for (int i = 0; i < samples.length; i++) {
			fill(level, 6 + i % 4 * 3, FLOOR - 1, -18 + i / 4 * 3, 8 + i % 4 * 3, FLOOR - 1, -16 + i / 4 * 3, samples[i].defaultBlockState());
		}

		// Garden.
		for (int x = -20; x <= -9; x++) {
			for (int z = -20; z <= -4; z++) {
				BlockPos pos = new BlockPos(x, FLOOR, z);
				if (x >= -13) {
					level.setBlock(pos.below(), Blocks.FARMLAND.defaultBlockState(), Block.UPDATE_ALL);
					level.setBlock(pos, Blocks.WHEAT.defaultBlockState().setValue(CropBlock.AGE, 7), Block.UPDATE_ALL);
				} else if (random.nextFloat() < 0.75F) {
					level.setBlock(pos, (random.nextFloat() < 0.8F ? Blocks.SHORT_GRASS : random.nextBoolean() ? Blocks.POPPY : Blocks.OXEYE_DAISY).defaultBlockState(),
							Block.UPDATE_ALL);
				}
			}
		}

		tree(level, -10, 16, random);
		tree(level, 8, 16, random);
		tree(level, -22, -10, random);
	}

	private static void tree(ServerLevel level, int x, int z, RandomSource random) {
		int height = 5 + random.nextInt(2);
		BlockState leaves = Blocks.OAK_LEAVES.defaultBlockState().setValue(LeavesBlock.PERSISTENT, true);
		for (int y = height - 2; y <= height + 1; y++) {
			int radius = y >= height ? 1 : 3;
			for (int dx = -radius; dx <= radius; dx++) {
				for (int dz = -radius; dz <= radius; dz++) {
					if (Math.abs(dx) + Math.abs(dz) < radius * 2) {
						level.setBlock(new BlockPos(x + dx, FLOOR + y, z + dz), leaves, Block.UPDATE_ALL);
					}
				}
			}
		}

		for (int y = 0; y < height; y++) {
			level.setBlock(new BlockPos(x, FLOOR, z).relative(Direction.UP, y), Blocks.OAK_LOG.defaultBlockState(), Block.UPDATE_ALL);
		}
	}

	private static void fill(ServerLevel level, int x0, int y0, int z0, int x1, int y1, int z1, BlockState state) {
		for (BlockPos pos : BlockPos.betweenClosed(x0, y0, z0, x1, y1, z1)) {
			level.setBlock(pos, state, Block.UPDATE_ALL);
		}
	}
}
