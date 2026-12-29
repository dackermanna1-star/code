package dev.hearthwild.worldgen.build;

import dev.hearthwild.landscape.Rng;
import java.util.HashSet;
import java.util.Set;
import net.minecraft.core.Direction;
import net.minecraft.world.level.block.RotatedPillarBlock;
import net.minecraft.world.level.block.TrapDoorBlock;
import net.minecraft.world.level.block.state.BlockState;

/** Dwellings. A house is a body of one or two storeys, optionally with a wing, porch, jetty and dormers. */
final class Houses {
	static final int STOREY = 4;

	final Draft d;
	final Style s;
	final Rng rng;
	/** Outer faces of the main body. */
	int x0, z0, x1, z1;
	private final Set<Long> openings = new HashSet<>();

	Houses(Draft d, Style s) {
		this.d = d;
		this.s = s;
		this.rng = d.rng;
	}

	private String wall(boolean upper) {
		String w = upper ? s.upper() : s.wall();
		return w != null ? w : s.frame() != null ? s.frame() + "_plain" : s.wall() != null ? s.wall() : s.base();
	}

	private boolean framed(boolean upper) {
		return s.frame() != null && (upper ? s.upper() : s.wall()) == null;
	}

	static BlockState beam(String post, Direction.Axis axis) {
		BlockState b = Draft.s(post);
		return b.hasProperty(RotatedPillarBlock.AXIS) ? b.setValue(RotatedPillarBlock.AXIS, axis) : b;
	}

	/** Decoration on the outside of a wall, over untouched ground or air. */
	static boolean hook(Draft d, int x, int y, int z, String id, Direction facing) {
		if (!d.open(x, y, z) || !d.solid(x - facing.getStepX(), y, z - facing.getStepZ())) {
			return false;
		}
		d.set(x, y, z, id, facing);
		return true;
	}

	// ------------------------------------------------------------------ shell

	/** One storey of outer walls. The top course, y + 3, is the beam that carries the next floor. */
	void storey(int ax, int az, int bx, int bz, int y, boolean upper) {
		side(ax, az, bx, az, y, Draft.N, upper);
		side(ax, bz, bx, bz, y, Draft.S, upper);
		side(ax, az, ax, bz, y, Draft.W, upper);
		side(bx, az, bx, bz, y, Draft.E, upper);
		for (int[] c : new int[][] {{ax, az}, {bx, az}, {ax, bz}, {bx, bz}}) {
			for (int h = 0; h < STOREY; h++) {
				if (framed(upper) || s.post().contains("log")) {
					d.set(c[0], y + h, c[1], beam(s.post(), Direction.Axis.Y));
				} else {
					d.set(c[0], y + h, c[1], Draft.mat(upper ? wall(true) : s.base()));
				}
			}
		}
	}

	private void side(int ax, int az, int bx, int bz, int y, Direction out, boolean upper) {
		boolean alongX = az == bz;
		int n = alongX ? bx - ax : bz - az;
		boolean frame = framed(upper);
		Mat m = Draft.mat(wall(upper));
		// Bays of four: a post, then three panels.
		int bays = Math.max(1, Math.round(n / 4F));
		int[] pattern = new int[bays];
		for (int i = 0; i < bays; i++) {
			pattern[i] = rng.below(3);
		}
		for (int i = 1; i < n; i++) {
			int x = alongX ? ax + i : ax, z = alongX ? az : az + i;
			int bay = Math.min(bays - 1, i * bays / n);
			int from = Math.round((float) bay * n / bays), to = Math.round((float) (bay + 1) * n / bays);
			boolean post = i == from && bay > 0;
			for (int h = 0; h < 3; h++) {
				if (!upper && y == 0 && h == 0 && s.wall() == null) {
					d.set(x, y, z, Draft.mat(s.base()));
				} else if (frame) {
					String part = post ? "_post" : i == from + 1 ? pattern[bay] == 1 ? "_left" : "_plain" : i == to - 1 ? pattern[bay] == 1 ? "_right" : "_plain" : pattern[bay] == 2 && h == 0 ? "_cross" : "_plain";
					d.set(x, y + h, z, s.frame() + part);
				} else {
					d.set(x, y + h, z, m);
				}
			}
			if (frame || s.post().contains("beam") || s.post().contains("log")) {
				d.set(x, y + 3, z, beam(s.post(), alongX ? Direction.Axis.X : Direction.Axis.Z));
			} else {
				d.set(x, y + 3, z, m);
			}
			// A window in the middle of each bay.
			int width = to - from;
			boolean middle = width >= 5 ? i == from + width / 2 || i == from + width / 2 + 1 : i == from + (width + 1) / 2;
			if (middle && !post && rng.chance(0.86) && !openings.contains(key(x, y, z))) {
				d.set(x, y + 1, z, s.window());
				if (upper || width >= 5 || s.flat()) {
					if (!s.flat() && upper) {
						d.set(x, y + 2, z, m(upper));
					}
				}
				windows.add(new int[] {x, y + 1, z, out.get2DDataValue()});
			}
		}
	}

