package dev.hearthwild.worldgen.tree;

import dev.hearthwild.landscape.Rng;
import java.util.Arrays;
import net.minecraft.core.Direction;

/**
 * Scratch space in which one tree is grown before it is copied into the world. Coordinates are relative to the
 * block above the ground at the trunk. Wood beats limbs, limbs beat leaves.
 */
final class TreeVolume {
	static final int R = 17;
	static final int W = 2 * R + 1;
	static final int LOW = 6;
	static final int H = 64;

	static final byte NONE = 0;
	static final byte LEAF = 1;
	static final byte LEAF_ALT = 2;
	static final byte TWIG = 3;
	static final byte LIMB = 4;
	static final byte LOG = 5;

	final byte[] kind = new byte[W * W * H];
	/** Connection bits for limbs (by direction ordinal), axis for logs, distance to wood for leaves. */
	final byte[] data = new byte[W * W * H];
	int minY;
	int maxY;

	void clear() {
		Arrays.fill(kind, NONE);
		Arrays.fill(data, NONE);
		minY = H;
		maxY = 0;
	}

	static int index(int x, int y, int z) {
		return ((y + LOW) * W + z + R) * W + x + R;
	}

	static boolean in(int x, int y, int z) {
		return x >= -R && x <= R && z >= -R && z <= R && y >= -LOW && y < H - LOW;
	}

	byte at(int x, int y, int z) {
		return in(x, y, z) ? kind[index(x, y, z)] : NONE;
	}

	private void mark(int y) {
		minY = Math.min(minY, y + LOW);
		maxY = Math.max(maxY, y + LOW);
	}

	void log(int x, int y, int z, Direction.Axis axis) {
		if (in(x, y, z)) {
			int i = index(x, y, z);
			if (kind[i] != LOG) {
				kind[i] = LOG;
				data[i] = (byte) axis.ordinal();
				mark(y);
			}
		}
	}

	private void limb(int x, int y, int z, byte k) {
		if (in(x, y, z)) {
			int i = index(x, y, z);
			if (kind[i] < k) {
				if (kind[i] <= LEAF_ALT) {
					data[i] = 0;
				}
				kind[i] = k;
				mark(y);
			}
		}
	}

	private void join(int x, int y, int z, Direction d) {
		if (in(x, y, z)) {
			int i = index(x, y, z);
			if (kind[i] == LIMB || kind[i] == TWIG) {
				data[i] |= (byte) (1 << d.ordinal());
			}
		}
	}

	void leaf(int x, int y, int z, int distance, boolean alt) {
		if (in(x, y, z)) {
			int i = index(x, y, z);
			if (kind[i] == NONE) {
				kind[i] = alt ? LEAF_ALT : LEAF;
				data[i] = (byte) Math.max(1, Math.min(6, distance));
				mark(y);
			}
		}
	}

	/** Draws a face-connected line so that limb blocks join up. */
	void limb(double x0, double y0, double z0, double x1, double y1, double z1, byte k) {
		int x = round(x0), y = round(y0), z = round(z0);
		int ex = round(x1), ey = round(y1), ez = round(z1);
		int nx = Math.abs(ex - x), ny = Math.abs(ey - y), nz = Math.abs(ez - z);
		int total = nx + ny + nz;
		int ix = 0, iy = 0, iz = 0;
		put(x, y, z, k, ex - x, ey - y, ez - z);
		for (int i = 0; i < total; i++) {
			double tx = ix < nx ? (ix + 0.5) / nx : 9, ty = iy < ny ? (iy + 0.5) / ny : 9, tz = iz < nz ? (iz + 0.5) / nz : 9;
			Direction d;
			if (tx <= ty && tx <= tz) {
				d = ex > x ? Direction.EAST : Direction.WEST;
				ix++;
			} else if (ty <= tz) {
				d = ey > y ? Direction.UP : Direction.DOWN;
				iy++;
			} else {
				d = ez > z ? Direction.SOUTH : Direction.NORTH;
				iz++;
			}
			int px = x, py = y, pz = z;
			x += d.getStepX();
			y += d.getStepY();
			z += d.getStepZ();
			put(x, y, z, k, ex - px, ey - py, ez - pz);
			join(px, py, pz, d);
			join(x, y, z, d.getOpposite());
		}
	}

	private void put(int x, int y, int z, byte k, int dx, int dy, int dz) {
		if (k == LOG) {
			int ax = Math.abs(dx), ay = Math.abs(dy), az = Math.abs(dz);
			log(x, y, z, ay >= ax && ay >= az ? Direction.Axis.Y : ax >= az ? Direction.Axis.X : Direction.Axis.Z);
		} else {
			limb(x, y, z, k);
		}
	}

	/** Trunk segment with a round cross-section. */
	void trunk(double x0, double y0, double z0, double x1, double y1, double z1, double r0, double r1) {
		int steps = Math.max(1, (int) Math.ceil(Math.max(Math.abs(y1 - y0), Math.hypot(x1 - x0, z1 - z0)) * 1.4));
		Direction.Axis axis = Math.abs(y1 - y0) >= Math.abs(x1 - x0) && Math.abs(y1 - y0) >= Math.abs(z1 - z0) ? Direction.Axis.Y : Math.abs(x1 - x0) > Math.abs(z1 - z0) ? Direction.Axis.X : Direction.Axis.Z;
		for (int i = 0; i <= steps; i++) {
			double t = i / (double) steps;
			double x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, z = z0 + (z1 - z0) * t, r = r0 + (r1 - r0) * t;
			if (r < 0.75) {
				log(round(x), round(y), round(z), axis);
				continue;
			}
			int q = (int) Math.ceil(r);
			for (int dz = -q; dz <= q; dz++) {
				for (int dx = -q; dx <= q; dx++) {
					double px = round(x) + dx - x, pz = round(z) + dz - z;
					if (px * px + pz * pz <= r * r) {
						log(round(x) + dx, round(y), round(z) + dz, axis);
					}
				}
			}
		}
	}

	/** An irregular leaf mass. {@code hollow} keeps the interior airy so branches stay visible. */
	void blob(double cx, double cy, double cz, double rx, double ry, Rng rng, double ragged, double alt) {
		long seed = rng.next();
		int qx = (int) Math.ceil(rx + 1), qy = (int) Math.ceil(ry + 1);
		int ox = round(cx), oy = round(cy), oz = round(cz);
		for (int y = -qy; y <= qy; y++) {
			for (int z = -qx; z <= qx; z++) {
				for (int x = -qx; x <= qx; x++) {
					double dx = (ox + x - cx) / rx, dy = (oy + y - cy) / ry, dz = (oz + z - cz) / rx;
					if (dy < 0) {
						dy *= 1.45;
					}
					double d = dx * dx + dy * dy + dz * dz;
					if (d > 1.3) {
						continue;
					}
					long h = dev.hearthwild.landscape.Hash.of(seed, ox + x, oy + y, oz + z);
					double u = (h & 0xFFFF) / 65536.0;
					if (d + ragged * (u - 0.35) < 1) {
						leaf(ox + x, oy + y, oz + z, Math.abs(x) + Math.abs(y) + Math.abs(z), (h >>> 20 & 0xFFFF) / 65536.0 < alt);
					}
				}
			}
		}
	}

	static int round(double v) {
		return (int) Math.floor(v + 0.5);
	}
}
