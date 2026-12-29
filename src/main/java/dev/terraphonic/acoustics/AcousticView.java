package dev.terraphonic.acoustics;

/**
 * An immutable window of section snapshots around the listener. Because nothing in it ever changes,
 * the client thread, the worker and the sound thread can all trace through the same view without
 * locks.
 */
public final class AcousticView {
	public static final int RADIUS_XZ = 4;
	public static final int RADIUS_Y = 3;
	static final int SIZE_XZ = RADIUS_XZ * 2 + 1;
	static final int SIZE_Y = RADIUS_Y * 2 + 1;
	/** Rays are not followed further than this; beyond it the world is treated as open. */
	public static final double MAX_RAY = 64;

	public static final AcousticView NONE = new AcousticView(0, 0, 0, new SectionSnapshot[SIZE_XZ * SIZE_XZ * SIZE_Y], Integer.MIN_VALUE / 2);

	final int minX;
	final int minY;
	final int minZ;
	private final SectionSnapshot[] sections;
	private final int worldBottom;

	AcousticView(int minSectionX, int minSectionY, int minSectionZ, SectionSnapshot[] sections, int worldBottom) {
		this.minX = minSectionX;
		this.minY = minSectionY;
		this.minZ = minSectionZ;
		this.sections = sections;
		this.worldBottom = worldBottom;
	}

	static int index(int x, int y, int z) {
		return (y * SIZE_XZ + z) * SIZE_XZ + x;
	}

	/** Snapshot of the section with these section coordinates, or null when unknown. */
	public SectionSnapshot section(int sx, int sy, int sz) {
		int x = sx - minX;
		int y = sy - minY;
		int z = sz - minZ;
		if (x < 0 || y < 0 || z < 0 || x >= SIZE_XZ || y >= SIZE_Y || z >= SIZE_XZ) {
			return null;
		}
		return sections[index(x, y, z)];
	}

	/** Material/coverage byte at world coordinates. Unknown space reads as air, below the world as stone. */
	public int cell(int x, int y, int z) {
		SectionSnapshot section = section(x >> 4, y >> 4, z >> 4);
		if (section == null) {
			return y < worldBottom ? Material.STONE.ordinal() | 3 << 4 : 0;
		}
		return section.cell(x & 15, y & 15, z & 15);
	}

	public Material material(int x, int y, int z) {
		return Material.byId(cell(x, y, z) & 0xF);
	}

	/** True when air (and therefore sound) can move freely through the cell. */
	public boolean isOpen(int x, int y, int z) {
		return (cell(x, y, z) >> 4 & 3) < 2;
	}

	/** Result of {@link #cast}: reusable to avoid allocating per ray. */
	public static final class Hit {
		public boolean hit;
		public double distance;
		public Material material = Material.AIR;
		/** 0, 1 or 2 for the axis of the face that was struck. */
		public int axis;
		public int x;
		public int y;
		public int z;
	}

	/** Follows a normalised direction to the first block that reflects sound. */
	public void cast(double ox, double oy, double oz, double dx, double dy, double dz, double maxDistance, Hit out) {
		int x = floor(ox);
		int y = floor(oy);
		int z = floor(oz);
		int stepX = dx > 0 ? 1 : -1;
		int stepY = dy > 0 ? 1 : -1;
		int stepZ = dz > 0 ? 1 : -1;
		double tdx = dx == 0 ? 1e30 : Math.abs(1 / dx);
		double tdy = dy == 0 ? 1e30 : Math.abs(1 / dy);
		double tdz = dz == 0 ? 1e30 : Math.abs(1 / dz);
		double tx = dx == 0 ? 1e30 : (dx > 0 ? x + 1 - ox : ox - x) * tdx;
		double ty = dy == 0 ? 1e30 : (dy > 0 ? y + 1 - oy : oy - y) * tdy;
		double tz = dz == 0 ? 1e30 : (dz > 0 ? z + 1 - oz : oz - z) * tdz;
		double t = 0;
		int axis = 1;
		out.hit = false;
		while (t <= maxDistance) {
			SectionSnapshot section = section(x >> 4, y >> 4, z >> 4);
			if (section != null && section.solidCount == 0) {
				// Nothing in here: hop straight to the section border.
				int bx = stepX > 0 ? 15 - (x & 15) : x & 15;
				int by = stepY > 0 ? 15 - (y & 15) : y & 15;
				int bz = stepZ > 0 ? 15 - (z & 15) : z & 15;
				double ex = tx + bx * tdx;
				double ey = ty + by * tdy;
				double ez = tz + bz * tdz;
				double exit = Math.min(ex, Math.min(ey, ez));
				while (tx < exit) {
					tx += tdx;
					x += stepX;
				}
				while (ty < exit) {
					ty += tdy;
					y += stepY;
				}
				while (tz < exit) {
					tz += tdz;
					z += stepZ;
				}
			} else {
				int cell = section == null ? cell(x, y, z) : section.cell(x & 15, y & 15, z & 15);
				if ((cell >> 4 & 3) >= 2 && t > 0) {
					out.hit = true;
					out.distance = t;
					out.material = Material.byId(cell & 0xF);
					out.axis = axis;
					out.x = x;
					out.y = y;
					out.z = z;
					return;
				}
			}
			if (tx < ty && tx < tz) {
				t = tx;
				tx += tdx;
				x += stepX;
				axis = 0;
			} else if (ty < tz) {
				t = ty;
				ty += tdy;
				y += stepY;
				axis = 1;
			} else {
				t = tz;
				tz += tdz;
				z += stepZ;
				axis = 2;
			}
		}
		out.distance = maxDistance;
		out.material = Material.AIR;
	}