	private final java.util.List<int[]> windows = new java.util.ArrayList<>();

	private Mat m(boolean upper) {
		return Draft.mat(framed(upper) ? s.frame() + "_plain" : wall(upper));
	}

	private static long key(int x, int y, int z) {
		return (long) x << 40 ^ (long) (y & 0xFFFF) << 20 ^ z & 0xFFFFF;
	}

	/** Shutters and flower boxes, once all walls stand. */
	void dressWindows() {
		boolean shutters = rng.chance(0.75);
		boolean boxes = rng.chance(0.6);
		for (int[] w : windows) {
			Direction out = Direction.from2DDataValue(w[3]);
			Direction side = out.getClockWise();
			int x = w[0] + out.getStepX(), z = w[2] + out.getStepZ();
			if (d.get(w[0], w[1], w[2]) == null || d.air(w[0], w[1], w[2])) {
				continue;
			}
			if (d.room(x, w[1], z)) {
				continue;
			}
			if (shutters) {
				hook(d, x + side.getStepX(), w[1], z + side.getStepZ(), "shutter_left", out);
				hook(d, x - side.getStepX(), w[1], z - side.getStepZ(), "shutter_right", out);
			}
			if (boxes && rng.chance(0.7)) {
				hook(d, x, w[1] - 1, z, "window_box", out);
			}
		}
	}

	void doorway(int x, int y, int z, Direction out) {
		for (int k = -1; k <= 1; k++) {
			Direction side = out.getClockWise();
			openings.add(key(x + side.getStepX() * k, y, z + side.getStepZ() * k));
		}
		// Furniture is placed before the door is hung, so the way in is kept clear from the start.
		for (int k = -2; k <= 2; k++) {
			d.reserve(x + out.getStepX() * k, y, z + out.getStepZ() * k);
			d.reserve(x + out.getStepX() * k, y + 1, z + out.getStepZ() * k);
		}
	}

	/** Paving from the edge of the lot to the door. */
	void path(int x, int fromZ, int toZ) {
		for (int z = fromZ; z <= toZ; z++) {
			d.set(x, -1, z, Draft.mat(s.paving()));
			d.set(x, 0, z, Draft.AIR);
			d.set(x, 1, z, Draft.AIR);
			d.reserve(x, 0, z);
			if (rng.chance(0.35)) {
				d.set(x + 1, -1, z, Draft.mat(s.paving()));
			}
		}
	}

	void floor(int ax, int az, int bx, int bz, int y, String m) {
		d.fill(ax, y, az, bx, y, bz, m);
	}

