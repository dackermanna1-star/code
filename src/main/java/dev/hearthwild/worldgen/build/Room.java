package dev.hearthwild.worldgen.build;

import java.util.ArrayList;
import java.util.List;
import net.minecraft.core.Direction;

/** The clear interior of a room in some frame: inclusive floor cells, floor level and headroom. */
public final class Room {
	/** A cell beside a wall, looking into the room. */
	public record Slot(int x, int z, Direction facing, boolean corner) {
	}

	public final Draft d;
	public final String use;
	public final int x0, z0, x1, z1, y, h;

	Room(Draft d, String use, int x0, int z0, int x1, int z1, int y, int h) {
		this.d = d;
		this.use = use;
		this.x0 = x0;
		this.z0 = z0;
		this.x1 = x1;
		this.z1 = z1;
		this.y = y;
		this.h = h;
	}

	public int w() {
		return x1 - x0 + 1;
	}

	public int l() {
		return z1 - z0 + 1;
	}

	public int area() {
		return w() * l();
	}

	/** World coordinates. */
	boolean contains(int a, int b, int c) {
		int ax = d.wx(x0, z0), az = d.wz(x0, z0), bx = d.wx(x1, z1), bz = d.wz(x1, z1);
		return b >= d.wy(y) && b < d.wy(y + h) && a >= Math.min(ax, bx) && a <= Math.max(ax, bx) && c >= Math.min(az, bz) && c <= Math.max(az, bz);
	}

	public int midX() {
		return x0 + x1 >> 1;
	}

	public int midZ() {
		return z0 + z1 >> 1;
	}

	/** Every wall cell that has a solid wall behind it, in random order. */
	public List<Slot> slots() {
		List<Slot> out = new ArrayList<>();
		for (int x = x0; x <= x1; x++) {
			add(out, x, z0, Draft.S);
			add(out, x, z1, Draft.N);
		}
		for (int z = z0; z <= z1; z++) {
			add(out, x0, z, Draft.E);
			add(out, x1, z, Draft.W);
		}
		d.rng.shuffle(out);
		return out;
	}

	private void add(List<Slot> out, int x, int z, Direction f) {
		if (d.free(x, y, z) && d.solid(x - f.getStepX(), y, z - f.getStepZ())) {
			out.add(new Slot(x, z, f, (x == x0 || x == x1) && (z == z0 || z == z1)));
		}
	}

	/** Stands furniture against the walls. Returns how many pieces found room. */
	public int along(String id, int n) {
		int k = 0;
		for (Slot s : slots()) {
			if (k >= n) {
				break;
			}
			if (d.put(s.x, y, s.z, id, s.facing)) {
				k++;
			}
		}
		return k;
	}

	/** Like {@link #along}, but only where the wall is clear at head height, i.e. not under a window. */
	public int alongBlank(String low, String high, int n) {
		int k = 0;
		for (Slot s : slots()) {
			if (k >= n) {
				break;
			}
			if (d.solid(s.x - s.facing.getStepX(), y + 1, s.z - s.facing.getStepZ()) && d.free(s.x, y + 1, s.z)) {
				if (high == null ? d.put(s.x, y, s.z, low, s.facing) : d.tall(s.x, y, s.z, low, high, s.facing)) {
					k++;
				}
			}
		}
		return k;
	}

	public int store(String id, String table, int n) {
		int k = 0;
		for (Slot s : slots()) {
			if (k >= n) {
				break;
			}
			if (d.loot(s.x, y, s.z, id, s.facing, table)) {
				k++;
			}
		}
		return k;
	}

	/** Hangs things at eye level. */
	public int mount(String id, int n) {
		return mountAt(id, 1, n);
	}

	public int mountAt(String id, int up, int n) {
		int k = 0;
		List<Slot> list = new ArrayList<>();
		for (int x = x0; x <= x1; x++) {
			list.add(new Slot(x, z0, Draft.S, false));
			list.add(new Slot(x, z1, Draft.N, false));
		}
		for (int z = z0; z <= z1; z++) {
			list.add(new Slot(x0, z, Draft.E, false));
			list.add(new Slot(x1, z, Draft.W, false));
		}
		d.rng.shuffle(list);
		for (Slot s : list) {
			if (k >= n) {
				break;
			}
			if (d.mount(s.x, y + up, s.z, id, s.facing)) {
				k++;
			}
		}
		return k;
	}

	/** A bed against a wall, foot into the room. */
	public boolean bed(String kind) {
		for (Slot s : slots()) {
			if (d.bed(s.x, y, s.z, kind, s.facing)) {
				return true;
			}
		}
		return false;
	}

	/** Scatters loose objects over the open floor. */
	public void strew(String id, double chance) {
		for (int x = x0; x <= x1; x++) {
			for (int z = z0; z <= z1; z++) {
				if (d.dice(chance) && d.air(x, y, z) && d.solid(x, y - 1, z)) {
					d.set(x, y, z, Draft.face(id, Draft.SIDES[d.rng.below(4)]));
				}
			}
		}
	}

	/** Ceiling fittings on a regular grid. */
	public void lights(String id, int step) {
		for (int x = x0 + (w() - 1) % step / 2; x <= x1; x += step) {
			for (int z = z0 + (l() - 1) % step / 2; z <= z1; z += step) {
				d.hang(x, y + h - 1, z, id);
			}
		}
	}

	public void floor(String m) {
		d.fill(x0, y - 1, z0, x1, y - 1, z1, m);
	}

	/** Relines the walls of the room up to its ceiling, leaving openings alone. */
	public void line(String m) {
		Mat q = Draft.mat(m);
		for (int k = 0; k < h; k++) {
			for (int x = x0 - 1; x <= x1 + 1; x++) {
				reline(x, y + k, z0 - 1, q);
				reline(x, y + k, z1 + 1, q);
			}
			for (int z = z0; z <= z1; z++) {
				reline(x0 - 1, y + k, z, q);
				reline(x1 + 1, y + k, z, q);
			}
		}
	}

	private void reline(int x, int y, int z, Mat q) {
		if (d.solid(x, y, z)) {
			d.set(x, y, z, q);
		}
	}

	/** Lines only the lowest course, as a dado or skirting. */
	public void dado(String m, int courses) {
		Room low = new Room(d, use, x0, z0, x1, z1, y, courses);
		low.line(m);
	}
}
