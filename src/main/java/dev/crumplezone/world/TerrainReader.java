package dev.crumplezone.world;

import dev.crumplezone.Config;
import dev.crumplezone.physics.Terrain;
import net.minecraft.core.BlockPos;
import net.minecraft.core.SectionPos;
import net.minecraft.tags.FluidTags;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.LevelChunk;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.material.FluidState;

import java.util.Arrays;

/** Copies the blocks around a vehicle into a {@link Terrain}, turning gentle steps into slopes on the way. */
public final class TerrainReader {
	/** Columns further apart than this are a kerb or wall unless the ground is natural. */
	private static final double KERB = 0.5626;

	private final BlockPos.MutableBlockPos pos = new BlockPos.MutableBlockPos();
	private BlockPhysics.Info[] info = new BlockPhysics.Info[0];
	private final float[] column = new float[4];
	private final boolean[] natural = new boolean[4];
	private final boolean[] joined = new boolean[4];

	/** Returns a hash of the block states seen, so that sleeping vehicles can notice the ground changing. */
	public int read(Level level, Terrain t, int x0, int y0, int z0, int x1, int y1, int z1, boolean breakable) {
		int nx = x1 - x0 + 1;
		int ny = y1 - y0 + 1;
		int nz = z1 - z0 + 1;
		t.reset(x0, y0, z0, nx, ny, nz);
		int count = nx * ny * nz;
		if (info.length < count) {
			info = new BlockPhysics.Info[count];
		}
		Arrays.fill(info, 0, count, null);
		Config config = Config.get();
		boolean raining = level.isRaining();
		int hash = 1;
		for (int cz = SectionPos.blockToSectionCoord(z0); cz <= SectionPos.blockToSectionCoord(z1); cz++) {
			for (int cx = SectionPos.blockToSectionCoord(x0); cx <= SectionPos.blockToSectionCoord(x1); cx++) {
				LevelChunk chunk = level.getChunk(cx, cz);
				for (int z = Math.max(z0, cz << 4); z <= Math.min(z1, (cz << 4) + 15); z++) {
					for (int x = Math.max(x0, cx << 4); x <= Math.min(x1, (cx << 4) + 15); x++) {
						int open = raining ? chunk.getHeight(Heightmap.Types.MOTION_BLOCKING, x, z) : Integer.MAX_VALUE;
						for (int y = y0; y <= y1; y++) {
							pos.set(x, y, z);
							BlockState s = chunk.getBlockState(pos);
							if (s.isAir()) {
								continue;
							}
							int i = t.index(x, y, z);
							hash = hash * 31 + s.hashCode() * 17 + i;
							BlockPhysics.Info b = BlockPhysics.of(s, level, pos);
							info[i] = b;
							t.type[i] = b.type;
							t.boxes[i] = b.boxes;
							t.surface[i] = raining && y >= open - 1 && level.isRainingAt(pos.setY(y + 1)) ? BlockPhysics.wet(b.surface) : b.surface;
							t.strength[i] = breakable && b.strength < 1e8f ? (float) (b.strength * config.blockStrength) : BlockPhysics.UNBREAKABLE;
							FluidState f = s.getFluidState();
							if (!f.isEmpty()) {
								t.fluid[i] = (byte) (f.is(FluidTags.LAVA) ? 2 : 1);
								pos.set(x, y, z);
								t.fluidHeight[i] = f.getHeight(level, pos);
							}
						}
					}
				}
			}
		}
		if (config.smoothTerrain) {
			smooth(t);
		}
		return hash;
	}

	/** Height of the floor nearest to y in a column, in cells relative to the snapshot, or NaN when there is none close by. */
	private float floorNear(Terrain t, int i, int k, float near) {
		int from = Math.max(0, (int) Math.floor(near - 1.01f) - 1);
		int to = Math.min(t.ny - 1, (int) Math.floor(near + 1.01f));
		float best = Float.NaN;
		for (int j = from; j <= to; j++) {
			float h = floorAt(t, i, j, k);
			if (h >= 0) {
				float y = j + h;
				if (Math.abs(y - near) <= 1.01f && (Float.isNaN(best) || Math.abs(y - near) < Math.abs(best - near))) {
					best = y;
				}
			}
		}
		return best;
	}

