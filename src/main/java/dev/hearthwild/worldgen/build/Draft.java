package dev.hearthwild.worldgen.build;

import dev.hearthwild.Hearthwild;
import dev.hearthwild.block.HwBlocks;
import dev.hearthwild.landscape.Rng;
import java.util.List;
import java.util.function.Consumer;
import net.minecraft.core.Direction;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.network.Filterable;
import net.minecraft.core.component.DataComponents;
import net.minecraft.world.RandomizableContainer;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.component.WrittenBookContent;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.DoorBlock;
import net.minecraft.world.level.block.HorizontalDirectionalBlock;
import net.minecraft.world.level.block.Rotation;
import net.minecraft.world.level.block.StairBlock;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.entity.LecternBlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.level.block.state.properties.DoorHingeSide;
import net.minecraft.world.level.block.state.properties.DoubleBlockHalf;
import net.minecraft.world.level.block.state.properties.Half;

/**
 * Drawing surface with its own coordinate frame. In local coordinates x runs along the frontage, z runs from the
 * front (0, local north) to the back, and y = 0 is the first block above the ground. Frames nest and rotate.
 */
public final class Draft {
	public static final Direction N = Direction.NORTH, E = Direction.EAST, S = Direction.SOUTH, W = Direction.WEST;
	public static final Direction[] SIDES = {N, E, S, W};
	static final BlockState AIR = Blocks.AIR.defaultBlockState();

	public final Blueprint plan;
	public final Rng rng;
	/** Size of this frame. */
	public final int w;
	public final int d;
	private final int ox, oy, oz;
	private final int ax, az, bx, bz;
	private final int turn;

	private Draft(Blueprint plan, Rng rng, int w, int d, int ox, int oy, int oz, int ax, int az, int bx, int bz, int turn) {
		this.plan = plan;
		this.rng = rng;
		this.w = w;
		this.d = d;
		this.ox = ox;
		this.oy = oy;
		this.oz = oz;
		this.ax = ax;
		this.az = az;
		this.bx = bx;
		this.bz = bz;
		this.turn = turn;
	}

	/** Root frame for a lot whose front looks towards {@code facing} (0 north, clockwise). */
	static Draft root(Blueprint plan, Rng rng, int x0, int z0, int x1, int z1, int y, int facing) {
		int sx = x1 - x0 + 1, sz = z1 - z0 + 1;
		return new Draft(plan, rng, sx, sz, x0, y, z0, 1, 0, 0, 1, 0).sub(0, 0, 0, (facing & 1) == 0 ? sx : sz, (facing & 1) == 0 ? sz : sx, facing);
	}

	/** A child frame of local size {@code w} by {@code d} whose rotated footprint has its low corner at (x, z). */
	public Draft sub(int x, int y, int z, int w, int d, int turns) {
		int t = turns & 3;
		int lx = x + (t == 1 ? d - 1 : t == 2 ? w - 1 : 0);
		int lz = z + (t == 2 ? d - 1 : t == 3 ? w - 1 : 0);
		int[] a = {1, 0, -1, 0};
		int[] b = {0, 1, 0, -1};
		// Local unit x (a[t], b[t]) and unit z (-b[t], a[t]) of the child, expressed in this frame.
		int cax = a[t], caz = b[t], cbx = -b[t], cbz = a[t];
		return new Draft(plan, rng, w, d, wx(lx, lz), oy + y, wz(lx, lz),
			ax * cax + bx * caz, az * cax + bz * caz, ax * cbx + bx * cbz, az * cbx + bz * cbz, turn + t & 3);
	}

	public Draft up(int y) {
		return new Draft(plan, rng, w, d, ox, oy + y, oz, ax, az, bx, bz, turn);
	}

	public int wx(int x, int z) {
		return ox + ax * x + bx * z;
	}

	public int wz(int x, int z) {
		return oz + az * x + bz * z;
	}

	public int wy(int y) {
		return oy + y;
	}

	public static BlockState s(String id) {
		try {
			return HwBlocks.state(id);
		} catch (RuntimeException e) {
			Problems.report(id, e);
			return Blocks.STONE.defaultBlockState();
		}
	}

	/** Collects bad block names so that a typo is found by the tests instead of crashing a world. */
	public static final class Problems {
		private static final java.util.Set<String> SEEN = java.util.concurrent.ConcurrentHashMap.newKeySet();

		private Problems() {
		}

		static void report(String id, RuntimeException e) {
			if (SEEN.add(id)) {
				Hearthwild.LOG.error("Unknown block '{}' in a building: {}", id, e.toString());
			}
		}

