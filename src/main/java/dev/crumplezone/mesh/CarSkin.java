package dev.crumplezone.mesh;

import java.util.Arrays;

import dev.crumplezone.car.CarModel;
import dev.crumplezone.car.Part;
import dev.crumplezone.physics.Structure;

/**
 * Binds a car's visual mesh to its structural nodes and deforms it. Every node gets a local deformation estimated from
 * its neighbours; vertices blend the few nearest ones, and crushed areas pick up creases finer than the node spacing.
 */
public final class CarSkin {
	private static final int BONES = 4;

	public final CarModel model;
	public final Mesh mesh;
	private final int[] bone;
	private final float[] weight, offX, offY, offZ;
	private final float[] noise;
	private final int[][] neighbours;

	public CarSkin(CarModel model, Mesh mesh) {
		this.model = model;
		this.mesh = mesh;
		int n = mesh.vertexCount;
		this.bone = new int[n * BONES];
		this.weight = new float[n * BONES];
		this.offX = new float[n * BONES];
		this.offY = new float[n * BONES];
		this.offZ = new float[n * BONES];
		this.noise = new float[n];
		this.bind();
		this.neighbours = this.findNeighbours();
	}

	private void bind() {
		Structure s = this.model.structure;
		Mesh m = this.mesh;
		int[] best = new int[BONES + 1];
		double[] dist = new double[BONES + 1];

		for (int i = 0; i < m.vertexCount; i++) {
			Arrays.fill(best, -1);
			Arrays.fill(dist, Double.MAX_VALUE);

			for (int k = 0; k < s.nodeCount; k++) {
				if (s.group[k] != m.vertexPart[i] || this.model.mountNodes.get(k)) {
					continue;
				}

				double dx = m.x[i] - s.x[k];
				double dy = m.y[i] - s.y[k];
				double dz = m.z[i] - s.z[k];
				double d = Math.sqrt(dx * dx + dy * dy + dz * dz);

				if (s.group[k] == Part.SHELL.ordinal() && !this.model.outerNodes.get(k)) {
					d = d * 1.5 + 0.05;
				}

				for (int j = 0; j <= BONES; j++) {
					if (d < dist[j]) {
						for (int t = BONES; t > j; t--) {
							dist[t] = dist[t - 1];
							best[t] = best[t - 1];
						}

						dist[j] = d;
						best[j] = k;
						break;
					}
				}
			}

			// Weights reach zero at the distance of the first node left out, so bindings change without a seam.
			double reach = best[BONES] >= 0 ? dist[BONES] * 1.02 + 0.02 : dist[0] * 3 + 1;
			double sum = 0;

			for (int j = 0; j < BONES; j++) {
				double w = best[j] < 0 ? 0 : Math.max(0, 1 - dist[j] / reach);
				w = w * w / (dist[j] * dist[j] + 0.01);
				dist[j] = best[j] < 0 ? 0 : w;
				sum += dist[j];
			}

			for (int j = 0; j < BONES; j++) {
				int k = Math.max(0, best[j]);
				int at = i * BONES + j;
				this.bone[at] = k;
				this.weight[at] = (float) (dist[j] / sum);
				this.offX[at] = (float) (m.x[i] - s.x[k]);
				this.offY[at] = (float) (m.y[i] - s.y[k]);
				this.offZ[at] = (float) (m.z[i] - s.z[k]);
			}

			this.noise[i] = (float) crease(m.x[i], m.y[i], m.z[i]);
		}
	}

	/** Ridged noise in roughly [-1, 1], with folds a hand's width apart. */
	private static double crease(double x, double y, double z) {
		double a = 1 - 2.2 * Math.abs(value(x * 5.1 + 9, y * 5.1, z * 5.1));
		double b = 1 - 2.2 * Math.abs(value(x * 11.7, y * 11.7 + 31, z * 11.7));
		return a * 0.68 + b * 0.32;
	}

