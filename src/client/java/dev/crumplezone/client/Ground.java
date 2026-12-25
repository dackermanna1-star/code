package dev.crumplezone.client;

import dev.crumplezone.block.RampBlock;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.shapes.VoxelShape;

/** Finds the visible surface under a point, for laying shadows and tyre marks on. */
final class Ground {
	static final double NONE = Double.NEGATIVE_INFINITY;

	private Ground() {
	}

	/** Height of the first surface at or below {@code y}, or {@link #NONE} within {@code depth} blocks. */
	static double below(Level level, double x, double y, double z, int depth) {
		BlockPos.MutableBlockPos pos = new BlockPos.MutableBlockPos();
		int bx = (int) Math.floor(x);
		int bz = (int) Math.floor(z);
		int by = (int) Math.floor(y);

		for (int i = 0; i <= depth; i++) {
			BlockState state = level.getBlockState(pos.set(bx, by - i, bz));

			if (state.isAir()) {
				continue;
			}

			double top = top(level, state, pos, x - bx, z - bz);

			if (top > 0 && by - i + top <= y + 0.01) {
				return by - i + top;
			}
		}

		return NONE;
	}

	private static double top(Level level, BlockState state, BlockPos pos, double fx, double fz) {
		if (state.getBlock() instanceof RampBlock) {
			double along = switch (state.getValue(RampBlock.FACING)) {
				case SOUTH -> fz;
				case NORTH -> 1 - fz;
				case EAST -> fx;
				default -> 1 - fx;
			};
			return (state.getValue(RampBlock.RISE) + along) / 4 + 0.02;
		}

		if (state.isCollisionShapeFullBlock(level, pos)) {
			return 1;
		}

		VoxelShape shape = state.getCollisionShape(level, pos);

		if (shape.isEmpty()) {
			// Snow a layer deep has no collision but still covers the ground.
			shape = state.getBlock() instanceof net.minecraft.world.level.block.SnowLayerBlock ? state.getShape(level, pos) : shape;

			if (shape.isEmpty()) {
				return 0;
			}
		}

		double top = 0;

		for (AABB box : shape.toAabbs()) {
			if (fx >= box.minX && fx <= box.maxX && fz >= box.minZ && fz <= box.maxZ) {
				top = Math.max(top, box.maxY);
			}
		}

		return top;
	}
}
