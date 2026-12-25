package dev.crumplezone.mesh;

import java.util.Arrays;

import dev.crumplezone.car.Part;

/** Assembles meshes from parametric patches, boxes and lathed profiles. */
public final class MeshBuilder {
	/** Maps patch parameters in [0, 1] to a point. */
	public interface Patch {
		double[] at(double u, double v);
	}

	float[] x = new float[4096], y = new float[4096], z = new float[4096], u = new float[4096], v = new float[4096];
	byte[] vertexPart = new byte[4096];
	int[] quads = new int[16384];
	byte[] material = new byte[4096], part = new byte[4096], tag = new byte[4096];
	int vertexCount, quadCount;

	private Part currentPart = Part.SHELL;
	private int currentTag;
	/** Texture rectangle {u0, v0, u1, v1} for textured finishes. */
	private double[] uv = {0, 0, 1, 1};
	private double[] inside = {0, 0.55, 0};

	public MeshBuilder part(Part p) {
		this.currentPart = p;
		return this;
	}

	public MeshBuilder tag(int t) {
		this.currentTag = t;
		return this;
	}

	public MeshBuilder uv(double[] rect) {
		this.uv = rect;
		return this;
	}

	/** Sets the point that patches must face away from. */
	public MeshBuilder inside(double ix, double iy, double iz) {
		this.inside = new double[] {ix, iy, iz};
		return this;
	}

	public int vertex(double px, double py, double pz, double tu, double tv) {
		if (this.vertexCount == this.x.length) {
			int n = this.vertexCount * 2;
			this.x = Arrays.copyOf(this.x, n);
			this.y = Arrays.copyOf(this.y, n);
			this.z = Arrays.copyOf(this.z, n);
			this.u = Arrays.copyOf(this.u, n);
			this.v = Arrays.copyOf(this.v, n);
			this.vertexPart = Arrays.copyOf(this.vertexPart, n);
		}

		int i = this.vertexCount++;
		this.x[i] = (float) px;
		this.y[i] = (float) py;
		this.z[i] = (float) pz;
		this.u[i] = (float) tu;
		this.v[i] = (float) tv;
		this.vertexPart[i] = (byte) this.currentPart.ordinal();
		return i;
	}

	public void quad(int a, int b, int c, int d, Mat m) {
		if (this.quadCount == this.material.length) {
			int n = this.quadCount * 2;
			this.quads = Arrays.copyOf(this.quads, n * 4);
			this.material = Arrays.copyOf(this.material, n);
			this.part = Arrays.copyOf(this.part, n);
			this.tag = Arrays.copyOf(this.tag, n);
		}

		int q = this.quadCount++;
		this.quads[q * 4] = a;
		this.quads[q * 4 + 1] = b;
		this.quads[q * 4 + 2] = c;
		this.quads[q * 4 + 3] = d;
		this.material[q] = (byte) m.ordinal();
		this.part[q] = (byte) this.currentPart.ordinal();
		this.tag[q] = (byte) this.currentTag;
	}

	private static double[] even(int n) {
		double[] t = new double[n + 1];

		for (int i = 0; i <= n; i++) {
			t[i] = (double) i / n;
		}

		return t;
	}

	public void patch(Mat m, int nu, int nv, Patch p) {
		this.patch(m, even(nu), even(nv), p);
	}

	/** Tessellates a patch at the given parameters, facing it away from the inside point. */
	public void patch(Mat m, double[] us, double[] vs, Patch p) {
		int base = this.vertexCount;
		int nu = us.length;
		int nv = vs.length;

		for (double vv : vs) {
			for (double uu : us) {
				double[] q = p.at(uu, vv);
				double tu = m.textured ? this.uv[0] + (this.uv[2] - this.uv[0]) * uu : q[0] + q[2];
				double tv = m.textured ? this.uv[1] + (this.uv[3] - this.uv[1]) * vv : q[1] + q[0] * 0.3;
				this.vertex(q[0], q[1], q[2], tu, tv);
			}
		}

		double facing = 0;
		float[] n = new float[3];
		int first = this.quadCount;

		for (int j = 0; j + 1 < nv; j++) {
			for (int i = 0; i + 1 < nu; i++) {
				int a = base + j * nu + i;
				this.quad(a, a + 1, a + nu + 1, a + nu, m);
				Mesh.faceNormal(this.quads, this.quadCount - 1, this.x, this.y, this.z, n);
				facing += n[0] * (this.x[a] - this.inside[0]) + n[1] * (this.y[a] - this.inside[1]) + n[2] * (this.z[a] - this.inside[2]);
			}
		}

		if (facing < 0) {
			for (int q = first; q < this.quadCount; q++) {
				int t = this.quads[q * 4 + 1];
				this.quads[q * 4 + 1] = this.quads[q * 4 + 3];
				this.quads[q * 4 + 3] = t;
			}
		}
	}

