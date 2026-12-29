package dev.umbralight.client.engine.volume;

import java.util.Arrays;

import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.PalettedContainer;
import org.jspecify.annotations.Nullable;

/** Decoded, immutable optical data of one 16x16x16 chunk section. Arrays are indexed by {@link #index}. */
final class SectionVoxels {
	static final int VOLUME = 4096;
	private static final int[] EMPTY = new int[0];

	final long key;
	/** Shape codes, 0 for open voxels. Null if the whole section is open. */
	final byte @Nullable [] codes;
	/** Self emission of the surface. Null if nothing glows. */
	final byte @Nullable [] glow;
	final byte @Nullable [] colors;
	/**
	 * Packed as {@code index | emitter << 12 | undecided << 20}. Light sources enclosed on all sides, such as the inside of
	 * a lava lake, are left out. "Undecided" ones touch the section border and nothing open inside this section.
	 */
	final int[] emitters;

	private SectionVoxels(long key, byte @Nullable [] codes, byte @Nullable [] glow, byte @Nullable [] colors, int[] emitters) {
		this.key = key;
		this.codes = codes;
		this.glow = glow;
		this.colors = colors;
		this.emitters = emitters;
	}

	/** Whether light behaves the same in both, which is true for most block changes: growing crops, spreading grass and so on. */
	boolean looksLike(SectionVoxels other) {
		return Arrays.equals(this.codes, other.codes) && Arrays.equals(this.glow, other.glow) && Arrays.equals(this.emitters, other.emitters);
	}

	static int index(int x, int y, int z) {
		return x | y << 4 | z << 8;
	}

	static SectionVoxels decode(long key, @Nullable PalettedContainer<BlockState> states, VoxelMaterials materials) {
		if (states == null) {
			return new SectionVoxels(key, null, null, null, EMPTY);
		}
		byte[] codes = new byte[VOLUME];
		byte[] glow = new byte[VOLUME];
		byte[] colors = new byte[VOLUME];
		byte[] emitterIds = new byte[VOLUME];
		boolean anyCode = false;
		boolean anyGlow = false;
		int emitterCount = 0;
		BlockState last = null;
		int material = 0;
		for (int z = 0; z < 16; z++) {
			for (int y = 0; y < 16; y++) {
				for (int x = 0; x < 16; x++) {
					BlockState state = states.get(x, y, z);
					if (state != last) {
						last = state;
						material = materials.of(state);
					}
					if (material == 0) {
						continue;
					}
					int at = index(x, y, z);
					codes[at] = (byte) VoxelMaterials.code(material);
					glow[at] = (byte) VoxelMaterials.glow(material);
					colors[at] = (byte) VoxelMaterials.mapColor(material);
					emitterIds[at] = (byte) VoxelMaterials.emitter(material);
					anyCode |= VoxelMaterials.code(material) != 0;
					anyGlow |= VoxelMaterials.glow(material) != 0;
					emitterCount += VoxelMaterials.emitter(material) != 0 ? 1 : 0;
				}
			}
		}
		int[] emitters = emitterCount == 0 ? EMPTY : collectEmitters(codes, emitterIds, emitterCount);
		return new SectionVoxels(key, anyCode ? codes : null, anyGlow ? glow : null, colors, emitters);
	}

	private static int[] collectEmitters(byte[] codes, byte[] ids, int count) {
		int[] found = new int[count];
		int size = 0;
		for (int at = 0; at < VOLUME; at++) {
			int id = ids[at];
			if (id == 0) {
				continue;
			}
			int x = at & 15;
			int y = at >> 4 & 15;
			int z = at >> 8;
			// A face is open if the neighbour neither blocks light nor belongs to the same light source.
			boolean open = x > 0 && open(codes, ids, at - 1, id) || x < 15 && open(codes, ids, at + 1, id)
				|| y > 0 && open(codes, ids, at - 16, id) || y < 15 && open(codes, ids, at + 16, id)
				|| z > 0 && open(codes, ids, at - 256, id) || z < 15 && open(codes, ids, at + 256, id);
			boolean border = x == 0 || x == 15 || y == 0 || y == 15 || z == 0 || z == 15;
			if (open) {
				found[size++] = at | id << 12;
			} else if (border) {
				found[size++] = at | id << 12 | 1 << 20;
			}
		}
		return Arrays.copyOf(found, size);
	}

	private static boolean open(byte[] codes, byte[] ids, int at, int id) {
		return ids[at] != id && (codes[at] & 255) != VoxelMaterials.CODE_FULL;
	}
}