		public static java.util.Set<String> seen() {
			return SEEN;
		}
	}

	// ------------------------------------------------------------------ reading

	public BlockState get(int x, int y, int z) {
		return plan.get(wx(x, z), oy + y, wz(x, z));
	}

	public boolean air(int x, int y, int z) {
		return plan.isAir(wx(x, z), oy + y, wz(x, z));
	}

	public boolean open(int x, int y, int z) {
		return plan.open(wx(x, z), oy + y, wz(x, z));
	}

	public boolean solid(int x, int y, int z) {
		return plan.solid(wx(x, z), oy + y, wz(x, z));
	}

	/** Clear floor space where furniture may stand without blocking a door or passage. */
	public boolean free(int x, int y, int z) {
		return air(x, y, z) && !plan.isReserved(wx(x, z), oy + y, wz(x, z));
	}

	public void reserve(int x, int y, int z) {
		plan.reserve(wx(x, z), oy + y, wz(x, z));
	}

	// ------------------------------------------------------------------ blocks

	private BlockState turned(BlockState s) {
		return turn == 0 ? s : s.rotate(Rotation.values()[turn]);
	}

	public void set(int x, int y, int z, BlockState s) {
		plan.set(wx(x, z), oy + y, wz(x, z), turned(s));
	}

	/** A single block, or a blend such as {@code "red_bricks*5|weathered_bricks"}. */
	public void set(int x, int y, int z, String id) {
		if (id.indexOf('|') >= 0 || id.indexOf('*') >= 0) {
			set(x, y, z, mat(id));
		} else {
			set(x, y, z, s(id));
		}
	}

	public void set(int x, int y, int z, Mat m) {
		int a = wx(x, z), b = oy + y, c = wz(x, z);
		plan.set(a, b, c, turned(m.at(a, b, c)));
	}

	/** Places only into free air. */
	public boolean put(int x, int y, int z, BlockState s) {
		if (!free(x, y, z)) {
			return false;
		}
		set(x, y, z, s);
		return true;
	}

	public boolean put(int x, int y, int z, String id) {
		return put(x, y, z, s(id));
	}

	public static BlockState face(String id, Direction facing) {
		BlockState s = s(id);
		return s.hasProperty(BlockStateProperties.HORIZONTAL_FACING) ? s.setValue(BlockStateProperties.HORIZONTAL_FACING, facing)
			: s.hasProperty(BlockStateProperties.FACING) ? s.setValue(BlockStateProperties.FACING, facing) : s;
	}

	public boolean put(int x, int y, int z, String id, Direction facing) {
		return put(x, y, z, face(id, facing));
	}

	public void set(int x, int y, int z, String id, Direction facing) {
		set(x, y, z, face(id, facing));
	}

	/** Leaves the world as it is. */
	public void skip(int x, int y, int z) {
		plan.set(wx(x, z), oy + y, wz(x, z), null);
	}

	public void fill(int x0, int y0, int z0, int x1, int y1, int z1, Mat m) {
		for (int x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
			for (int z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) {
				for (int y = y0; y <= y1; y++) {
					set(x, y, z, m);
				}
			}
		}
	}

	public void fill(int x0, int y0, int z0, int x1, int y1, int z1, String m) {
		fill(x0, y0, z0, x1, y1, z1, mat(m));
	}

	public static Mat mat(String spec) {
		try {
			return Mat.of(spec);
		} catch (RuntimeException e) {
			Problems.report(spec, e);
			return Mat.of(Blocks.STONE.defaultBlockState());
		}
	}

	public void clear(int x0, int y0, int z0, int x1, int y1, int z1) {
		fill(x0, y0, z0, x1, y1, z1, Mat.of(AIR));
	}

	/** The four sides of a rectangle. */
	public void walls(int x0, int y0, int z0, int x1, int y1, int z1, Mat m) {
		fill(x0, y0, z0, x1, y1, z0, m);
		fill(x0, y0, z1, x1, y1, z1, m);
		fill(x0, y0, z0, x0, y1, z1, m);
		fill(x1, y0, z0, x1, y1, z1, m);
	}

	public void walls(int x0, int y0, int z0, int x1, int y1, int z1, String m) {
		walls(x0, y0, z0, x1, y1, z1, mat(m));
	}

	public void foot(int x0, int z0, int x1, int z1, String m) {
		foot(x0, z0, x1, z1, -1, m);
	}

	/** Carries the given columns down to solid ground, starting at local height {@code y}. */
	public void foot(int x0, int z0, int x1, int z1, int y, String m) {
		Mat q = mat(m);
		for (int x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
			for (int z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) {
				int a = wx(x, z), c = wz(x, z);
				plan.footings.add(new Blueprint.Footing(a, oy + y, c, q.at(a, oy + y, c)));
			}
		}
	}