	/** The same patch on both sides of the car. */
	public void mirrored(Mat m, double[] us, double[] vs, Patch p, Part left, Part right) {
		double[] keep = this.inside;
		this.part(left).patch(m, us, vs, p);
		this.inside = new double[] {-keep[0], keep[1], keep[2]};
		this.part(right).patch(m, us, vs, (a, b) -> mirror(p.at(a, b)));
		this.inside = keep;
	}

	public void mirrored(Mat m, int nu, int nv, Patch p, Part left, Part right) {
		this.mirrored(m, even(nu), even(nv), p, left, right);
	}

	static double[] mirror(double[] p) {
		return new double[] {-p[0], p[1], p[2]};
	}

	/** Box with rounded-looking bevelled edges, optionally tilted about the x axis. */
	public void box(Mat m, double cx, double cy, double cz, double sx, double sy, double sz, double bevel, double tilt) {
		double[] keep = this.inside;
		this.inside = new double[] {cx, cy, cz};
		double cos = Math.cos(tilt);
		double sin = Math.sin(tilt);
		double hx = sx / 2;
		double hy = sy / 2;
		double hz = sz / 2;
		double b = Math.min(bevel, Math.min(hx, Math.min(hy, hz)) * 0.95);
		double[] t = b > 0 ? new double[] {0, 0.12, 0.88, 1} : new double[] {0, 1};

		for (int axis = 0; axis < 3; axis++) {
			for (int s = -1; s <= 1; s += 2) {
				int ax = axis;
				int sign = s;
				this.patch(m, t, t, (p, q) -> {
					double a = p * 2 - 1;
					double c = q * 2 - 1;
					double[] d = ax == 0 ? new double[] {sign, a, c} : ax == 1 ? new double[] {a, sign, c} : new double[] {a, c, sign};
					double ex = d[0] * hx;
					double ey = d[1] * hy;
					double ez = d[2] * hz;

					if (b > 0) {
						// Pull the rim of each face in so that neighbouring faces meet in a soft edge.
						boolean ua = Math.abs(a) > 0.99;
						boolean uc = Math.abs(c) > 0.99;
						double in = 0.35 * b;

						if (ua || uc) {
							ex -= d[0] * in;
							ey -= d[1] * in;
							ez -= d[2] * in;
						}
					}

					return new double[] {cx + ex, cy + ey * cos - ez * sin, cz + ey * sin + ez * cos};
				});
			}
		}

		this.inside = keep;
	}

	/** Surface of revolution about the x axis; the profile is alternating x, radius. */
	public void lathe(Mat m, int segments, double... profile) {
		int n = profile.length / 2;
		int base = this.vertexCount;

		for (int i = 0; i < n; i++) {
			for (int s = 0; s <= segments; s++) {
				double a = 2 * Math.PI * s / segments;
				double r = profile[i * 2 + 1];
				double tu = m.textured ? this.uv[0] + (this.uv[2] - this.uv[0]) * (s % 2) : a * r;
				double tv = m.textured ? this.uv[1] + (this.uv[3] - this.uv[1]) * i / (n - 1) : profile[i * 2];
				this.vertex(profile[i * 2], r * Math.cos(a), r * Math.sin(a), tu, tv);
			}
		}

		for (int i = 0; i + 1 < n; i++) {
			for (int s = 0; s < segments; s++) {
				int a = base + i * (segments + 1) + s;
				this.quad(a, a + 1, a + segments + 2, a + segments + 1, m);
			}
		}
	}

	public Mesh build() {
		return new Mesh(this);
	}
}
