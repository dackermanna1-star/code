package dev.crumplezone.client.render;

import dev.crumplezone.client.mesh.CarMesher;
import dev.crumplezone.client.mesh.MeshData;
import dev.crumplezone.client.mesh.Skin;
import dev.crumplezone.client.mesh.WheelMesher;
import dev.crumplezone.vehicle.Fragile;
import dev.crumplezone.vehicle.VehicleCatalog;

import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

/** Rest-pose meshes, built once per vehicle type and level of detail. */
public final class CarMeshes {
	public static final int LEVELS = 3;
	private static final double[] DETAIL = {1.0, 1.9, 3.6};
	/** Distance in blocks from which each coarser level is good enough. */
	private static final double[] FROM = {0, 26, 70};
	private static final Map<String, CarMeshes> CACHE = new HashMap<>();

	public final MeshData[] body = new MeshData[LEVELS];
	public final Skin[] skin = new Skin[LEVELS];
	public final MeshData[] front = new MeshData[LEVELS];
	public final MeshData[] rear = new MeshData[LEVELS];
	public final float[][] frontNormals = new float[LEVELS][];
	public final float[][] rearNormals = new float[LEVELS][];
	/** Vertices of each lamp, by level and then by lamp (head left, head right, tail left, tail right). */
	public final int[][][] lamps = new int[LEVELS][4][];
	/** Nodes that move something visible. */
	public final boolean[] visible;

	private CarMeshes(VehicleCatalog.Model m) {
		visible = new boolean[m.lattice().nodes];
		for (int i = 0; i < LEVELS; i++) {
			body[i] = CarMesher.build(m.spec(), m.shape(), m.lattice(), DETAIL[i]);
			skin[i] = new Skin(body[i], m.lattice());
			front[i] = WheelMesher.build(m.spec(), true, DETAIL[i]);
			rear[i] = WheelMesher.build(m.spec(), false, DETAIL[i]);
			frontNormals[i] = normals(front[i]);
			rearNormals[i] = normals(rear[i]);
			for (int k = 0; k < 4; k++) {
				lamps[i][k] = lamp(body[i], Fragile.HEAD_LEFT + k);
			}
		}
		for (int b : skin[0].bone) {
			visible[b] = true;
		}
	}

	private static int[] lamp(MeshData d, int fragile) {
		int[] out = new int[d.quads * 4];
		int n = 0;
		for (int q = 0; q < d.quads; q++) {
			if (d.fragile[q] == fragile) {
				for (int k = 0; k < 4; k++) {
					out[n++] = d.q[q * 4 + k];
				}
			}
		}
		return Arrays.copyOf(out, n);
	}

	private static float[] normals(MeshData d) {
		float[] sum = new float[d.normals * 3];
		for (int q = 0; q < d.quads; q++) {
			int a = d.q[q * 4];
			int b = d.q[q * 4 + 1];
			int c = d.q[q * 4 + 2];
			int e = d.q[q * 4 + 3];
			float ux = d.x[c] - d.x[a];
			float uy = d.y[c] - d.y[a];
			float uz = d.z[c] - d.z[a];
			float vx = d.x[e] - d.x[b];
			float vy = d.y[e] - d.y[b];
			float vz = d.z[e] - d.z[b];
			for (int k = 0; k < 4; k++) {
				int n = d.normal[d.q[q * 4 + k]] * 3;
				sum[n] += uy * vz - uz * vy;
				sum[n + 1] += uz * vx - ux * vz;
				sum[n + 2] += ux * vy - uy * vx;
			}
		}
		float[] out = new float[d.verts * 3];
		for (int i = 0; i < d.verts; i++) {
			int n = d.normal[i] * 3;
			float l = (float) Math.sqrt(sum[n] * sum[n] + sum[n + 1] * sum[n + 1] + sum[n + 2] * sum[n + 2]) + 1e-9f;
			out[i * 3] = sum[n] / l;
			out[i * 3 + 1] = sum[n + 1] / l;
			out[i * 3 + 2] = sum[n + 2] / l;
		}
		return out;
	}

	public static CarMeshes of(VehicleCatalog.Model m) {
		return CACHE.computeIfAbsent(m.spec().id, k -> new CarMeshes(m));
	}

	public static int level(double distanceSq) {
		int l = 0;
		while (l + 1 < LEVELS && distanceSq > FROM[l + 1] * FROM[l + 1]) {
			l++;
		}
		return l;
	}
}
