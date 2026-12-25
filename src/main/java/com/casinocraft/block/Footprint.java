package com.casinocraft.block;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.phys.Vec3;

/**
 * Size of a multi-block machine and the conversions between its parts, the world and "machine space".
 *
 * <p>Machine space is measured in model pixels (16 per block): {@code u} runs from left to right as seen by a player in
 * front of the machine, {@code v} is height and {@code w} is the distance from the front. Part 0, the main block that
 * owns the block entity, sits at the bottom front left corner.
 *
 * @param anchorU column of the part that is placed on the clicked block
 */
public record Footprint(int width, int height, int depth, int anchorU) {
	/** A point in machine space. */
	public record Point(double u, double v, double w) {
		public boolean inside(double u0, double v0, double u1, double v1) {
			return this.u >= u0 && this.u <= u1 && this.v >= v0 && this.v <= v1;
		}
	}

	public int parts() {
		return this.width * this.height * this.depth;
	}

	public int column(int part) {
		return part % this.width;
	}

	public int row(int part) {
		return part / this.width % this.height;
	}

	public int layer(int part) {
		return part / (this.width * this.height);
	}

	/** Direction that a player in front of the machine perceives as right. */
	public static Direction right(Direction facing) {
		return facing.getCounterClockWise();
	}

	public BlockPos partPos(BlockPos main, Direction facing, int part) {
		return main.relative(right(facing), this.column(part)).above(this.row(part)).relative(facing.getOpposite(), this.layer(part));
	}

	public BlockPos mainPos(BlockPos pos, Direction facing, int part) {
		return pos.relative(right(facing), -this.column(part)).below(this.row(part)).relative(facing, this.layer(part));
	}

	/** Part located at {@code pos}, or -1 if the machine does not extend there. */
	public int partAt(BlockPos main, Direction facing, BlockPos pos) {
		Direction right = right(facing);
		int dx = pos.getX() - main.getX();
		int dz = pos.getZ() - main.getZ();
		int column = dx * right.getStepX() + dz * right.getStepZ();
		int row = pos.getY() - main.getY();
		int layer = -(dx * facing.getStepX() + dz * facing.getStepZ());
		if (column < 0 || column >= this.width || row < 0 || row >= this.height || layer < 0 || layer >= this.depth) {
			return -1;
		}
		return column + this.width * (row + this.height * layer);
	}

	public static Vec3 toWorld(BlockPos main, Direction facing, double u, double v, double w) {
		Direction right = right(facing);
		double across = u / 16 - 0.5;
		double forward = 0.5 - w / 16;
		return new Vec3(
			main.getX() + 0.5 + right.getStepX() * across + facing.getStepX() * forward,
			main.getY() + v / 16,
			main.getZ() + 0.5 + right.getStepZ() * across + facing.getStepZ() * forward
		);
	}

	public static Point toMachine(BlockPos main, Direction facing, Vec3 position) {
		Direction right = right(facing);
		double dx = position.x - main.getX() - 0.5;
		double dz = position.z - main.getZ() - 0.5;
		return new Point(
			(dx * right.getStepX() + dz * right.getStepZ() + 0.5) * 16,
			(position.y - main.getY()) * 16,
			(0.5 - dx * facing.getStepX() - dz * facing.getStepZ()) * 16
		);
	}
}