	// ------------------------------------------------------------------ openings and circulation

	private void passage(int x, int y, int z, Direction through) {
		for (int k = -2; k <= 2; k++) {
			reserve(x + through.getStepX() * k, y, z + through.getStepZ() * k);
			reserve(x + through.getStepX() * k, y + 1, z + through.getStepZ() * k);
		}
	}

	/** A door leaf that looks towards {@code facing}; the space on both sides is kept clear. */
	public void door(int x, int y, int z, String id, Direction facing, boolean open, boolean right) {
		BlockState s = s(id);
		if (s.getBlock() instanceof DoorBlock) {
			// A door's FACING points away from the side its closed leaf sits on.
			s = s.setValue(DoorBlock.FACING, facing.getOpposite()).setValue(DoorBlock.OPEN, open).setValue(DoorBlock.HINGE, right ? DoorHingeSide.RIGHT : DoorHingeSide.LEFT);
			set(x, y, z, s);
			set(x, y + 1, z, s.setValue(DoorBlock.HALF, DoubleBlockHalf.UPPER));
		}
		passage(x, y, z, facing);
	}

	public void door(int x, int y, int z, String id, Direction facing) {
		door(x, y, z, id, facing, false, false);
	}

	/** An open doorway, optionally with its door hanging open or missing altogether. */
	public void worn(int x, int y, int z, String id, Direction facing) {
		double u = rng.unit();
		if (u < 0.3) {
			gap(x, y, z, facing);
		} else {
			door(x, y, z, id, facing, u > 0.45, rng.chance(0.5));
		}
	}

	public void gap(int x, int y, int z, Direction through) {
		set(x, y, z, AIR);
		set(x, y + 1, z, AIR);
		passage(x, y, z, through);
	}

	public static BlockState stair(String id, Direction up) {
		return s(id).setValue(StairBlock.FACING, up);
	}

	public static BlockState stairTop(String id, Direction up) {
		return stair(id, up).setValue(StairBlock.HALF, Half.TOP);
	}

	/** A straight flight rising {@code n} blocks towards {@code up}, {@code wide} blocks across to the right of x, z. */
	public void flight(int x, int y, int z, Direction up, int n, int wide, String stairs, String under) {
		Direction side = up.getClockWise();
		for (int k = 0; k < wide; k++) {
			for (int i = 0; i < n; i++) {
				int px = x + up.getStepX() * i + side.getStepX() * k, pz = z + up.getStepZ() * i + side.getStepZ() * k;
				set(px, y + i, pz, stair(stairs, up));
				if (under != null && i > 0) {
					set(px, y + i - 1, pz, stairTop(under, up.getOpposite()));
				}
				plan.keep(wx(px, pz), wz(px, pz));
				for (int h = 1; h <= 3; h++) {
					set(px, y + i + h, pz, AIR);
					reserve(px, y + i + h, pz);
				}
			}
			for (int h = 0; h < 2; h++) {
				// Stairs that start against a wall are entered from the side.
				reserve(x + side.getStepX() * (k + 1), y + h, z + side.getStepZ() * (k + 1));
				reserve(x + side.getStepX() * (k - 1), y + h, z + side.getStepZ() * (k - 1));
			}
			for (int i = 1; i <= 2; i++) {
				for (int h = 0; h < 2; h++) {
					reserve(x - up.getStepX() * i + side.getStepX() * k, y + h, z - up.getStepZ() * i + side.getStepZ() * k);
					reserve(x + up.getStepX() * (n - 1 + i) + side.getStepX() * k, y + n + h, z + up.getStepZ() * (n - 1 + i) + side.getStepZ() * k);
				}
			}
		}
	}

	// ------------------------------------------------------------------ furniture

	/** Something that hangs on a wall and looks towards {@code facing}. Needs a wall behind it. */
	public boolean mount(int x, int y, int z, String id, Direction facing) {
		if (!free(x, y, z) || !solid(x - facing.getStepX(), y, z - facing.getStepZ())) {
			return false;
		}
		set(x, y, z, id, facing);
		return true;
	}

	/** Something hanging from a ceiling. */
	public boolean hang(int x, int y, int z, String id) {
		return hang(x, y, z, s(id));
	}

	public boolean hang(int x, int y, int z, BlockState s) {
		if (!air(x, y, z) || !solid(x, y + 1, z)) {
			return false;
		}
		set(x, y, z, s);
		return true;
	}