	/** A stack outside the wall, with a hearth inside. {@code in} points into the house. */
	void chimney(int x, int z, Direction in, int top) {
		Furnish.hearth(d, x, 0, z, in, s.chimney());
		Mat m = Draft.mat(s.chimney());
		Direction side = in.getClockWise();
		int bx = x - in.getStepX(), bz = z - in.getStepZ();
		for (int y = 0; y <= top; y++) {
			for (int k = -1; k <= 1; k++) {
				if (k == 0 || y < 3) {
					d.set(bx + side.getStepX() * k, y, bz + side.getStepZ() * k, m);
				}
			}
			if (y == 3) {
				String st = s.chimney().split("[*|]")[0];
				String stairs = stairsOf(st);
				if (stairs != null) {
					d.set(bx + side.getStepX(), y, bz + side.getStepZ(), Draft.stair(stairs, side.getOpposite()));
					d.set(bx - side.getStepX(), y, bz - side.getStepZ(), Draft.stair(stairs, side));
				}
			}
		}
		d.foot(bx - Math.abs(side.getStepX()), bz - Math.abs(side.getStepZ()), bx + Math.abs(side.getStepX()), bz + Math.abs(side.getStepZ()), s.chimney());
		d.set(bx, top + 1, bz, "chimney_pot");
	}

	static String stairsOf(String block) {
		for (String c : new String[] {block + "_stairs", block.replace("_bricks", "_brick") + "_stairs", block.replace("_planks", "") + "_stairs"}) {
			try {
				dev.hearthwild.block.HwBlocks.state(c);
				return c;
			} catch (RuntimeException e) {
				continue;
			}
		}
		return null;
	}

	// ------------------------------------------------------------------ whole houses

	/** A dwelling filling the lot; returns the number of sleepers. */
	int build(boolean large) {
		boolean porch = rng.chance(0.4);
		int front = 3 + (porch ? 1 : 0);
		int bodyDepth = Math.min(d.d - front - 1, large ? 10 : 8);
		int bodyWidth = Math.min(d.w - 2, large ? 14 : 10);
		boolean wing = large && d.d - front - 1 - bodyDepth >= 2 && !s.flat() && rng.chance(0.65);
		x0 = (d.w - bodyWidth) / 2;
		x1 = x0 + bodyWidth - 1;
		z0 = front;
		z1 = z0 + bodyDepth - 1;
		boolean two = large ? rng.chance(0.8) : rng.chance(0.3);
		boolean alongX = bodyWidth >= bodyDepth;
		boolean jetty = two && framed(true) && rng.chance(0.6);
		int doorX = x0 + 2 + rng.below(Math.max(1, bodyWidth - 4));
		int wallTop = two ? 7 : 3;

		d.fill(x0, -1, z0, x1, -1, z1, s.base());
		d.foot(x0, z0, x1, z1, s.base().contains("|") ? s.base() : s.base());
		d.clear(x0 + 1, 0, z0 + 1, x1 - 1, wallTop, z1 - 1);
		doorway(doorX, 0, z0, Draft.N);
		storey(x0, z0, x1, z1, 0, false);
		floor(x0 + 1, z0 + 1, x1 - 1, z1 - 1, -1, s.floor());
		int uz0 = jetty ? z0 - 1 : z0;
		if (two) {
			storey(x0, uz0, x1, z1, STOREY, true);
			d.clear(x0 + 1, STOREY, uz0 + 1, x1 - 1, wallTop, z1 - 1);
			floor(x0 + 1, uz0 + 1, x1 - 1, z1 - 1, 3, s.plank());
			if (jetty) {
				for (int x = x0; x <= x1; x++) {
					d.set(x, 3, uz0, beam(s.post(), Direction.Axis.X));
					if ((x - x0) % 3 == 0 && x != doorX) {
						d.set(x, 2, uz0, Draft.stairTop(stairsOf(s.plank()) == null ? "oak_stairs" : stairsOf(s.plank()), Draft.S));
					}
				}
			}
		}

		// Wing at the back, under a lower crossing roof.
		int wx0 = 0, wx1 = 0, wz1 = 0;
		if (wing) {
			int ww = rng.range(6, 7);
			boolean left = rng.chance(0.5);
			wx0 = left ? x0 : x1 - ww + 1;
			wx1 = wx0 + ww - 1;
			wz1 = d.d - 2;
			d.fill(wx0, -1, z1, wx1, -1, wz1, s.base());
			d.foot(wx0, z1, wx1, wz1, s.base());
			storey(wx0, z1, wx1, wz1, 0, false);
			d.clear(wx0 + 1, 0, z1 + 1, wx1 - 1, 3, wz1 - 1);
			floor(wx0 + 1, z1 + 1, wx1 - 1, wz1 - 1, -1, s.floor());
			d.fill(wx0 + 1, 0, z1, wx1 - 1, 2, z1, s.inner());
			d.gap(wx0 + ww / 2, 0, z1, Draft.N);
		}

		// Roof.
		String gable = framed(true) ? s.frame() + "_plain" : wall(true);
		Roofs roof = null;
		if (s.flat()) {
			flatRoof(x0, uz0, x1, z1, wallTop);
		} else {
			roof = new Roofs(d, s.roof());
			roof.gable(x0, uz0, x1, z1, wallTop, alongX, 1, 1, gable);
			if (wing) {
				roof.gable(wx0, z1, wx1, wz1, 3, false, 1, 1, gable);
			}
			if (two && alongX && large && rng.chance(0.6)) {
				// Dormers lighting the attic.
				for (int x = x0 + 3; x <= x1 - 3; x += 5) {
					roof.dormer(x - 1, uz0 + 1, x + 1, uz0 + 4, wallTop + 2, wallTop + 2, gable);
				}
			}
			roof.build(wallTop + 1);
			if (two && alongX) {
				for (int x = x0 + 3; x <= x1 - 3; x += 5) {
					if (d.get(x, wallTop + 2, uz0 + 1) != null && roof.top(x, uz0 + 1) > wallTop + 3) {
						d.set(x, wallTop + 2, uz0 + 1, s.window());
					}
				}
			}
			// Gable windows.
			int gz = (uz0 + z1) / 2, gx = (x0 + x1) / 2;
			int gy = wallTop + 2;
			if (alongX) {
				d.set(x0, gy, gz, s.window());
				d.set(x1, gy, gz, s.window());
			} else {
				d.set(gx, gy, uz0, s.window());
				d.set(gx, gy, z1, s.window());
			}
		}

		int sleepers = interior(two, large, alongX, doorX, uz0, wing, wx0, wx1, wz1, wallTop);

		// Chimney on a gable end, or on the back wall.
		int ridge = roof == null ? wallTop + 1 : roof.top((x0 + x1) / 2, (uz0 + z1) / 2);
		boolean east = !wing || rng.chance(0.5);
		int cz = (z0 + z1) / 2 + 1;
		if (d.free(east ? x1 - 1 : x0 + 1, 0, cz) || true) {
			chimney(east ? x1 : x0, cz, east ? Draft.W : Draft.E, Math.max(ridge + 1, wallTop + 2));
		}

		d.door(doorX, 0, z0, s.door(), Draft.N, false, rng.chance(0.5));
		if (!porch && !jetty) {
			d.set(doorX, 2, z0 - 1, slabOf(s.plank()));
		}
		if (porch) {
			porch(doorX);
		}
		hook(d, doorX + 1, 1, z0 - 1, "wall_lantern", Draft.N);
		path(doorX, 0, z0 - 1);
		dressWindows();
		garden(doorX);
		return sleepers;
	}

