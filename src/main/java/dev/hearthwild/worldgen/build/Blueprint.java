package dev.hearthwild.worldgen.build;

import java.util.ArrayList;
import java.util.BitSet;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.function.Consumer;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.FenceBlock;
import net.minecraft.world.level.block.IronBarsBlock;
import net.minecraft.world.level.block.StairBlock;
import net.minecraft.world.level.block.WallBlock;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.state.BlockState;

/**
 * A complete building held in memory. Structures are drawn here once and then copied into the world chunk by chunk,
 * so rooms, decay and overgrowth can be worked out with full knowledge of the whole building.
 */
public final class Blueprint {
	/** Block entity set-up, run when the block reaches the world. */
	public record Fitting(int x, int y, int z, Consumer<BlockEntity> setup) {
	}

	public record Resident(String type, double x, double y, double z, boolean settled) {
	}

	/** A column that needs support beneath it until it meets solid ground. */
	public record Footing(int x, int y, int z, BlockState state) {
	}

	private static final BlockState AIR = Blocks.AIR.defaultBlockState();

	public final int x0;
	public final int y0;
	public final int z0;
	public final int w;
	public final int h;
	public final int d;
	private final short[] cells;
	private final List<BlockState> palette = new ArrayList<>();
	private final IdentityHashMap<BlockState, Short> index = new IdentityHashMap<>();
	private final BitSet reserved = new BitSet();
	private final BitSet kept = new BitSet();
	/** World height of the first block above the lot. */
	int ground;
	final List<Fitting> fittings = new ArrayList<>();
	final List<Resident> residents = new ArrayList<>();
	final List<Footing> footings = new ArrayList<>();
	final List<Room> rooms = new ArrayList<>();

	/** Furnished rooms, for tests and tools. */
	public List<Room> rooms() {
		return List.copyOf(rooms);
	}

	public Blueprint(int x0, int y0, int z0, int x1, int y1, int z1) {
		this.x0 = x0;
		this.y0 = y0;
		this.z0 = z0;
		this.w = x1 - x0 + 1;
		this.h = y1 - y0 + 1;
		this.d = z1 - z0 + 1;
		this.cells = new short[w * h * d];
		palette.add(null);
	}

	public boolean inside(int x, int y, int z) {
		return x >= x0 && y >= y0 && z >= z0 && x < x0 + w && y < y0 + h && z < z0 + d;
	}

	private int at(int x, int y, int z) {
		return ((x - x0) * d + z - z0) * h + y - y0;
	}

	/** The planned block, or null where the world is left as it is. */
	public BlockState get(int x, int y, int z) {
		return inside(x, y, z) ? palette.get(cells[at(x, y, z)]) : null;
	}

	public void set(int x, int y, int z, BlockState s) {
		if (!inside(x, y, z)) {
			return;
		}
		if (s == null) {
			cells[at(x, y, z)] = 0;
			return;
		}
		Short i = index.get(s);
		if (i == null) {
			i = (short) palette.size();
			palette.add(s);
			index.put(s, i);
		}
		cells[at(x, y, z)] = i;
	}

	public boolean isAir(int x, int y, int z) {
		return get(x, y, z) == AIR;
	}

	/** Air inside the plan, or untouched space. */
	public boolean open(int x, int y, int z) {
		BlockState s = get(x, y, z);
		return s == null ? inside(x, y, z) : s == AIR;
	}

	public boolean solid(int x, int y, int z) {
		BlockState s = get(x, y, z);
		return s != null && s.isSolidRender();
	}

	void reserve(int x, int y, int z) {
		if (inside(x, y, z)) {
			reserved.set(at(x, y, z));
		}
	}

	/** Marks a stairwell: ruin may surround it but never fill or remove it. */
	void keep(int x, int z) {
		if (inside(x, y0, z)) {
			kept.set((x - x0) * d + z - z0);
		}
	}

	boolean isKept(int x, int z) {
		return inside(x, y0, z) && kept.get((x - x0) * d + z - z0);
	}

	boolean isReserved(int x, int y, int z) {
		return inside(x, y, z) && reserved.get(at(x, y, z));
	}

	/** True for blocks whose shape depends on their neighbours and is settled once the chunk is complete. */
	static boolean joins(BlockState s) {
		Block b = s.getBlock();
		return b instanceof FenceBlock || b instanceof IronBarsBlock || b instanceof WallBlock || b instanceof StairBlock || b instanceof dev.hearthwild.block.ConnectedBlock || b instanceof dev.hearthwild.block.RailingBlock;
	}
}
