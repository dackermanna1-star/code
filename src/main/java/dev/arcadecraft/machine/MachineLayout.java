package dev.arcadecraft.machine;

import java.util.EnumMap;
import java.util.Map;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import net.minecraft.world.phys.shapes.Shapes;
import net.minecraft.world.phys.shapes.VoxelShape;

/**
 * Geometry of a multi-block machine.
 *
 * <p>All machine coordinates use <em>machine space</em>: x to the player's right, y up, z towards the
 * player, measured in model pixels from the back-left-bottom corner. Part 0 (the controller, which owns
 * the block entity) occupies that corner. A machine facing south needs no rotation.
 */
public final class MachineLayout {
	private final int width;
	private final int height;
	private final int depth;
	private final Map<Direction, VoxelShape[]> shapes = new EnumMap<>(Direction.class);

	/**
	 * @param boxes collision boxes as {x0, y0, z0, x1, y1, z1} in machine space pixels
	 */
	public MachineLayout(int width, int height, int depth, double[]... boxes) {
		this.width = width;
		this.height = height;
		this.depth = depth;
		for (Direction facing : Direction.Plane.HORIZONTAL) {
			VoxelShape[] parts = new VoxelShape[size()];
			for (int part = 0; part < parts.length; part++) {
				parts[part] = buildShape(part, facing, boxes);
			}
			shapes.put(facing, parts);
		}
	}

	private VoxelShape buildShape(int part, Direction facing, double[][] boxes) {
		VoxelShape shape = Shapes.empty();
		double ox = partX(part);
		double oy = partY(part);
		double oz = partZ(part);
		for (double[] box : boxes) {
			double x0 = Math.max(0, box[0] / 16 - ox);
			double y0 = Math.max(0, box[1] / 16 - oy);
			double z0 = Math.max(0, box[2] / 16 - oz);
			double x1 = Math.min(1, box[3] / 16 - ox);
			double y1 = Math.min(1, box[4] / 16 - oy);
			double z1 = Math.min(1, box[5] / 16 - oz);
			if (x0 < x1 && y0 < y1 && z0 < z1) {
				Vec3 a = rotate(x0 - 0.5, y0, z0 - 0.5, facing);
				Vec3 b = rotate(x1 - 0.5, y1, z1 - 0.5, facing);
				shape = Shapes.or(shape, Shapes.create(new AABB(a.x + 0.5, a.y, a.z + 0.5, b.x + 0.5, b.y, b.z + 0.5)));
			}
		}
		return shape.optimize();
	}

	/** Rotates a machine-space vector (south-facing) into world orientation. */
	public static Vec3 rotate(double x, double y, double z, Direction facing) {
		return switch (facing) {
			case WEST -> new Vec3(-z, y, x);
			case NORTH -> new Vec3(-x, y, -z);
			case EAST -> new Vec3(z, y, -x);
			default -> new Vec3(x, y, z);
		};
	}

	/** World position of a machine-space pixel coordinate. */
	public static Vec3 toWorld(BlockPos controller, Direction facing, double x, double y, double z) {
		Vec3 offset = rotate(x / 16 - 0.5, y / 16, z / 16 - 0.5, facing);
		return new Vec3(controller.getX() + 0.5 + offset.x, controller.getY() + offset.y, controller.getZ() + 0.5 + offset.z);
	}

	public int width() {
		return width;
	}

	public int height() {
		return height;
	}

	public int depth() {
		return depth;
	}

	public int size() {
		return width * height * depth;
	}

	public int part(int x, int y, int z) {
		return x + width * (y + height * z);
	}

	public int partX(int part) {
		return part % width;
	}

	public int partY(int part) {
		return part / width % height;
	}

	public int partZ(int part) {
		return part / (width * height);
	}

	/** The block of the front row that lands where the player clicked. */
	public int placementPart() {
		return part((width - 1) / 2, 0, depth - 1);
	}

	public BlockPos partPos(BlockPos controller, Direction facing, int part) {
		Vec3 offset = rotate(partX(part), partY(part), partZ(part), facing);
		return controller.offset((int) offset.x, (int) offset.y, (int) offset.z);
	}

	public BlockPos controllerPos(BlockPos pos, Direction facing, int part) {
		Vec3 offset = rotate(partX(part), partY(part), partZ(part), facing);
		return pos.offset(-(int) offset.x, -(int) offset.y, -(int) offset.z);
	}

	/** Part index of the neighbour in a world direction, or -1 when that side is outside the machine. */
	public int neighbour(int part, Direction facing, Direction side) {
		for (int other = 0; other < size(); other++) {
			int distance = Math.abs(partX(other) - partX(part)) + Math.abs(partY(other) - partY(part)) + Math.abs(partZ(other) - partZ(part));
			if (distance == 1) {
				Vec3 offset = rotate(partX(other) - partX(part), partY(other) - partY(part), partZ(other) - partZ(part), facing);
				if (offset.x == side.getStepX() && offset.y == side.getStepY() && offset.z == side.getStepZ()) {
					return other;
				}
			}
		}
		return -1;
	}

	public VoxelShape shape(Direction facing, int part) {
		return shapes.get(facing)[part];
	}

	/** World-space bounds of the whole machine, slightly inflated to include animated parts. */
	public AABB bounds(BlockPos controller, Direction facing) {
		return new AABB(toWorld(controller, facing, 0, 0, 0), toWorld(controller, facing, width * 16, height * 16, depth * 16)).inflate(0.6);
	}
}