	static BlockState slabOf(String block) {
		for (String c : new String[] {block.replace("_planks", "") + "_slab", block + "_slab"}) {
			try {
				return dev.hearthwild.block.HwBlocks.state(c + "[type=top]");
			} catch (RuntimeException e) {
				continue;
			}
		}
		return Draft.s("oak_slab[type=top]");
	}

	void flatRoof(int ax, int az, int bx, int bz, int top) {
		// Clay roof with a parapet, projecting beams and an awning.
		d.fill(ax + 1, top, az + 1, bx - 1, top, bz - 1, s.plank());
		d.fill(ax, top + 1, az, bx, top + 1, bz, wall(true));
		d.clear(ax + 1, top + 1, az + 1, bx - 1, top + 2, bz - 1);
		d.fill(ax + 1, top, az + 1, bx - 1, top, bz - 1, "packed_mud*2|terracotta_tiles");
		for (int x = ax + 1; x < bx; x += 2) {
			d.set(x, top, az - 1, beam(s.post(), Direction.Axis.Z));
			d.set(x, top, bz + 1, beam(s.post(), Direction.Axis.Z));
		}
		for (int[] c : new int[][] {{ax, az}, {bx, az}, {ax, bz}, {bx, bz}}) {
			d.set(c[0], top + 2, c[1], Draft.mat(wall(true)));
		}
		if (rng.chance(0.6)) {
			d.put(ax + 2, top + 1, az + 2, "flower_pot_clay", Draft.N);
			d.put(bx - 2, top + 1, bz - 2, "rain_barrel", Draft.N);
		}
	}

