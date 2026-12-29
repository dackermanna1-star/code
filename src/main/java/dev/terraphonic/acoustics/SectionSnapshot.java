package dev.terraphonic.acoustics;

import net.minecraft.world.level.chunk.LevelChunkSection;

/**
 * Immutable acoustic copy of one 16x16x16 chunk section: a material byte per block, plus a small
 * random sample of the blocks that make sound of their own. Built on the client thread, then shared
 * freely with the acoustics worker.
 */
public final class SectionSnapshot {
	/** Stored sample positions per feature; enough for variety, small enough to stay cheap. */
	public static final int SAMPLES = 8;
	public static final SectionSnapshot EMPTY = new SectionSnapshot(null, new int[BlockTraits.FEATURE_COUNT], new short[BlockTraits.FEATURE_COUNT][], new int[BlockTraits.Theme.VALUES.length], 0);

	private final byte[] cells;
	private final int[] featureCounts;
	private final short[][] featureSamples;
	private final int[] themeCounts;
	/** Number of blocks that obstruct sound; zero lets rays skip the whole section. */
	public final int solidCount;

	SectionSnapshot(byte[] cells, int[] featureCounts, short[][] featureSamples, int[] themeCounts, int solidCount) {
		this.cells = cells;
		this.featureCounts = featureCounts;
		this.featureSamples = featureSamples;
		this.themeCounts = themeCounts;
		this.solidCount = solidCount;
	}

	/** Material/coverage byte at section-local coordinates; see {@link BlockTraits#cell}. */
	public int cell(int x, int y, int z) {
		return cells == null ? 0 : cells[y << 8 | z << 4 | x];
	}

	public boolean isEmpty() {
		return cells == null;
	}

	public int count(int feature) {
		return featureCounts[feature];
	}

	/** Packed local positions (y&lt;&lt;8 | z&lt;&lt;4 | x), at most {@link #SAMPLES} of them. */
	public short[] samples(int feature) {
		short[] s = featureSamples[feature];
		return s == null ? NO_SAMPLES : s;
	}

	public int theme(BlockTraits.Theme theme) {
		return themeCounts[theme.ordinal()];
	}

	private static final short[] NO_SAMPLES = new short[0];

	static SectionSnapshot capture(LevelChunkSection section, long seed) {
		if (section == null || section.hasOnlyAir()) {
			return EMPTY;
		}
		byte[] cells = new byte[4096];
		int[] counts = new int[BlockTraits.FEATURE_COUNT];
		short[][] samples = new short[BlockTraits.FEATURE_COUNT][];
		int[] themes = new int[BlockTraits.Theme.VALUES.length];
		int solid = 0;
		int rng = (int) (seed * 0x9E3779B1L) | 1;
		int index = 0;
		for (int y = 0; y < 16; y++) {
			for (int z = 0; z < 16; z++) {
				for (int x = 0; x < 16; x++, index++) {
					int traits = BlockTraits.of(section.getBlockState(x, y, z));
					if (traits == 0) {
						continue;
					}
					cells[index] = BlockTraits.cell(traits);
					if (BlockTraits.coverage(traits) >= 2 || BlockTraits.material(traits) != Material.AIR) {
						solid++;
					}
					themes[BlockTraits.theme(traits).ordinal()]++;
					int feature = BlockTraits.feature(traits);
					if (feature == BlockTraits.FEATURE_NONE) {
						continue;
					}
					if ((feature == BlockTraits.FEATURE_WATER_STILL || feature == BlockTraits.FEATURE_LAVA) && y < 15
							&& !section.getBlockState(x, y + 1, z).getFluidState().isEmpty()) {
						continue; // only the surface makes noise
					}
					int seen = ++counts[feature];
					short[] kept = samples[feature];
					if (kept == null) {
						kept = samples[feature] = new short[SAMPLES];
					}
					// Reservoir sampling: every candidate ends up kept with equal probability.
					if (seen <= SAMPLES) {
						kept[seen - 1] = (short) index;
					} else {
						rng ^= rng << 13;
						rng ^= rng >>> 17;
						rng ^= rng << 5;
						int slot = (rng & 0x7FFFFFFF) % seen;
						if (slot < SAMPLES) {
							kept[slot] = (short) index;
						}
					}
				}
			}
		}
		for (int f = 0; f < samples.length; f++) {
			if (samples[f] != null && counts[f] < SAMPLES) {
				samples[f] = java.util.Arrays.copyOf(samples[f], counts[f]);
			}
		}
		return new SectionSnapshot(cells, counts, samples, themes, solid);
	}
}
