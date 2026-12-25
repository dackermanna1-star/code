package net.alicemod.client.rig;

import org.joml.Vector3f;

/** The flared hem of her tunic. Its front and back are pushed out by whichever leg moves there. */
public final class SkirtMesh {
	private static final int COLUMNS = 20;
	/** y below the hip, half width, half depth, shade. */
	private static final float[][] RINGS = {
		{2.0f, 3.42f, 2.02f, 0.75f}, {0.9f, 3.72f, 2.28f, 0.95f}, {-1.0f, 4.05f, 2.6f, 1.0f}, {-2.9f, 4.35f, 2.9f, 1.0f}, {-4.5f, 4.6f, 3.15f, 1.0f},
	};
	private static final float[] PX = new float[COLUMNS];
	private static final float[] PZ = new float[COLUMNS];
	private static final float[] PU = new float[COLUMNS + 1];

	static {
		// Rounded rectangle, starting at her right-back corner and running over the front.
		int[] perSide = {4, 6, 4, 6};
		int i = 0;
		float u = 0.0f;
		for (int side = 0; side < 4; side++) {
			for (int k = 0; k < perSide[side]; k++) {
				float t = (k + 0.5f) / perSide[side] * 2.0f - 1.0f;
				switch (side) {
					case 0 -> {
						PX[i] = -1.0f;
						PZ[i] = t;
					}
					case 1 -> {
						PX[i] = t;
						PZ[i] = 1.0f;
					}
					case 2 -> {
						PX[i] = 1.0f;
						PZ[i] = -t;
					}
					default -> {
						PX[i] = -t;
						PZ[i] = -1.0f;
					}
				}
				PU[i] = u + (k + 0.5f) / perSide[side] * (side % 2 == 0 ? Atlas.SKIRT.depth() : Atlas.SKIRT.width());
				i++;
			}
			u += side % 2 == 0 ? Atlas.SKIRT.depth() : Atlas.SKIRT.width();
		}
		PU[COLUMNS] = u;
	}

	private SkirtMesh() {
	}

	public static void emit(MeshWriter out, Skeleton s, float swayX, float swayZ) {
		out.bone(s.pelvis);
		Vector3f[][] points = new Vector3f[RINGS.length][COLUMNS];
		Vector3f[][] normals = new Vector3f[RINGS.length][COLUMNS];
		for (int r = 0; r < RINGS.length; r++) {
			float t = r / (float) (RINGS.length - 1);
			for (int c = 0; c < COLUMNS; c++) {
				float fold = 1.0f + 0.03f * t * ((c & 1) == 0 ? 1.0f : -1.0f);
				float x = PX[c] * RINGS[r][1] * fold;
				float z = PZ[c] * RINGS[r][2] * fold;
				float y = RINGS[r][0];
				// Blend the two leg angles across the width of the skirt.
				float left = Math.clamp(PX[c] * 0.5f + 0.5f, 0.0f, 1.0f);
				float swing = s.rightLegSwing * (1.0f - left) + s.leftLegSwing * left;
				// The cloth facing the raised leg goes with it, the far side hangs, the sides are in between.
				float facing = swing > 0.0f ? PZ[c] * 0.5f + 0.5f : 0.5f - PZ[c] * 0.5f;
				float seated = Math.clamp((Math.abs(swing) - 55.0f) / 40.0f, 0.0f, 1.0f);
				float share = facing * facing * (3.0f - 2.0f * facing);
				share += (1.0f - share) * seated * 0.45f;
				float angle = swing * share * Math.min(1.0f, t * 1.6f) * (float) (Math.PI / 180.0);
				float cos = (float) Math.cos(angle);
				float sin = (float) Math.sin(angle);
				float ny = y * cos + z * sin;
				float nz = -y * sin + z * cos;
				points[r][c] = new Vector3f(x + swayX * t * t, ny, nz + swayZ * t * t);
				normals[r][c] = new Vector3f(PX[c] * Math.abs(PX[c]) * 1.3f, 0.18f, PZ[c] * Math.abs(PZ[c]) * 1.3f).rotateX(-angle).normalize();
			}
		}
		for (int r = 0; r < RINGS.length - 1; r++) {
			for (int c = 0; c < COLUMNS; c++) {
				int n = (c + 1) % COLUMNS;
				float u0 = PU[c];
				float u1 = c == COLUMNS - 1 ? PU[COLUMNS] : PU[n];
				vertex(out, points[r][c], normals[r][c], u0, r, 1.0f, 1.0f);
				vertex(out, points[r + 1][c], normals[r + 1][c], u0, r + 1, 1.0f, 1.0f);
				vertex(out, points[r + 1][n], normals[r + 1][n], u1, r + 1, 1.0f, 1.0f);
				vertex(out, points[r][n], normals[r][n], u1, r, 1.0f, 1.0f);
				// Inside of the cloth.
				vertex(out, points[r][n], normals[r][n], u1, r, -1.0f, 0.55f);
				vertex(out, points[r + 1][n], normals[r + 1][n], u1, r + 1, -1.0f, 0.55f);
				vertex(out, points[r + 1][c], normals[r + 1][c], u0, r + 1, -1.0f, 0.55f);
				vertex(out, points[r][c], normals[r][c], u0, r, -1.0f, 0.55f);
			}
		}
	}

	private static void vertex(MeshWriter out, Vector3f p, Vector3f n, float u, int ring, float side, float shade) {
		float tu = (Atlas.SKIRT.x() + u * Atlas.DENSITY) / Atlas.SIZE;
		float tv = (Atlas.SKIRT.y() + 0.5f + ring / (float) (RINGS.length - 1) * 47.0f) / Atlas.SIZE;
		out.vertex(p.x, p.y, p.z, tu, tv, n.x * side, n.y * side, n.z * side, RINGS[ring][3] * shade);
	}
}