	private int interior(boolean two, boolean large, boolean alongX, int doorX, int uz0, boolean wing, int wx0, int wx1, int wz1, int wallTop) {
		int ix0 = x0 + 1, ix1 = x1 - 1, iz0 = z0 + 1, iz1 = z1 - 1;
		int sleepers = 0;
		// Stairs run along the back wall and rise away from the partition.
		boolean stairs = two;
		int flight = -99;
		int split = 0;
		if (ix1 - ix0 >= 8) {
			split = doorX < (x0 + x1) / 2 ? doorX + 2 : doorX - 2;
			split = Math.max(ix0 + 3, Math.min(ix1 - 3, split));
			d.fill(split, 0, iz0, split, 2, iz1, s.inner());
			d.gap(split, 0, iz0 + 1, Draft.E);
		}
		if (stairs) {
			String st = stairsOf(s.plank()) == null ? "oak_stairs" : stairsOf(s.plank());
			int sx = split == 0 ? ix0 : doorX > split ? split + 1 : ix0;
			int room = (split == 0 ? ix1 : doorX > split ? ix1 : split - 1) - sx + 1;
			if (room >= 5) {
				d.flight(sx, 0, iz1, Draft.E, 4, 1, st, st);
				flight = sx;
				for (int x = sx; x < sx + 3; x++) {
					d.set(x, 4, iz1 - 1, "wooden_railing");
				}
			} else {
				d.flight(ix0, 0, iz1 - 4 > iz0 ? iz1 - 4 : iz0, Draft.S, 4, 1, st, st);
			}
		}
		// Ground floor lining and rooms.
		if (split != 0) {
			Room a = d.room("living", ix0, iz0, split - 1, iz1, 0, 3);
			Room b = d.room("kitchen", split + 1, iz0, ix1, iz1, 0, 3);
			boolean flip = rng.chance(0.5);
			Furnish.living(flip ? b : a);
			Furnish.kitchen(flip ? a : b);
			beams(ix0, iz0, ix1, iz1, 3, two);
		} else {
			Room r = d.room("living", ix0, iz0, ix1, iz1, 0, 3);
			if (!two) {
				sleepers += Furnish.bedroom(r, 1 + rng.below(2));
			}
			Furnish.kitchen(r);
			if (r.area() > 30) {
				r.along("armchair", 1);
			}
			beams(ix0, iz0, ix1, iz1, 3, two);
		}
		if (rng.chance(0.5)) {
			Furnish.trade(d.plan.rooms.get(d.plan.rooms.size() - 1));
		}
		if (two) {
			// A dark attic with forgotten things, reached by a ladder where the roof is high enough to stand.
			int lz = -1;
			for (int k = 0; !s.flat() && k <= iz1 - uz0 && lz < 0; k++) {
				int z = (uz0 + iz1) / 2 + (k % 2 == 0 ? k / 2 : -(k + 1) / 2);
				if (z > uz0 && z <= iz1 && d.open(ix1, 8, z) && d.open(ix1, 9, z) && d.solid(x1, 4, z) && d.solid(x1, 6, z) && d.solid(x1, 5, z)) {
					lz = z;
				}
			}
			boolean attic = lz >= 0;
			if (attic) {
				for (int y = 4; y <= 9; y++) {
					d.reserve(ix1, y, lz);
					d.reserve(ix1 - 1, y, lz);
				}
			}
			// The upstairs partition must stay clear of the stairwell and its landing.
			int mid = -1;
			for (int k = 0; k <= ix1 - ix0 && mid < 0; k++) {
				int x = (ix0 + ix1) / 2 + (k % 2 == 0 ? -k / 2 : (k + 1) / 2);
				if (x >= ix0 + 3 && x <= ix1 - 3 && (x < flight || x > flight + 4)) {
					mid = x;
				}
			}
			if (ix1 - ix0 >= 9 && mid >= 0) {
				int dz = mid < flight ? iz1 - 2 : iz1 - 1;
				d.fill(mid, 4, uz0 + 1, mid, 6, iz1, s.inner());
				d.door(mid, 4, dz, s.door().equals("boarded_door") ? "boarded_door" : "panelled_door", Draft.W);
				Room l = d.room("bedroom", ix0, uz0 + 1, mid - 1, iz1, 4, 3);
				Room r = d.room("bedroom", mid + 1, uz0 + 1, ix1, iz1, 4, 3);
				sleepers += Furnish.bedroom(l, 1);
				sleepers += Furnish.bedroom(r, 1 + rng.below(2));
				d.hang(l.midX(), 6, l.midZ(), Furnish.lantern(true));
				d.hang(r.midX(), 6, r.midZ(), Furnish.lantern(true));
			} else {
				Room r = d.room("bedroom", ix0, uz0 + 1, ix1, iz1, 4, 3);
				sleepers += Furnish.bedroom(r, 2);
			}
			if (attic) {
				floor(x0 + 1, uz0 + 1, x1 - 1, z1 - 1, 7, s.plank());
				for (int y = 4; y <= 7; y++) {
					d.set(ix1, y, lz, "ladder", Draft.W);
				}
				Room loft = d.room("attic", ix0 + 1, uz0 + 3, ix1 - 1, iz1 - 2, 8, 2);
				loft.strew("small_crate", 0.05);
				loft.strew("floor_dust", 0.15);
				loft.strew("corner_web", 0.04);
				d.loot(loft.midX(), 8, loft.midZ(), "chest", Draft.S, "attic");
			}
		}
		if (wing) {
			Room r = d.room("wing", wx0 + 1, z1 + 1, wx1 - 1, wz1 - 1, 0, 3);
			if (rng.chance(0.5)) {
				sleepers += Furnish.bedroom(r, 1);
			} else {
				r.alongBlank("bookcase", "bookcase", 3);
				r.along("lectern", 1);
				r.along("armchair", 1);
				r.along("globe", 1);
				r.mount("star_chart", 1);
			}
			d.hang(r.midX(), 3, r.midZ(), Furnish.lantern(true));
		}
		if (rng.chance(0.28) && ix1 - ix0 >= 6) {
			int hx = split == 0 ? (ix0 + ix1) / 2 : (split + 1 + ix1) / 2;
			if (d.air(hx, 0, iz0 + 1) || d.free(hx, 0, iz0 + 1)) {
				Furnish.cellar(d, ix0 + 1, iz0 + 1, ix1 - 1, iz1, hx, iz0 + 1);
				d.set(hx, 0, iz0 + 1, "brown_carpet");
			}
		}
		return sleepers;
	}