	private static double value(double x, double y, double z) {
		int ix = (int) Math.floor(x);
		int iy = (int) Math.floor(y);
		int iz = (int) Math.floor(z);
		double fx = fade(x - ix);
		double fy = fade(y - iy);
		double fz = fade(z - iz);
		double r = 0;

		for (int c = 0; c < 8; c++) {
			double w = ((c & 1) == 0 ? 1 - fx : fx) * ((c & 2) == 0 ? 1 - fy : fy) * ((c & 4) == 0 ? 1 - fz : fz);
			int h = (ix + (c & 1)) * 374761393 + (iy + (c >> 1 & 1)) * 668265263 + (iz + (c >> 2)) * 1440662683;
			h = (h ^ h >>> 13) * 1274126177;
			r += w * ((h >>> 8 & 0xffff) / 32767.5 - 1);
		}

		return r;
	}

	private static double fade(double t) {
		return t * t * (3 - 2 * t);
	}

	private int[][] findNeighbours() {
		Structure s = this.model.structure;
		int[][] result = new int[s.nodeCount][0];

		for (int i = 0; i < s.beamCount; i++) {
			int a = s.beamA[i];
			int b = s.beamB[i];

			if (s.group[a] == s.group[b] && s.distance(a, b) < 1.15) {
				result[a] = append(result[a], b);
				result[b] = append(result[b], a);
			}
		}

		return result;
	}

	private static int[] append(int[] a, int v) {
		int[] r = Arrays.copyOf(a, a.length + 1);
		r[a.length] = v;
		return r;
	}

	/** Per-car buffers for the deformed mesh. */
	public final class Pose {
		public final float[] x, y, z, nx, ny, nz;
		/** Crumpling at each vertex, 0 to 1. */
		public final float[] damage;
		public final boolean[] torn;
		private final float[] f;
		private final double[] q;
		private final float[] nodeDamage;
		private final float[] sumX, sumY, sumZ;
		public float totalDamage;
		private boolean seeded;

		public Pose() {
			Mesh m = CarSkin.this.mesh;
			int nodes = CarSkin.this.model.structure.nodeCount;
			this.x = new float[m.vertexCount];
			this.y = new float[m.vertexCount];
			this.z = new float[m.vertexCount];
			this.nx = new float[m.vertexCount];
			this.ny = new float[m.vertexCount];
			this.nz = new float[m.vertexCount];
			this.damage = new float[m.vertexCount];
			this.torn = new boolean[m.quadCount];
			this.f = new float[nodes * 9];
			this.q = new double[nodes * 4];
			this.nodeDamage = new float[nodes];
			this.sumX = new float[m.normalCount];
			this.sumY = new float[m.normalCount];
			this.sumZ = new float[m.normalCount];
		}

		/**
		 * Deforms the mesh to follow node positions given relative to any nearby origin. The heading of the car seeds
		 * rotation estimates that have not been computed before.
		 */
		public void update(float[] px, float[] py, float[] pz, float[] axes) {
			if (!this.seeded) {
				this.seed(axes);
				this.seeded = true;
			}

			this.deformNodes(px, py, pz);
			this.skin(px, py, pz);
			this.shade();
		}

		/** Forgets how each piece was turned, for when the car has jumped to a new place. */
		public void reset() {
			this.seeded = false;
		}

		/** Average crumpling of the nodes of one part, 0 to 1. */
		public float damageOf(Part part) {
			Structure s = CarSkin.this.model.structure;
			float sum = 0;
			int count = 0;

			for (int i = 0; i < s.nodeCount; i++) {
				if (s.group[i] == part.ordinal()) {
					sum += this.nodeDamage[i];
					count++;
				}
			}

			return count == 0 ? 0 : sum / count;
		}

