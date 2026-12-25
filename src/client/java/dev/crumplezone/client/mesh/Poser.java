package dev.crumplezone.client.mesh;

import dev.crumplezone.physics.Lattice;

/** Deforms a mesh to match the current node positions. One instance per vehicle and mesh; buffers are reused. */
public final class Poser {
	private final MeshData mesh;
	private final Skin skin;
	private final Lattice lattice;

	public final float[] x;
	public final float[] y;
	public final float[] z;
	public final float[] nx;
	public final float[] ny;
	public final float[] nz;
	/** 0 pristine .. 1 wrecked, per vertex. */
	public final float[] damage;
	public final boolean[] hidden;
	/** Radians the steering wheel is turned to the left. */
	public float steer;
	private final float[] ax;
	private final float[] ay;
	private final float[] az;
	private final float[] restEdge;
	private final float[] wrinkle;
	private final double[] frame = new double[9];
	/** Vertices and quads that still belong to this vehicle. */
	private boolean[] seen;
	private int[] liveVerts;
	private int[] liveQuads;
	private int[] liveNormals;

	public Poser(MeshData mesh, Skin skin, Lattice lattice) {
		this.mesh = mesh;
		this.skin = skin;
		this.lattice = lattice;
		int n = mesh.verts;
		x = new float[n];
		y = new float[n];
		z = new float[n];
		nx = new float[n];
		ny = new float[n];
		nz = new float[n];
		damage = new float[n];
		hidden = new boolean[mesh.quads];
		ax = new float[mesh.normals];
		ay = new float[mesh.normals];
		az = new float[mesh.normals];
		restEdge = new float[mesh.quads];
		for (int i = 0; i < mesh.quads; i++) {
			restEdge[i] = edge(mesh.x, mesh.y, mesh.z, i);
		}
		wrinkle = new float[n];
		for (int i = 0; i < n; i++) {
			wrinkle[i] = (float) crease(mesh.x[i], mesh.y[i], mesh.z[i]);
		}
	}

	private float edge(float[] x, float[] y, float[] z, int quad) {
		float worst = 0;
		for (int k = 0; k < 4; k++) {
			int a = mesh.q[quad * 4 + k];
			int b = mesh.q[quad * 4 + (k + 1 & 3)];
			float dx = x[a] - x[b];
			float dy = y[a] - y[b];
			float dz = z[a] - z[b];
			worst = Math.max(worst, dx * dx + dy * dy + dz * dz);
		}
		return worst;
	}

	/** Folded-metal pattern: sharp ridges at two scales. */
	private static double crease(double x, double y, double z) {
		double a = tri(x * 3.1 + y * 5.3 + z * 7.7) + tri(x * 6.7 - y * 9.1 + z * 4.3 + 0.37);
		double b = tri(x * 13.3 + y * 11.9 - z * 15.1 + 0.71) + tri(-x * 17.9 + y * 14.2 + z * 10.7 + 0.13);
		return a * 0.6 + b * 0.35;
	}

	private static double tri(double t) {
		t -= Math.floor(t);
		return 4 * Math.abs(t - 0.5) - 1;
	}

	/** How badly the metal around each node has been bent, from positions alone. */
	public static void nodeDamage(Lattice l, float[] px, float[] py, float[] pz, boolean[] on, float[] out) {
		java.util.Arrays.fill(out, 0);
		for (int b = 0; b < l.beams; b++) {
			if (l.beamType[b] != Lattice.NORMAL || l.beamLatch[b] >= 0) {
				continue;
			}
			int i = l.beamA[b];
			int j = l.beamB[b];
			if (l.nodePart[i] != l.nodePart[j] || !on[i] || !on[j]) {
				continue;
			}
			float dx = px[i] - px[j];
			float dy = py[i] - py[j];
			float dz = pz[i] - pz[j];
			float s = (float) Math.abs(Math.sqrt(dx * dx + dy * dy + dz * dz) / l.rest[b] - 1) - 0.025f;
			if (s > 0) {
				s = Math.min(1, s * 2.6f);
				out[i] = Math.max(out[i], s);
				out[j] = Math.max(out[j], s);
			}
		}
	}

	/** Quads worth drawing, by index. Some of them may still be {@link #hidden}. */
	public int[] quads() {
		return liveQuads;
	}

	private void select(boolean[] on) {
		if (seen != null && java.util.Arrays.equals(seen, on)) {
			return;
		}
		seen = on.clone();
		int n = 0;
		int[] v = new int[mesh.verts];
		for (int i = 0; i < mesh.verts; i++) {
			if (on[skin.bone[i * Skin.K]]) {
				v[n++] = i;
			}
		}
		liveVerts = java.util.Arrays.copyOf(v, n);
		n = 0;
		int[] q = new int[mesh.quads];
		boolean[] normal = new boolean[mesh.normals];
		for (int i = 0; i < mesh.quads; i++) {
			hidden[i] = true;
			if (on[skin.bone[mesh.q[i * 4] * Skin.K]]) {
				q[n++] = i;
				for (int k = 0; k < 4; k++) {
					normal[mesh.normal[mesh.q[i * 4 + k]]] = true;
				}
			}
		}
		liveQuads = java.util.Arrays.copyOf(q, n);
		n = 0;
		int[] m = new int[mesh.normals];
		for (int i = 0; i < mesh.normals; i++) {
			if (normal[i]) {
				m[n++] = i;
			}
		}
		liveNormals = java.util.Arrays.copyOf(m, n);
	}

