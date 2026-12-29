package dev.terraphonic.acoustics;

/** Voxel worlds described by a function, without any Minecraft involved. */
final class TestWorld {
	interface Blocks {
		/** Null means air. */
		Material at(int x, int y, int z);
	}

	private TestWorld() {
	}

	/** Covers x and z from -64 to 79 and y from -48 to 63. */
	static AcousticView view(Blocks blocks) {
		SectionSnapshot[] sections = new SectionSnapshot[AcousticView.SIZE_XZ * AcousticView.SIZE_XZ * AcousticView.SIZE_Y];
		int minXZ = -AcousticView.RADIUS_XZ;
		int minY = -AcousticView.RADIUS_Y;
		for (int sy = 0; sy < AcousticView.SIZE_Y; sy++) {
			for (int sz = 0; sz < AcousticView.SIZE_XZ; sz++) {
				for (int sx = 0; sx < AcousticView.SIZE_XZ; sx++) {
					byte[] cells = new byte[4096];
					int solid = 0;
					for (int i = 0; i < 4096; i++) {
						Material m = blocks.at((sx + minXZ) * 16 + (i & 15), (sy + minY) * 16 + (i >> 8), (sz + minXZ) * 16 + (i >> 4 & 15));
						if (m != null) {
							cells[i] = (byte) (m.ordinal() | (m.isPorous() ? 1 : 3) << 4);
							solid++;
						}
					}
					sections[AcousticView.index(sx, sy, sz)] = solid == 0 ? SectionSnapshot.EMPTY
							: new SectionSnapshot(cells, new int[BlockTraits.FEATURE_COUNT], new short[BlockTraits.FEATURE_COUNT][], new int[BlockTraits.Theme.VALUES.length], solid);
				}
			}
		}
		return new AcousticView(minXZ, minY, minXZ, sections, -64);
	}

	/** An air box from (x0,y0,z0) to (x1,y1,z1), inclusive, carved into solid material. */
	static Blocks room(int x0, int y0, int z0, int x1, int y1, int z1, Material walls) {
		return (x, y, z) -> x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1 ? null : walls;
	}

	static SourceSolver.Scene scene(AcousticView view, double x, double y, double z) {
		PropagationField field = PropagationField.build(view, x, y, z, 20, 12, true);
		ListenerEnvironment room = new EnvironmentProbe().probe(view, x, y, z, 112, 3);
		return new SourceSolver.Scene(view, field, room, x, y, z, 5, true, 0.8f, 1, false);
	}
}
