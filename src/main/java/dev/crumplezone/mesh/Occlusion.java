package dev.crumplezone.mesh;

import java.util.Arrays;

/** Bakes soft self-shadowing into a mesh, by marching rays from every vertex through a coarse voxel copy of it. */
final class Occlusion {
	private static final double CELL = 0.055;
	private static final double REACH = 1.3;
	private static final double[][] RAYS = new double[26][3];

	static {
		// Evenly spread directions.
		for (int i = 0; i < RAYS.length; i++) {
			double y = 1 - 2 * (i + 0.5) / RAYS.length;
			double r = Math.sqrt(1 - y * y);
			double a = i * 2.399963;
			RAYS[i][0] = Math.cos(a) * r;
			RAYS[i][1] = y;
			RAYS[i][2] = Math.sin(a) * r;
		}
	}

	private Occlusion() {
	}

	static void bake(Mesh m) {
		float minX = Float.MAX_VALUE;
		float minY = Float.MAX_VALUE;
		float minZ = Float.MAX_VALUE;
		float maxX = -Float.MAX_VALUE;
		float maxY = -Float.MAX_VALUE;
		float maxZ = -Float.MAX_VALUE;

		for (int i = 0; i < m.vertexCount; i++) {
			minX = Math.min(minX, m.x[i]);
			minY = Math.min(minY, m.y[i]);
			minZ = Math.min(minZ, m.z[i]);
			maxX = Math.max(maxX, m.x[i]);
			maxY = Math.max(maxY, m.y[i]);
			maxZ = Math.max(maxZ, m.z[i]);
		}

		int w = (int) ((maxX - minX) / CELL) + 1;
		int h = (int) ((maxY - minY) / CELL) + 1;
		int d = (int) ((maxZ - minZ) / CELL) + 1;
		boolean[] solid = new boolean[w * h * d];

		for (int q = 0; q < m.quadCount; q++) {
			if (m.material[q] == Mat.GLASS.ordinal()) {
				continue;
			}

			int a = m.quads[q * 4];
			int b = m.quads[q * 4 + 1];
			int c = m.quads[q * 4 + 2];
			int e = m.quads[q * 4 + 3];
			int n = Math.min(64, (int) (m.span[q] / (CELL * 0.6)) + 1);

			for (int i = 0; i <= n; i++) {
				for (int j = 0; j <= n; j++) {
					float u = (float) i / n;
					float v = (float) j / n;
					float x = (m.x[a] * (1 - u) + m.x[b] * u) * (1 - v) + (m.x[e] * (1 - u) + m.x[c] * u) * v;
					float y = (m.y[a] * (1 - u) + m.y[b] * u) * (1 - v) + (m.y[e] * (1 - u) + m.y[c] * u) * v;
					float z = (m.z[a] * (1 - u) + m.z[b] * u) * (1 - v) + (m.z[e] * (1 - u) + m.z[c] * u) * v;
					solid[((int) ((y - minY) / CELL) * d + (int) ((z - minZ) / CELL)) * w + (int) ((x - minX) / CELL)] = true;
				}
			}
		}

		Arrays.fill(m.openness, 0);

		for (int i = 0; i < m.vertexCount; i++) {
			float nx = m.nx[i];
			float ny = m.ny[i];
			float nz = m.nz[i];
			double open = 0;
			double total = 0;

			for (double[] r : RAYS) {
				double facing = r[0] * nx + r[1] * ny + r[2] * nz;

				if (facing < 0.08) {
					continue;
				}

				total += facing;
				double lit = 1;

				for (double t = CELL * 2.2; t < REACH; t += CELL) {
					double x = m.x[i] + r[0] * t;
					double y = m.y[i] + r[1] * t;
					double z = m.z[i] + r[2] * t;

					if (y < 0) {
						// The road is there, but light gets in under the car from the sides.
						lit = 0.55;
						break;
					}

					int cx = (int) Math.floor((x - minX) / CELL);
					int cy = (int) Math.floor((y - minY) / CELL);
					int cz = (int) Math.floor((z - minZ) / CELL);

					if (cx < 0 || cy < 0 || cz < 0 || cx >= w || cy >= h || cz >= d) {
						if (r[1] >= 0) {
							break;
						}

						continue;
					}

					if (solid[(cy * d + cz) * w + cx]) {
						lit = 0.65 * t / REACH;
						break;
					}
				}

				open += facing * lit;
			}

			m.openness[i] = (float) (total > 0 ? open / total : 1);
		}

		for (int pass = 0; pass < 3; pass++) {
			smooth(m);
		}
	}

	/** Evens out the blockiness of the voxels along each surface. */
	private static void smooth(Mesh m) {
		float[] sum = new float[m.normalCount];
		float[] weight = new float[m.normalCount];

		for (int q = 0; q < m.quadCount; q++) {
			float mean = 0;

			for (int k = 0; k < 4; k++) {
				mean += m.openness[m.quads[q * 4 + k]] / 4;
			}

			for (int k = 0; k < 4; k++) {
				int id = m.normalOf[m.quads[q * 4 + k]];
				sum[id] += mean;
				weight[id]++;
			}
		}

		for (int i = 0; i < m.vertexCount; i++) {
			int id = m.normalOf[i];
			m.openness[i] = weight[id] > 0 ? sum[id] / weight[id] : m.openness[i];
		}
	}
}
