package dev.terraphonic.acoustics;

import java.util.Arrays;
import java.util.random.RandomGenerator;

/**
 * Shortest air path from the listener to every reachable cell nearby: how sound actually gets around
 * a corner, through a doorway or along a tunnel. A source behind a wall is then heard from the
 * opening its sound arrives through, at the distance it really travelled.
 *
 * <p>Built on the worker with Dial's bucket queue over an 18-neighbour grid (integer costs, 10 per
 * block) in a couple of milliseconds. Grid distances run up to a fifth long on 3D diagonals, so
 * {@link #find} replaces every stretch that turns out to be straight with its true length.
 * Instances are immutable once built.
 */
public final class PropagationField {
	public static final PropagationField NONE = new PropagationField(0, 0, 0, 0, 0);
	private static final int UNREACHED = Integer.MAX_VALUE;
	private static final int[] DX = {1, -1, 0, 0, 0, 0, 1, 1, -1, -1, 1, 1, -1, -1, 0, 0, 0, 0};
	private static final int[] DY = {0, 0, 1, -1, 0, 0, 0, 0, 0, 0, 1, -1, 1, -1, 1, 1, -1, -1};
	private static final int[] DZ = {0, 0, 0, 0, 1, -1, 1, -1, 1, -1, 0, 0, 0, 0, 1, -1, 1, -1};

	public final int radius;
	public final int radiusY;
	private final int minX;
	private final int minY;
	private final int minZ;
	private final int size;
	private final int sizeY;
	private final int[] cost;
	private final byte[] from;
	private final int[] reached;
	private int reachedCount;
	private int originIndex;

	/** Path length to the nearest cell under open sky, or infinity if none is reachable. */
	public double outdoorDistance = Double.POSITIVE_INFINITY;
	/** The opening through which outdoor sound arrives (valid when outdoorDistance is finite and positive). */
	public double portalX;
	public double portalY;
	public double portalZ;
	/** Number of open neighbours around the tightest point of the way out: small means a draughty gap. */
	public int portalWidth;

	private PropagationField(int x, int y, int z, int radius, int radiusY) {
		this.radius = radius;
		this.radiusY = radiusY;
		this.minX = x - radius;
		this.minY = y - radiusY;
		this.minZ = z - radius;
		this.size = radius * 2 + 1;
		this.sizeY = radiusY * 2 + 1;
		this.cost = new int[size * size * sizeY];
		this.from = new byte[cost.length];
		this.reached = new int[cost.length];
		Arrays.fill(cost, UNREACHED);
	}

	/** @param sky whether this dimension has an outdoors at all */
	public static PropagationField build(AcousticView view, double lx, double ly, double lz, int radius, int radiusY, boolean sky) {
		int ox = AcousticView.floor(lx);
		int oy = AcousticView.floor(ly);
		int oz = AcousticView.floor(lz);
		PropagationField f = new PropagationField(ox, oy, oz, radius, radiusY);
		int maxCost = radius * 16;
		int[] skyHeight = sky ? f.skyHeights(view) : null;
		int[][] buckets = new int[18][256];
		int[] fill = new int[18];
		int origin = f.index(ox, oy, oz);
		f.originIndex = origin;
		f.cost[origin] = 0;
		buckets[0][fill[0]++] = origin;
		int pending = 1;
		int outdoorIndex = -1;
		for (int c = 0; pending > 0 && c <= maxCost; c++) {
			int b = c % 18;
			for (int i = 0; i < fill[b]; i++) {
				int index = buckets[b][i];
				pending--;
				if (f.cost[index] != c) {
					continue; // superseded by a shorter path
				}
				f.reached[f.reachedCount++] = index;
				int x = index % f.size;
				int z = index / f.size % f.size;
				int y = index / (f.size * f.size);
				if (outdoorIndex < 0 && skyHeight != null && y + f.minY >= skyHeight[z * f.size + x]) {
					outdoorIndex = index;
				}
				for (int d = 0; d < 18; d++) {
					int nx = x + DX[d];
					int ny = y + DY[d];
					int nz = z + DZ[d];
					if (nx < 0 || ny < 0 || nz < 0 || nx >= f.size || nz >= f.size || ny >= f.sizeY) {
						continue;
					}
					int next = (ny * f.size + nz) * f.size + nx;
					if (f.cost[next] <= c + 10) {
						continue;
					}
					int wx = nx + f.minX;
					int wy = ny + f.minY;
					int wz = nz + f.minZ;
					if (!view.isOpen(wx, wy, wz)) {
						continue;
					}
					int step = 10;
					if (d >= 6) {
						// Diagonals must not squeeze between two solid corners.
						boolean a;
						boolean e;
						if (DX[d] == 0) {
							a = view.isOpen(wx, wy, wz - DZ[d]);
							e = view.isOpen(wx, wy - DY[d], wz);
						} else if (DY[d] == 0) {
							a = view.isOpen(wx - DX[d], wy, wz);
							e = view.isOpen(wx, wy, wz - DZ[d]);
						} else {
							a = view.isOpen(wx - DX[d], wy, wz);
							e = view.isOpen(wx, wy - DY[d], wz);
						}
						if (!a && !e) {
							continue;
						}
						step = 14;
					}
					int total = c + step;
					if (total < f.cost[next]) {
						f.cost[next] = total;
						f.from[next] = (byte) d;
						int nb = total % 18;
						if (fill[nb] == buckets[nb].length) {
							buckets[nb] = Arrays.copyOf(buckets[nb], fill[nb] * 2);
						}
						buckets[nb][fill[nb]++] = next;
						pending++;
					}
				}
			}
			fill[b] = 0;
		}
		if (outdoorIndex >= 0) {
			f.locatePortal(view, outdoorIndex, lx, ly, lz);
		}
		return f;
	}