		/** Starts every node off with the rotation of the car, given its left, up and forward axes. */
		private void seed(float[] a) {
			double m00 = a[0];
			double m10 = a[1];
			double m20 = a[2];
			double m01 = a[3];
			double m11 = a[4];
			double m21 = a[5];
			double m02 = a[6];
			double m12 = a[7];
			double m22 = a[8];
			double w = Math.sqrt(Math.max(0, 1 + m00 + m11 + m22)) / 2;
			double x = Math.copySign(Math.sqrt(Math.max(0, 1 + m00 - m11 - m22)) / 2, m21 - m12);
			double y = Math.copySign(Math.sqrt(Math.max(0, 1 - m00 + m11 - m22)) / 2, m02 - m20);
			double z = Math.copySign(Math.sqrt(Math.max(0, 1 - m00 - m11 + m22)) / 2, m10 - m01);
			double inv = 1 / (Math.sqrt(x * x + y * y + z * z + w * w) + 1e-12);

			for (int i = 0; i < this.q.length; i += 4) {
				this.q[i] = x * inv;
				this.q[i + 1] = y * inv;
				this.q[i + 2] = z * inv;
				this.q[i + 3] = w * inv;
			}
		}

		private void deformNodes(float[] px, float[] py, float[] pz) {
			Structure s = CarSkin.this.model.structure;
			float total = 0;

			for (int i = 0; i < s.nodeCount; i++) {
				int[] around = CarSkin.this.neighbours[i];

				if (Float.isNaN(px[i])) {
					// Thrown clear out of sight.
					this.nodeDamage[i] = 1;
					total += 1;
					continue;
				}

				double a00 = 0;
				double a01 = 0;
				double a02 = 0;
				double a11 = 0;
				double a12 = 0;
				double a22 = 0;
				double b00 = 0;
				double b01 = 0;
				double b02 = 0;
				double b10 = 0;
				double b11 = 0;
				double b12 = 0;
				double b20 = 0;
				double b21 = 0;
				double b22 = 0;
				double strain = 0;
				double weights = 0;

				for (int j : around) {
					double rx = s.x[j] - s.x[i];
					double ry = s.y[j] - s.y[i];
					double rz = s.z[j] - s.z[i];
					double qx = px[j] - px[i];
					double qy = py[j] - py[i];
					double qz = pz[j] - pz[i];
					double r2 = rx * rx + ry * ry + rz * rz;

					if (Double.isNaN(qx)) {
						continue;
					}

					double stretch = Math.sqrt((qx * qx + qy * qy + qz * qz) / r2);

					// A neighbour that has been torn away says nothing about how this node is oriented.
					if (stretch > 1.75) {
						strain += 0.4;
						weights += 1;
						continue;
					}

					double w = 1 / r2;
					strain += Math.abs(stretch - 1);
					weights += 1;
					a00 += w * rx * rx;
					a01 += w * rx * ry;
					a02 += w * rx * rz;
					a11 += w * ry * ry;
					a12 += w * ry * rz;
					a22 += w * rz * rz;
					b00 += w * qx * rx;
					b01 += w * qx * ry;
					b02 += w * qx * rz;
					b10 += w * qy * rx;
					b11 += w * qy * ry;
					b12 += w * qy * rz;
					b20 += w * qz * rx;
					b21 += w * qz * ry;
					b22 += w * qz * rz;
				}

				double bend = weights > 0 ? strain / weights : 0;
				float dmg = (float) Math.min(1, Math.max(0, (bend - 0.016) * 9));
				this.nodeDamage[i] = dmg;
				total += dmg;
				int at = i * 4;
				double x = this.q[at];
				double y = this.q[at + 1];
				double z = this.q[at + 2];
				double w = this.q[at + 3];

				// Rotation that best explains how the neighbourhood moved, refined from last frame's answer.
				for (int it = 0; it < 12; it++) {
					double m00 = 1 - 2 * (y * y + z * z);
					double m10 = 2 * (x * y + z * w);
					double m20 = 2 * (x * z - y * w);
					double m01 = 2 * (x * y - z * w);
					double m11 = 1 - 2 * (x * x + z * z);
					double m21 = 2 * (y * z + x * w);
					double m02 = 2 * (x * z + y * w);
					double m12 = 2 * (y * z - x * w);
					double m22 = 1 - 2 * (x * x + y * y);
					double ox = m10 * b20 - m20 * b10 + m11 * b21 - m21 * b11 + m12 * b22 - m22 * b12;
					double oy = m20 * b00 - m00 * b20 + m21 * b01 - m01 * b21 + m22 * b02 - m02 * b22;
					double oz = m00 * b10 - m10 * b00 + m01 * b11 - m11 * b01 + m02 * b12 - m12 * b02;
					double div = 1 / (Math.abs(m00 * b00 + m10 * b10 + m20 * b20 + m01 * b01 + m11 * b11 + m21 * b21 + m02 * b02 + m12 * b12 + m22 * b22) + 1e-9);
					ox *= div;
					oy *= div;
					oz *= div;
					double angle = Math.sqrt(ox * ox + oy * oy + oz * oz);

					if (angle < 1e-6) {
						break;
					}

					double sin = Math.sin(angle / 2) / angle;
					double cos = Math.cos(angle / 2);
					double ex = ox * sin;
					double ey = oy * sin;
					double ez = oz * sin;
					double tx = cos * x + ex * w + ey * z - ez * y;
					double ty = cos * y + ey * w + ez * x - ex * z;
					double tz = cos * z + ez * w + ex * y - ey * x;
					double tw = cos * w - ex * x - ey * y - ez * z;
					double inv = 1 / Math.sqrt(tx * tx + ty * ty + tz * tz + tw * tw);
					x = tx * inv;
					y = ty * inv;
					z = tz * inv;
					w = tw * inv;
				}

				this.q[at] = x;
				this.q[at + 1] = y;
				this.q[at + 2] = z;
				this.q[at + 3] = w;
				double r00 = 1 - 2 * (y * y + z * z);
				double r10 = 2 * (x * y + z * w);
				double r20 = 2 * (x * z - y * w);
				double r01 = 2 * (x * y - z * w);
				double r11 = 1 - 2 * (x * x + z * z);
				double r21 = 2 * (y * z + x * w);
				double r02 = 2 * (x * z + y * w);
				double r12 = 2 * (y * z - x * w);
				double r22 = 1 - 2 * (x * x + y * y);
				// Stretch where the neighbours pin it down, pure rotation where they do not (across a sheet of metal).
				double l = 0.10 * (a00 + a11 + a22) + 1e-6;
				a00 += l;
				a11 += l;
				a22 += l;
				double c00 = a11 * a22 - a12 * a12;
				double c01 = a02 * a12 - a01 * a22;
				double c02 = a01 * a12 - a02 * a11;
				double c11 = a00 * a22 - a02 * a02;
				double c12 = a01 * a02 - a00 * a12;
				double c22 = a00 * a11 - a01 * a01;
				double inv = 1 / (a00 * c00 + a01 * c01 + a02 * c02);
				b00 += l * r00;
				b01 += l * r01;
				b02 += l * r02;
				b10 += l * r10;
				b11 += l * r11;
				b12 += l * r12;
				b20 += l * r20;
				b21 += l * r21;
				b22 += l * r22;
				int o = i * 9;
				this.f[o] = (float) ((b00 * c00 + b01 * c01 + b02 * c02) * inv);
				this.f[o + 1] = (float) ((b00 * c01 + b01 * c11 + b02 * c12) * inv);
				this.f[o + 2] = (float) ((b00 * c02 + b01 * c12 + b02 * c22) * inv);
				this.f[o + 3] = (float) ((b10 * c00 + b11 * c01 + b12 * c02) * inv);
				this.f[o + 4] = (float) ((b10 * c01 + b11 * c11 + b12 * c12) * inv);
				this.f[o + 5] = (float) ((b10 * c02 + b11 * c12 + b12 * c22) * inv);
				this.f[o + 6] = (float) ((b20 * c00 + b21 * c01 + b22 * c02) * inv);
				this.f[o + 7] = (float) ((b20 * c01 + b21 * c11 + b22 * c12) * inv);
				this.f[o + 8] = (float) ((b20 * c02 + b21 * c12 + b22 * c22) * inv);
			}

			this.totalDamage = total / s.nodeCount;
		}

