package dev.crumplezone.mesh;

import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

/** Quad mesh with per-quad finish and part, and shared smoothing groups for normals. */
public final class Mesh {
	public final int vertexCount, quadCount;
	public final float[] x, y, z, u, v;
	/** Rest-pose normals. */
	public final float[] nx, ny, nz;
	/** Which shared normal each vertex takes; vertices that meet smoothly share one. */
	public final int[] normalOf;
	public final int normalCount;
	public final int[] quads;
	public final byte[] material, part;
	public final byte[] vertexPart;
	/** Longest diagonal of each quad at rest, for spotting torn metal. */
	public final float[] span;
	/** Flags such as which lamp a quad belongs to. */
	public final byte[] tag;
	/** How much of the sky each vertex can see past the rest of the car, 0 to 1. */
	public final float[] openness;

	Mesh(MeshBuilder b) {
		this.vertexCount = b.vertexCount;
		this.quadCount = b.quadCount;
		this.x = Arrays.copyOf(b.x, this.vertexCount);
		this.y = Arrays.copyOf(b.y, this.vertexCount);
		this.z = Arrays.copyOf(b.z, this.vertexCount);
		this.u = Arrays.copyOf(b.u, this.vertexCount);
		this.v = Arrays.copyOf(b.v, this.vertexCount);
		this.vertexPart = Arrays.copyOf(b.vertexPart, this.vertexCount);
		this.quads = Arrays.copyOf(b.quads, this.quadCount * 4);
		this.material = Arrays.copyOf(b.material, this.quadCount);
		this.part = Arrays.copyOf(b.part, this.quadCount);
		this.tag = Arrays.copyOf(b.tag, this.quadCount);
		this.span = new float[this.quadCount];
		this.nx = new float[this.vertexCount];
		this.ny = new float[this.vertexCount];
		this.nz = new float[this.vertexCount];
		this.normalOf = new int[this.vertexCount];
		float[] n = new float[3];

		for (int q = 0; q < this.quadCount; q++) {
			faceNormal(this.quads, q, this.x, this.y, this.z, n);

			for (int k = 0; k < 4; k++) {
				int i = this.quads[q * 4 + k];
				this.nx[i] += n[0];
				this.ny[i] += n[1];
				this.nz[i] += n[2];
			}

			this.span[q] = Math.max(this.distance(q, 0, 2), this.distance(q, 1, 3));
		}

		for (int i = 0; i < this.vertexCount; i++) {
			this.normalise(i);
		}

		this.normalCount = this.weld();
		this.openness = new float[this.vertexCount];
		Occlusion.bake(this);
	}

	private float distance(int q, int a, int b) {
		int i = this.quads[q * 4 + a];
		int j = this.quads[q * 4 + b];
		float dx = this.x[i] - this.x[j];
		float dy = this.y[i] - this.y[j];
		float dz = this.z[i] - this.z[j];
		return (float) Math.sqrt(dx * dx + dy * dy + dz * dz);
	}

	private void normalise(int i) {
		float l = (float) Math.sqrt(this.nx[i] * this.nx[i] + this.ny[i] * this.ny[i] + this.nz[i] * this.nz[i]) + 1e-12f;
		this.nx[i] /= l;
		this.ny[i] /= l;
		this.nz[i] /= l;
	}

	/** Groups coincident vertices of a part whose surfaces continue into one another. */
	private int weld() {
		Map<Long, int[]> buckets = new HashMap<>();
		int count = 0;
		int[] owner = new int[this.vertexCount];

		for (int i = 0; i < this.vertexCount; i++) {
			long key = Math.round(this.x[i] * 700.0) * 73856093L ^ Math.round(this.y[i] * 700.0) * 19349663L ^ Math.round(this.z[i] * 700.0) * 83492791L
					^ this.vertexPart[i] * 2654435761L;
			int[] group = buckets.get(key);
			int found = -1;

			if (group != null) {
				for (int g : group) {
					int o = owner[g];

					if (this.nx[o] * this.nx[i] + this.ny[o] * this.ny[i] + this.nz[o] * this.nz[i] > 0.74f) {
						found = g;
						break;
					}
				}
			}

			if (found < 0) {
				found = count++;
				owner[found] = i;
				group = group == null ? new int[1] : Arrays.copyOf(group, group.length + 1);
				group[group.length - 1] = found;
				buckets.put(key, group);
			}

			this.normalOf[i] = found;
		}

		return count;
	}

	/** Area-weighted normal of a quad from its diagonals. */
	static void faceNormal(int[] quads, int q, float[] x, float[] y, float[] z, float[] out) {
		int a = quads[q * 4];
		int b = quads[q * 4 + 1];
		int c = quads[q * 4 + 2];
		int d = quads[q * 4 + 3];
		float ux = x[c] - x[a];
		float uy = y[c] - y[a];
		float uz = z[c] - z[a];
		float vx = x[d] - x[b];
		float vy = y[d] - y[b];
		float vz = z[d] - z[b];
		out[0] = uy * vz - uz * vy;
		out[1] = uz * vx - ux * vz;
		out[2] = ux * vy - uy * vx;
	}
}