	/** Lowest y with nothing but air and leaves above it, for every column of the field. */
	private int[] skyHeights(AcousticView view) {
		int[] heights = new int[size * size];
		int top = (view.minY + AcousticView.SIZE_Y) * 16 - 1;
		for (int z = 0; z < size; z++) {
			for (int x = 0; x < size; x++) {
				int wx = x + minX;
				int wz = z + minZ;
				int y = top;
				while (y >= minY) {
					SectionSnapshot section = view.section(wx >> 4, y >> 4, wz >> 4);
					if (section == null || section.solidCount == 0) {
						y = (y >> 4 << 4) - 1;
					} else if (view.isOpen(wx, y, wz)) {
						y--;
					} else {
						break;
					}
				}
				heights[z * size + x] = y + 1;
			}
		}
		return heights;
	}

	private int index(int x, int y, int z) {
		int ix = x - minX;
		int iy = y - minY;
		int iz = z - minZ;
		if (ix < 0 || iy < 0 || iz < 0 || ix >= size || iz >= size || iy >= sizeY) {
			return -1;
		}
		return (iy * size + iz) * size + ix;
	}

	private void locatePortal(AcousticView view, int outdoor, double lx, double ly, double lz) {
		outdoorDistance = cost[outdoor] / 10.0;
		Path path = new Path();
		trace(view, outdoor, lx, ly, lz, path);
		portalX = path.x;
		portalY = path.y;
		portalZ = path.z;
		// How tight is the way out? Look at the narrowest cross-section along it.
		int narrowest = 26;
		for (int index = outdoor; index != originIndex; index = previous(index)) {
			int x = index % size + minX;
			int z = index / size % size + minZ;
			int y = index / (size * size) + minY;
			int open = 0;
			for (int dy = -1; dy <= 1; dy++) {
				for (int dz = -1; dz <= 1; dz++) {
					for (int dx = -1; dx <= 1; dx++) {
						if (view.isOpen(x + dx, y + dy, z + dz)) {
							open++;
						}
					}
				}
			}
			narrowest = Math.min(narrowest, open);
		}
		portalWidth = narrowest;
	}

	private int previous(int index) {
		int d = from[index];
		return index - ((DY[d] * size + DZ[d]) * size + DX[d]);
	}

	/** How sound from a point reaches the listener. Reusable. */
	public static final class Path {
		/** Total length walked by the sound. */
		public double length;
		/** The last point on the way that the listener can see: where the sound seems to come from. */
		public double x;
		public double y;
		public double z;
		/** Bend at that point in radians; 0 when the way is straight. */
		public double bend;
	}