	public void pose(float[] px, float[] py, float[] pz, boolean[] on, float[] nodeDamage) {
		final int k = Skin.K;
		final int[] bone = skin.bone;
		final float[] weight = skin.weight;
		select(on);
		for (int i : liveVerts) {
			float sx = 0;
			float sy = 0;
			float sz = 0;
			float d = 0;
			int o = i * k;
			for (int q = 0; q < k; q++) {
				int b = bone[o + q];
				float w = weight[o + q];
				sx += w * px[b];
				sy += w * py[b];
				sz += w * pz[b];
				d += Math.abs(w) * nodeDamage[b];
			}
			if (skin.hasOffset[i]) {
				int a = bone[o];
				int b = bone[o + 1];
				int c = bone[o + 2];
				Skin.frame(px[a], py[a], pz[a], px[b], py[b], pz[b], px[c], py[c], pz[c], frame);
				float u = skin.offset[i * 3];
				float v = skin.offset[i * 3 + 1];
				float w = skin.offset[i * 3 + 2];
				sx += (float) (frame[0] * u + frame[3] * v + frame[6] * w);
				sy += (float) (frame[1] * u + frame[4] * v + frame[7] * w);
				sz += (float) (frame[2] * u + frame[5] * v + frame[8] * w);
			}
			x[i] = sx;
			y[i] = sy;
			z[i] = sz;
			damage[i] = Math.min(1, d);
		}
		if (steer != 0 && mesh.steerTo > mesh.steerFrom && on[skin.bone[mesh.steerFrom * k]]) {
			turnSteeringWheel();
		}
		normals();
		boolean bent = false;
		for (int i : liveVerts) {
			float d = damage[i];
			if (d > 0.02f) {
				float a = d * 0.036f * wrinkle[i];
				x[i] += nx[i] * a;
				y[i] += ny[i] * a;
				z[i] += nz[i] * a;
				bent = true;
			}
		}
		if (bent) {
			normals();
		}
		for (int i : liveQuads) {
			hidden[i] = bent && edge(x, y, z, i) > restEdge[i] * 7 + 0.02f;
		}
	}

	/** Spins the wheel about whatever its middle and axis have become. */
	private void turnSteeringWheel() {
		int a = mesh.steerRim[0];
		int b = mesh.steerRim[1];
		int c = mesh.steerRim[2];
		float cx = (x[a] + x[b] + x[c]) / 3;
		float cy = (y[a] + y[b] + y[c]) / 3;
		float cz = (z[a] + z[b] + z[c]) / 3;
		float ux = x[b] - x[a];
		float uy = y[b] - y[a];
		float uz = z[b] - z[a];
		float vx = x[c] - x[a];
		float vy = y[c] - y[a];
		float vz = z[c] - z[a];
		float kx = uy * vz - uz * vy;
		float ky = uz * vx - ux * vz;
		float kz = ux * vy - uy * vx;
		float l = (float) Math.sqrt(kx * kx + ky * ky + kz * kz);
		if (l < 1e-6f) {
			return;
		}
		kx /= l;
		ky /= l;
		kz /= l;
		float cos = (float) Math.cos(steer);
		float sin = (float) Math.sin(steer);
		for (int i = mesh.steerFrom; i < mesh.steerTo; i++) {
			float dx = x[i] - cx;
			float dy = y[i] - cy;
			float dz = z[i] - cz;
			float dot = (kx * dx + ky * dy + kz * dz) * (1 - cos);
			x[i] = cx + dx * cos + (ky * dz - kz * dy) * sin + kx * dot;
			y[i] = cy + dy * cos + (kz * dx - kx * dz) * sin + ky * dot;
			z[i] = cz + dz * cos + (kx * dy - ky * dx) * sin + kz * dot;
		}
	}

	private void normals() {
		for (int i : liveNormals) {
			ax[i] = ay[i] = az[i] = 0;
		}
		int[] q = mesh.q;
		int[] nid = mesh.normal;
		for (int i : liveQuads) {
			int a = q[i * 4];
			int b = q[i * 4 + 1];
			int c = q[i * 4 + 2];
			int d = q[i * 4 + 3];
			float ux = x[c] - x[a];
			float uy = y[c] - y[a];
			float uz = z[c] - z[a];
			float vx = x[d] - x[b];
			float vy = y[d] - y[b];
			float vz = z[d] - z[b];
			float cx = uy * vz - uz * vy;
			float cy = uz * vx - ux * vz;
			float cz = ux * vy - uy * vx;
			for (int e = 0; e < 4; e++) {
				int id = nid[q[i * 4 + e]];
				ax[id] += cx;
				ay[id] += cy;
				az[id] += cz;
			}
		}
		for (int i : liveNormals) {
			float l = (float) Math.sqrt(ax[i] * ax[i] + ay[i] * ay[i] + az[i] * az[i]);
			if (l > 1e-12f) {
				l = 1 / l;
				ax[i] *= l;
				ay[i] *= l;
				az[i] *= l;
			} else {
				ay[i] = 1;
			}
		}
		for (int i : liveVerts) {
			int id = nid[i];
			nx[i] = ax[id];
			ny[i] = ay[id];
			nz[i] = az[id];
		}
	}
}