		private void skin(float[] px, float[] py, float[] pz) {
			CarSkin c = CarSkin.this;
			Mesh m = c.mesh;
			float[] f = this.f;

			for (int i = 0; i < m.vertexCount; i++) {
				float x = 0;
				float y = 0;
				float z = 0;
				float d = 0;

				for (int j = i * BONES; j < i * BONES + BONES; j++) {
					float w = c.weight[j];

					if (w == 0) {
						continue;
					}

					int b = c.bone[j];
					int o = b * 9;
					float ox = c.offX[j];
					float oy = c.offY[j];
					float oz = c.offZ[j];
					x += w * (px[b] + f[o] * ox + f[o + 1] * oy + f[o + 2] * oz);
					y += w * (py[b] + f[o + 3] * ox + f[o + 4] * oy + f[o + 5] * oz);
					z += w * (pz[b] + f[o + 6] * ox + f[o + 7] * oy + f[o + 8] * oz);
					d += w * this.nodeDamage[b];
				}

				if (d > 0.01f) {
					// Fold the sheet in and out along its own normal.
					int o = c.bone[i * BONES] * 9;
					float nx = m.nx[i];
					float ny = m.ny[i];
					float nz = m.nz[i];
					float h = c.noise[i] * Math.min(d, 0.8f) * 0.055f - d * 0.012f;
					x += (f[o] * nx + f[o + 1] * ny + f[o + 2] * nz) * h;
					y += (f[o + 3] * nx + f[o + 4] * ny + f[o + 5] * nz) * h;
					z += (f[o + 6] * nx + f[o + 7] * ny + f[o + 8] * nz) * h;
				}

				this.x[i] = x;
				this.y[i] = y;
				this.z[i] = z;
				this.damage[i] = d;
			}
		}