	/** @return false when no open path is known within the field */
	public boolean find(AcousticView view, double sx, double sy, double sz, double lx, double ly, double lz, Path out) {
		if (radius == 0) {
			return false;
		}
		int start = nearestReached(AcousticView.floor(sx), AcousticView.floor(sy), AcousticView.floor(sz));
		if (start < 0) {
			return false;
		}
		int corner = trace(view, start, lx, ly, lz, out);
		double tailX = sx - out.x;
		double tailY = sy - out.y;
		double tailZ = sz - out.z;
		double headX = out.x - lx;
		double headY = out.y - ly;
		double headZ = out.z - lz;
		double tail = Math.sqrt(tailX * tailX + tailY * tailY + tailZ * tailZ);
		double head = Math.sqrt(headX * headX + headY * headY + headZ * headZ);
		boolean straight = corner == start || view.clear(out.x, out.y, out.z, sx, sy, sz);
		out.length = head + (straight ? tail : Math.max(tail, (cost[start] - cost[corner]) / 10.0));
		out.bend = tail < 0.8 || head < 0.8 ? 0 : Math.acos(Math.clamp((tailX * headX + tailY * headY + tailZ * headZ) / (tail * head), -1, 1));
		return true;
	}

	/** Sources usually sit in or on a solid block, so accept the open cell next to them. */
	private int nearestReached(int x, int y, int z) {
		int centre = index(x, y, z);
		if (centre >= 0 && cost[centre] != UNREACHED) {
			return centre;
		}
		int best = -1;
		for (int d = 0; d < 6; d++) {
			int i = index(x + DX[d], y + DY[d], z + DZ[d]);
			if (i >= 0 && cost[i] != UNREACHED && (best < 0 || cost[i] < cost[best])) {
				best = i;
			}
		}
		return best;
	}

	/** @return the cell where the path comes into the listener's view */
	private int trace(AcousticView view, int start, double lx, double ly, double lz, Path out) {
		int at = start;
		if (start != originIndex && !visible(view, start, lx, ly, lz)) {
			// Collect the way back to the listener, then binary-search the furthest cell in plain view.
			int[] chain = new int[radius * 4 + 8];
			int n = 0;
			for (int index = start; index != originIndex && n < chain.length; index = previous(index)) {
				chain[n++] = index;
			}
			int hidden = 0;
			int seen = n - 1; // adjacent to the listener
			while (seen - hidden > 1) {
				int mid = (hidden + seen) >>> 1;
				if (visible(view, chain[mid], lx, ly, lz)) {
					seen = mid;
				} else {
					hidden = mid;
				}
			}
			at = chain[seen];
		}
		out.x = at % size + minX + 0.5;
		out.y = at / (size * size) + minY + 0.5;
		out.z = at / size % size + minZ + 0.5;
		out.length = cost[start] / 10.0;
		return at;
	}

	private boolean visible(AcousticView view, int index, double lx, double ly, double lz) {
		return view.clear(lx, ly, lz, index % size + minX + 0.5, index / (size * size) + minY + 0.5, index / size % size + minZ + 0.5);
	}

	/**
	 * Picks an open cell whose path length from the listener lies in the given range, so ambience can
	 * come from somewhere down the actual tunnel. Cells are stored in order of distance.
	 *
	 * @return packed offset for {@link #cellX} and friends, or -1
	 */
	public int randomCell(RandomGenerator random, double minDistance, double maxDistance) {
		int lo = firstAtLeast((int) (minDistance * 10));
		int hi = firstAtLeast((int) (maxDistance * 10));
		return hi <= lo ? -1 : reached[lo + random.nextInt(hi - lo)];
	}

	private int firstAtLeast(int value) {
		int lo = 0;
		int hi = reachedCount;
		while (lo < hi) {
			int mid = (lo + hi) >>> 1;
			if (cost[reached[mid]] < value) {
				lo = mid + 1;
			} else {
				hi = mid;
			}
		}
		return lo;
	}

	public int cellX(int cell) {
		return cell % size + minX;
	}

	public int cellY(int cell) {
		return cell / (size * size) + minY;
	}

	public int cellZ(int cell) {
		return cell / size % size + minZ;
	}

	public int reachedCells() {
		return reachedCount;
	}
}