	/** Two-part furniture. */
	public boolean tall(int x, int y, int z, String low, String high, Direction facing) {
		if (free(x, y, z) && free(x, y + 1, z)) {
			set(x, y, z, low, facing);
			set(x, y + 1, z, high, facing);
			return true;
		}
		return false;
	}

	/** A bed with its headboard at x, z and its foot one block towards {@code facing}. */
	public boolean bed(int x, int y, int z, String kind, Direction facing) {
		int fx = x + facing.getStepX(), fz = z + facing.getStepZ();
		if (!free(x, y, z) || !free(fx, y, fz)) {
			return false;
		}
		if (kind.endsWith("_bed") && HwBlocks.has(kind + "_head")) {
			set(x, y, z, kind + "_head", facing);
			set(fx, y, fz, kind + "_foot", facing);
		} else {
			// Vanilla beds face from foot to head.
			BlockState b = face(kind, facing.getOpposite());
			set(x, y, z, b.setValue(BlockStateProperties.BED_PART, net.minecraft.world.level.block.state.properties.BedPart.HEAD));
			set(fx, y, fz, b);
		}
		return true;
	}

	public void fit(int x, int y, int z, Consumer<BlockEntity> setup) {
		plan.fittings.add(new Blueprint.Fitting(wx(x, z), oy + y, wz(x, z), setup));
	}

	public boolean loot(int x, int y, int z, String id, Direction facing, String table) {
		if (!free(x, y, z)) {
			return false;
		}
		set(x, y, z, id, facing);
		loot(x, y, z, table);
		return true;
	}

	/** Gives the container at a position random contents. */
	public void loot(int x, int y, int z, String table) {
		long seed = rng.next();
		ResourceKey<net.minecraft.world.level.storage.loot.LootTable> key = ResourceKey.create(Registries.LOOT_TABLE, Hearthwild.id("chests/" + table));
		fit(x, y, z, be -> {
			if (be instanceof RandomizableContainer box) {
				box.setLootTable(key, seed);
			}
		});
	}

	/** An open book on a lectern, at the given place or the nearest free one within a few steps. */
	public boolean journal(int x, int y, int z, Direction facing, Journal book) {
		for (int r = 0; r <= 4; r++) {
			for (int dx = -r; dx <= r; dx++) {
				for (int dz = -r; dz <= r; dz++) {
					if (Math.max(Math.abs(dx), Math.abs(dz)) == r && free(x + dx, y, z + dz) && solid(x + dx, y - 1, z + dz) && (r == 0 || room(x + dx, y, z + dz) == room(x, y, z))) {
						lectern(x + dx, y, z + dz, facing, book);
						return true;
					}
				}
			}
		}
		return false;
	}

	private void lectern(int x, int y, int z, Direction facing, Journal book) {
		set(x, y, z, face("lectern", facing).setValue(BlockStateProperties.HAS_BOOK, true));
		fit(x, y, z, be -> {
			if (be instanceof LecternBlockEntity lectern) {
				ItemStack stack = new ItemStack(Items.WRITTEN_BOOK);
				List<Filterable<Component>> pages = book.pages().stream().map(p -> Filterable.passThrough((Component) Component.literal(p))).toList();
				stack.set(DataComponents.WRITTEN_BOOK_CONTENT, new WrittenBookContent(Filterable.passThrough(book.title()), book.author(), 1, pages, true));
				lectern.setBook(stack);
			}
		});
	}

	public void resident(int x, int y, int z, String type, boolean settled) {
		plan.residents.add(new Blueprint.Resident(type, wx(x, z) + 0.5, oy + y, wz(x, z) + 0.5, settled));
	}

	public Room room(String use, int x0, int z0, int x1, int z1, int y, int h) {
		Room r = new Room(this, use, x0, z0, x1, z1, y, h);
		plan.rooms.add(r);
		return r;
	}

	/** Whether a cell lies inside a furnished room. */
	boolean room(int x, int y, int z) {
		int a = wx(x, z), b = oy + y, c = wz(x, z);
		for (Room r : plan.rooms) {
			if (r.contains(a, b, c)) {
				return true;
			}
		}
		return false;
	}

	/** Chance per column hash, stable across frames. */
	public boolean dice(double p) {
		return rng.chance(p);
	}

	Direction out(Direction local) {
		return Rotation.values()[turn].rotate(local);
	}

	static Direction facingOf(BlockState s) {
		return s.getValue(HorizontalDirectionalBlock.FACING);
	}

	static boolean is(BlockState s, Block b) {
		return s != null && s.is(b);
	}
}
