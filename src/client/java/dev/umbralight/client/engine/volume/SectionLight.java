package dev.umbralight.client.engine.volume;

import java.util.Arrays;

import org.jspecify.annotations.Nullable;

/** Working state of one volume slot. Only touched by the baker thread. */
final class SectionLight {
	/** Bounce light is solved on 2x2x2 block cells. */
	static final int HALF = 8;
	static final int HALF_VOLUME = HALF * HALF * HALF;

	@Nullable SectionVoxels voxels;
	/** Direct light per voxel: red, green, blue, flicker-weighted luminance. Null if no light reaches the section. */
	float @Nullable [] direct;
	/** Luminance-weighted direction towards the light per voxel. Same nullness as {@link #direct}. */
	float @Nullable [] directions;
	/** Light reflected by surfaces per half-resolution cell, in the layout of {@link #direct}. */
	float @Nullable [] bounce;
	/** Fraction of each half-resolution cell that is open. Null if everything is. */
	float @Nullable [] openness;

	boolean voxelsDirty;
	boolean directDirty;
	boolean finalDirty;
	/** Set if lamps were added or removed nearby, so that direct light has to be traced again in any case. */
	boolean lampsChanged;
	/** Bounds of block changes since direct light was last traced, relative to this section. Empty if min is above max. */
	final int[] changedMin = {Integer.MAX_VALUE, Integer.MAX_VALUE, Integer.MAX_VALUE};
	final int[] changedMax = {Integer.MIN_VALUE, Integer.MIN_VALUE, Integer.MIN_VALUE};

	void clearChanges() {
		this.lampsChanged = false;
		Arrays.fill(this.changedMin, Integer.MAX_VALUE);
		Arrays.fill(this.changedMax, Integer.MIN_VALUE);
	}

	void replace(SectionVoxels voxels, float[] opacity) {
		if (this.voxels == null || this.voxels.key != voxels.key) {
			this.direct = null;
			this.directions = null;
			this.bounce = null;
		}
		this.voxels = voxels;
		this.openness = voxels.codes == null ? null : measureOpenness(voxels.codes, opacity);
	}

	private static float[] measureOpenness(byte[] codes, float[] opacity) {
		float[] openness = new float[HALF_VOLUME];
		for (int at = 0; at < SectionVoxels.VOLUME; at++) {
			int cell = (at & 15) >> 1 | (at >> 5 & 7) << 3 | (at >> 9) << 6;
			openness[cell] += (1.0F - opacity[codes[at] & 255]) * 0.125F;
		}
		return openness;
	}
}