	/** Exposed ceiling joists with a lantern hanging from the middle one. */
	private void beams(int ax, int az, int bx, int bz, int y, boolean below) {
		if (below) {
			for (int x = ax + 2; x <= bx - 1; x += 4) {
				d.hang(x, y - 1, (az + bz) / 2, Furnish.lantern(true));
			}
			return;
		}
		for (int x = ax + 1; x <= bx; x += 3) {
			for (int z = az; z <= bz; z++) {
				if (d.open(x, y, z)) {
					d.set(x, y, z, beam(s.post(), Direction.Axis.Z));
				}
			}
			d.hang(x, y - 1, (az + bz) / 2, Furnish.lantern(true));
		}
	}

	private void porch(int doorX) {
		int a = Math.max(x0, doorX - 2), b = Math.min(x1, doorX + 2);
		int z = z0 - 2;
		d.fill(a, -1, z, b, -1, z0 - 1, s.floor());
		d.foot(a, z, b, z0 - 1, s.base());
		String fam = s.flat() ? null : s.roof();
		for (int h = 0; h < 2; h++) {
			d.set(a, h, z, "timber_post");
			d.set(b, h, z, "timber_post");
		}
		for (int x = a - 1; x <= b + 1; x++) {
			if (fam == null) {
				d.set(x, 2, z, slabOf(s.plank()));
				d.set(x, 2, z0 - 1, slabOf(s.plank()));
			} else {
				d.set(x, 2, z, fam + "_slope", Draft.N);
				if (d.open(x, 3, z0 - 1)) {
					d.set(x, 3, z0 - 1, fam + "_slope", Draft.N);
				}
			}
		}
		d.put(a + (a == doorX ? 1 : 0), 0, z0 - 1, rng.pick("park_bench", "wooden_chair", "flower_pot_clay", "rain_barrel"), Draft.N);
		if (d.open(b, 0, z0 - 1) && b != doorX) {
			d.set(b, 0, z0 - 1, rng.pick("flower_pot_clay", "firewood", "sacks"), Draft.N);
		}
	}

