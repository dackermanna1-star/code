package dev.hearthwild.worldgen.build;

import java.util.ArrayDeque;
import java.util.BitSet;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.level.EmptyBlockGetter;
import net.minecraft.world.level.block.DoorBlock;
import net.minecraft.world.level.block.FenceGateBlock;
import net.minecraft.world.level.block.LadderBlock;
import net.minecraft.world.level.block.TrapDoorBlock;
import net.minecraft.world.level.block.state.BlockState;

/** Finds every place a player can walk, jump or climb to when entering a building from the edge of its lot. */
final class Walker {
	private final Blueprint p;
	private final BitSet seen = new BitSet();
	private final ArrayDeque<int[]> queue = new ArrayDeque<>();

	Walker(Blueprint p) {
		this.p = p;
		for (int x = p.x0; x < p.x0 + p.w; x++) {
			visit(x, p.ground, p.z0);
			visit(x, p.ground, p.z0 + p.d - 1);
		}
		for (int z = p.z0; z < p.z0 + p.d; z++) {
			visit(p.x0, p.ground, z);
			visit(p.x0 + p.w - 1, p.ground, z);
		}
		while (!queue.isEmpty()) {
			int[] c = queue.poll();
			int x = c[0], y = c[1], z = c[2];
			if (climb(x, y, z) || climb(x, y - 1, z)) {
				if (pass(x, y + 1, z) && pass(x, y + 2, z)) {
					visit(x, y + 1, z);
				}
				if (pass(x, y - 1, z)) {
					visit(x, y - 1, z);
				}
			}
			for (Direction f : Direction.Plane.HORIZONTAL) {
				int nx = x + f.getStepX(), nz = z + f.getStepZ();
				if (pass(x, y + 2, z) && stand(nx, y + 1, nz)) {
					visit(nx, y + 1, nz);
				}
				if (pass(nx, y + 1, nz)) {
					for (int k = 0; k <= 3 && pass(nx, y - k, nz); k++) {
						if (stand(nx, y - k, nz)) {
							visit(nx, y - k, nz);
							break;
						}
					}
				}
			}
		}
	}

	private void visit(int x, int y, int z) {
		if (p.inside(x, y, z)) {
			int i = ((x - p.x0) * p.d + z - p.z0) * p.h + y - p.y0;
			if (!seen.get(i)) {
				seen.set(i);
				queue.add(new int[] {x, y, z});
			}
		}
	}

	boolean reached(int x, int y, int z) {
		return p.inside(x, y, z) && seen.get(((x - p.x0) * p.d + z - p.z0) * p.h + y - p.y0);
	}

	boolean reached(Room r) {
		Draft d = r.d;
		for (int x = r.x0; x <= r.x1; x++) {
			for (int z = r.z0; z <= r.z1; z++) {
				for (int y = r.y; y < r.y + 3; y++) {
					if (reached(d.wx(x, z), d.wy(y), d.wz(x, z))) {
						return true;
					}
				}
			}
		}
		return false;
	}

	private boolean climb(int x, int y, int z) {
		BlockState s = p.get(x, y, z);
		if (s != null && s.getBlock() instanceof TrapDoorBlock) {
			// An open hatch continues the ladder below it only when both face the same way.
			BlockState below = p.get(x, y - 1, z);
			return below != null && below.getBlock() instanceof LadderBlock && Draft.facingOf(below) == Draft.facingOf(s);
		}
		return s != null && s.getBlock() instanceof LadderBlock;
	}

	private boolean pass(int x, int y, int z) {
		if (!p.inside(x, y, z)) {
			return false;
		}
		BlockState s = p.get(x, y, z);
		if (s == null) {
			return y >= p.ground;
		}
		return s.getBlock() instanceof DoorBlock || s.getBlock() instanceof FenceGateBlock || s.getBlock() instanceof TrapDoorBlock || s.getBlock() instanceof LadderBlock
			|| s.getCollisionShape(EmptyBlockGetter.INSTANCE, BlockPos.ZERO).max(Direction.Axis.Y) <= 0.5;
	}

	private boolean stand(int x, int y, int z) {
		return pass(x, y, z) && pass(x, y + 1, z) && (!pass(x, y - 1, z) || climb(x, y, z) || climb(x, y - 1, z) || p.inside(x, y - 1, z) && p.get(x, y - 1, z) != null && p.get(x, y - 1, z).getBlock() instanceof TrapDoorBlock);
	}
}