		private void shade() {
			Mesh m = CarSkin.this.mesh;
			Arrays.fill(this.sumX, 0);
			Arrays.fill(this.sumY, 0);
			Arrays.fill(this.sumZ, 0);
			float[] n = new float[3];

			for (int q = 0; q < m.quadCount; q++) {
				Mesh.faceNormal(m.quads, q, this.x, this.y, this.z, n);
				int a = m.quads[q * 4];
				int c = m.quads[q * 4 + 2];
				float dx = this.x[a] - this.x[c];
				float dy = this.y[a] - this.y[c];
				float dz = this.z[a] - this.z[c];
				float limit = m.span[q] * 2.1f + 0.05f;
				this.torn[q] = !(dx * dx + dy * dy + dz * dz <= limit * limit);

				if (this.torn[q]) {
					continue;
				}

				for (int k = 0; k < 4; k++) {
					int id = m.normalOf[m.quads[q * 4 + k]];
					this.sumX[id] += n[0];
					this.sumY[id] += n[1];
					this.sumZ[id] += n[2];
				}
			}

			for (int i = 0; i < m.normalCount; i++) {
				float l = 1 / ((float) Math.sqrt(this.sumX[i] * this.sumX[i] + this.sumY[i] * this.sumY[i] + this.sumZ[i] * this.sumZ[i]) + 1e-12f);
				this.sumX[i] *= l;
				this.sumY[i] *= l;
				this.sumZ[i] *= l;
			}

			for (int i = 0; i < m.vertexCount; i++) {
				int id = m.normalOf[i];
				this.nx[i] = this.sumX[id];
				this.ny[i] = this.sumY[id];
				this.nz[i] = this.sumZ[id];
			}
		}
	}
}