	/** Top of the walkable floor inside a cell, or -1. */
	private float floorAt(Terrain t, int i, int j, int k) {
		int idx = (j * t.nz + k) * t.nx + i;
		BlockPhysics.Info b = info[idx];
		if (b == null || b.floor <= 0) {
			return -1;
		}
		if (j + 1 < t.ny) {
			BlockPhysics.Info above = info[idx + t.nx * t.nz];
			if (above != null && above.floor > 0) {
				return -1;
			}
		}
		return b.floor;
	}

	private boolean naturalAt(Terrain t, int i, float y, int k) {
		int j = Math.min(t.ny - 1, Math.max(0, (int) Math.ceil(y - 0.001f) - 1));
		BlockPhysics.Info b = info[(j * t.nz + k) * t.nx + i];
		return b != null && b.natural;
	}

	private void smooth(Terrain t) {
		int layer = t.nx * t.nz;
		float[] h = new float[4];
		for (int k = 1; k < t.nz - 1; k++) {
			for (int i = 1; i < t.nx - 1; i++) {
				for (int j = 0; j < t.ny; j++) {
					float f = floorAt(t, i, j, k);
					if (f < 0) {
						continue;
					}
					float y = j + f;
					boolean sloped = false;
					for (int c = 0; c < 4; c++) {
						h[c] = corner(t, i, k, (c & 1) == 0 ? i - 1 : i, (c & 2) == 0 ? k - 1 : k, y);
						sloped |= Math.abs(h[c] - y) > 0.002f;
					}
					int idx = (j * t.nz + k) * t.nx + i;
					if (!sloped) {
						continue;
					}
					ramp(t, idx, h, j);
					float top = Math.max(Math.max(h[0], h[1]), Math.max(h[2], h[3]));
					if (top > j + 1.001f && j + 1 < t.ny && (info[idx + layer] == null || info[idx + layer].type == Terrain.EMPTY)) {
						t.surface[idx + layer] = t.surface[idx];
						t.strength[idx + layer] = BlockPhysics.UNBREAKABLE;
						ramp(t, idx + layer, h, j + 1);
					}
				}
			}
		}
	}

	private static void ramp(Terrain t, int idx, float[] h, int j) {
		t.type[idx] = Terrain.RAMP;
		t.ramp[idx] = new float[] {h[0] - j, h[1] - j, h[2] - j, h[3] - j};
	}

	/**
	 * Mean height of the floors meeting at a corner, counting only those that can be reached from this column by
	 * climbable steps. Every column of such a group arrives at the same answer, so the surface has no cracks.
	 */
	private float corner(Terrain t, int i, int k, int ci, int ck, float y) {
		int self = (i - ci) + (k - ck) * 2;
		for (int c = 0; c < 4; c++) {
			joined[c] = c == self;
		}
		column[self] = y;
		natural[self] = naturalAt(t, i, y, k);
		boolean more = true;
		while (more) {
			more = false;
			for (int a = 0; a < 4; a++) {
				if (!joined[a]) {
					continue;
				}
				for (int b = 0; b < 4; b++) {
					if (joined[b]) {
						continue;
					}
					int x = ci + (b & 1);
					int z = ck + (b >> 1);
					float f = floorNear(t, x, z, column[a]);
					if (Float.isNaN(f)) {
						continue;
					}
					column[b] = f;
					natural[b] = naturalAt(t, x, f, z);
					if (climbable(a, b)) {
						joined[b] = true;
						more = true;
					}
				}
			}
		}
		float sum = 0;
		int n = 0;
		for (int c = 0; c < 4; c++) {
			if (joined[c]) {
				sum += column[c];
				n++;
			}
		}
		return Math.max(y - 1, Math.min(y + 1, sum / n));
	}

	private boolean climbable(int a, int b) {
		float d = Math.abs(column[a] - column[b]);
		return d <= KERB || d <= 1.01f && natural[column[a] > column[b] ? a : b];
	}
}