	/** True when nothing solid lies between the two points (their own cells excluded). */
	public boolean clear(double ax, double ay, double az, double bx, double by, double bz) {
		return loss(ax, ay, az, bx, by, bz, true) == 0;
	}

	/**
	 * Transmission loss in dB along a straight line, packed as two floats: high band in the upper
	 * 32 bits, low band in the lower. The cells containing the end points are ignored, so a furnace
	 * is not muffled by itself and neither is a listener whose head clips a block.
	 *
	 * @param solidOnly count any obstruction as loss 1 and stop there (line-of-sight test)
	 */
	public long loss(double ax, double ay, double az, double bx, double by, double bz, boolean solidOnly) {
		double dx = bx - ax;
		double dy = by - ay;
		double dz = bz - az;
		double length = Math.sqrt(dx * dx + dy * dy + dz * dz);
		if (length < 1e-4) {
			return 0;
		}
		dx /= length;
		dy /= length;
		dz /= length;
		int x = floor(ax);
		int y = floor(ay);
		int z = floor(az);
		int endX = floor(bx);
		int endY = floor(by);
		int endZ = floor(bz);
		int stepX = dx > 0 ? 1 : -1;
		int stepY = dy > 0 ? 1 : -1;
		int stepZ = dz > 0 ? 1 : -1;
		double tdx = dx == 0 ? 1e30 : Math.abs(1 / dx);
		double tdy = dy == 0 ? 1e30 : Math.abs(1 / dy);
		double tdz = dz == 0 ? 1e30 : Math.abs(1 / dz);
		double tx = dx == 0 ? 1e30 : (dx > 0 ? x + 1 - ax : ax - x) * tdx;
		double ty = dy == 0 ? 1e30 : (dy > 0 ? y + 1 - ay : ay - y) * tdy;
		double tz = dz == 0 ? 1e30 : (dz > 0 ? z + 1 - az : az - z) * tdz;
		float low = 0;
		float high = 0;
		boolean first = true;
		double t = 0;
		int guard = (int) (length * 3) + 6;
		while (t < length && guard-- > 0) {
			double next = Math.min(Math.min(tx, Math.min(ty, tz)), length);
			boolean last = x == endX && y == endY && z == endZ;
			if (!first && !last) {
				int cell = cell(x, y, z);
				if (cell != 0) {
					int coverage = cell >> 4 & 3;
					Material material = Material.byId(cell & 0xF);
					if (solidOnly) {
						if (coverage >= 2) {
							return 1;
						}
					} else if (material != Material.AIR) {
						float thickness = (float) (next - t) * (coverage == 3 ? 1f : coverage == 2 ? 0.75f : material == Material.FOLIAGE ? 1f : 0.2f);
						// Clipping a block's edge costs less than the energy that diffracts round it.
						low += material.lossLow * thickness;
						high += material.lossHigh * thickness;
						if (low > 60) {
							break;
						}
					}
				}
			}
			first = false;
			if (last) {
				break;
			}
			t = next;
			if (tx <= ty && tx <= tz) {
				tx += tdx;
				x += stepX;
			} else if (ty <= tz) {
				ty += tdy;
				y += stepY;
			} else {
				tz += tdz;
				z += stepZ;
			}
		}
		return (long) Float.floatToRawIntBits(high) << 32 | Float.floatToRawIntBits(low) & 0xFFFFFFFFL;
	}

	public static float lowBand(long loss) {
		return Float.intBitsToFloat((int) loss);
	}

	public static float highBand(long loss) {
		return Float.intBitsToFloat((int) (loss >> 32));
	}

	static int floor(double v) {
		int i = (int) v;
		return v < i ? i - 1 : i;
	}
}
