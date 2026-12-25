package dev.crumplezone.client.mesh;

import java.util.Arrays;

/** Quad mesh in rest pose. */
public final class MeshData {
	/** Quad kinds: which light or window a quad belongs to. */
	public static final byte PLAIN = 0;
	public static final byte WINDOW = 1;
	public static final byte HEADLAMP = 2;
	public static final byte TAILLAMP = 3;

	public int verts;
	public float[] x = new float[4096];
	public float[] y = new float[4096];
	public float[] z = new float[4096];
	public float[] u = new float[4096];
	public float[] v = new float[4096];
	/** RGB tint; the top byte is 1 when the tint is multiplied by the vehicle's paint colour. */
	public int[] tint = new int[4096];
	public int[] part = new int[4096];
	/** Vertices that share a normal. */
	public int[] normal = new int[4096];
	public int normals;

	/** Range of vertices that turn with the steering wheel, and three of them spread around its rim. */
	public int steerFrom;
	public int steerTo;
	public final int[] steerRim = new int[3];

	public int quads;
	public int[] q = new int[16384];
	public byte[] kind = new byte[4096];
	/** Index of the fragile piece this quad belongs to, or -1. */
	public byte[] fragile = new byte[4096];

	int vert(double px, double py, double pz, double pu, double pv, int tint, int part, int normal) {
		if (verts == x.length) {
			int n = verts * 2;
			x = Arrays.copyOf(x, n);
			y = Arrays.copyOf(y, n);
			z = Arrays.copyOf(z, n);
			u = Arrays.copyOf(u, n);
			v = Arrays.copyOf(v, n);
			this.tint = Arrays.copyOf(this.tint, n);
			this.part = Arrays.copyOf(this.part, n);
			this.normal = Arrays.copyOf(this.normal, n);
		}
		x[verts] = (float) px;
		y[verts] = (float) py;
		z[verts] = (float) pz;
		u[verts] = (float) pu;
		v[verts] = (float) pv;
		this.tint[verts] = tint;
		this.part[verts] = part;
		this.normal[verts] = normal;
		normals = Math.max(normals, normal + 1);
		return verts++;
	}

	void quad(int a, int b, int c, int d, byte kind, int fragile) {
		if (quads == this.kind.length) {
			this.kind = Arrays.copyOf(this.kind, quads * 2);
			this.fragile = Arrays.copyOf(this.fragile, quads * 2);
			q = Arrays.copyOf(q, quads * 8);
		}
		int o = quads * 4;
		q[o] = a;
		q[o + 1] = b;
		q[o + 2] = c;
		q[o + 3] = d;
		this.kind[quads] = kind;
		this.fragile[quads++] = (byte) fragile;
	}

	public int tile(int quad) {
		int a = q[quad * 4];
		return (int) (v[a] * 8) * 8 + (int) (u[a] * 8);
	}
}