	/** Planting, clutter and a boundary around the house. */
	void garden(int gateX) {
		boolean fence = rng.chance(0.65);
		String[] beds = s.flat() ? new String[] {"agave", "aloe_none", "dry_shrub", "potted_palm"} : new String[] {"hydrangea", "lavender", "wild_rose", "daisy", "foxglove", "boxwood", "delphinium"};
		String bed = beds[rng.below(beds.length)];
		if (bed.endsWith("_none")) {
			bed = "sagebrush";
		}
		for (int x = 0; x < d.w; x++) {
			for (int z = 0; z < d.d; z++) {
				if (d.get(x, 0, z) != null || d.get(x, -1, z) != null) {
					continue;
				}
				boolean edge = x == 0 || z == 0 || x == d.w - 1 || z == d.d - 1;
				if (edge && fence) {
					if (z != 0 || Math.abs(x - gateX) > 0) {
						d.set(x, 0, z, s.fence());
						d.foot(x, z, x, z, "dirt");
					}
				} else if (near(x, z) && rng.chance(z < z0 ? 0.7 : 0.35) && !s.flat()) {
					plant(x, z, rng.chance(0.75) ? bed : beds[rng.below(beds.length)]);
				}
			}
		}
		if (fence && d.get(gateX, 0, 0) != null) {
			d.set(gateX, 0, 0, gateOf(s.wood()));
		}
		for (int k = 0; k < 4; k++) {
			int x = 1 + rng.below(d.w - 2), z = z1 + 1 + rng.below(Math.max(1, d.d - z1 - 2));
			if (z < d.d - 1 && d.get(x, 0, z) == null && d.get(x, -1, z) == null) {
				d.set(x, 0, z, rng.pick("firewood", "rain_barrel", "beehive_skep", "wheelbarrow", "chopping_block", "composter", "hay_block", "birdbath"), Draft.SIDES[rng.below(4)]);
				d.foot(x, z, x, z, "dirt");
			}
		}
	}

	private boolean near(int x, int z) {
		return x >= x0 - 1 && x <= x1 + 1 && z >= z0 - 1 && z <= z1 + 1;
	}

	void plant(int x, int z, String id) {
		plant(d, x, 0, z, id);
	}

	/** A plant with soil beneath it; handles two-block plants. */
	static void plant(Draft d, int x, int y, int z, String id) {
		BlockState p = Draft.s(id);
		d.set(x, y - 1, z, p.getBlock() instanceof dev.hearthwild.block.PuddleBlock ? "loam" : "grass_block");
		d.set(x, y, z, p);
		if (p.getBlock() instanceof net.minecraft.world.level.block.DoublePlantBlock) {
			d.set(x, y + 1, z, p.setValue(net.minecraft.world.level.block.DoublePlantBlock.HALF, net.minecraft.world.level.block.state.properties.DoubleBlockHalf.UPPER));
		}
	}

	static String gateOf(String wood) {
		return switch (wood) {
			case "beech", "maple", "pine", "willow", "olive", "kapok" -> wood + "_fence_gate";
			default -> wood + "_fence_gate";
		} + "[facing=north]";
	}

	static BlockState flap(String id, Direction facing) {
		return Draft.s(id).setValue(TrapDoorBlock.FACING, facing).setValue(TrapDoorBlock.OPEN, true);
	}
}
