package dev.crumplezone;

import dev.crumplezone.client.mesh.CarMesher;
import dev.crumplezone.client.mesh.MeshData;
import dev.crumplezone.client.mesh.Poser;
import dev.crumplezone.client.mesh.Skin;
import dev.crumplezone.client.mesh.WheelMesher;
import dev.crumplezone.physics.SoftBody;
import dev.crumplezone.physics.Wheel;
import dev.crumplezone.vehicle.VehicleCatalog;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.File;
import java.util.HashMap;
import java.util.Map;

/** Small software renderer for looking at vehicles without starting the game. */
public final class Preview {
	public final int w;
	public final int h;
	private final float[] depth;
	private final float[] rgb;
	/** 0 background, 1 paint, 2 anything else. */
	private final byte[] mark;
	private static BufferedImage atlas;
	double[] eye = {0, 0, 0};
	double[] right;
	double[] up;
	double[] fwd;
	double focal;
	/** Paint everything white, to be tinted later. */
	boolean white;
	static final double[] SUN = norm(0.45, 0.8, 0.40);

	public Preview(int w, int h) {
		this.w = w;
		this.h = h;
		depth = new float[w * h];
		rgb = new float[w * h * 3];
		mark = new byte[w * h];
		java.util.Arrays.fill(depth, Float.MAX_VALUE);
	}

	static double[] norm(double x, double y, double z) {
		double l = Math.sqrt(x * x + y * y + z * z);
		return new double[] {x / l, y / l, z / l};
	}

	public void camera(double tx, double ty, double tz, double yaw, double pitch, double dist, double fov) {
		double a = Math.toRadians(yaw);
		double b = Math.toRadians(pitch);
		fwd = new double[] {-Math.sin(a) * Math.cos(b), -Math.sin(b), -Math.cos(a) * Math.cos(b)};
		eye = new double[] {tx - fwd[0] * dist, ty - fwd[1] * dist, tz - fwd[2] * dist};
		right = norm(-fwd[2], 0, fwd[0]);
		up = new double[] {right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]};
		focal = h / 2.0 / Math.tan(Math.toRadians(fov) / 2);
		for (int y = 0; y < h; y++) {
			for (int x = 0; x < w; x++) {
				double[] d = ray(x, y);
				double[] c = sky(d[0], d[1], d[2]);
				if (d[1] < -1e-3) {
					double t = eye[1] / -d[1];
					double gx = eye[0] + d[0] * t;
					double gz = eye[2] + d[2] * t;
					int o = y * w + x;
					depth[o] = (float) (t * (d[0] * fwd[0] + d[1] * fwd[1] + d[2] * fwd[2]));
					boolean check = (((int) Math.floor(gx) + (int) Math.floor(gz)) & 1) == 0;
					double k = check ? 0.36 : 0.33;
					double shade = 1 - 0.55 * Math.exp(-(gx * gx * 0.8 + gz * gz * 0.16));
					c = new double[] {k * shade, k * shade, k * 1.03 * shade};
				}
				put(x, y, c[0], c[1], c[2]);
			}
		}
	}

	private double[] ray(double x, double y) {
		double a = (x + 0.5 - w / 2.0) / focal;
		double b = -(y + 0.5 - h / 2.0) / focal;
		return norm(fwd[0] + right[0] * a + up[0] * b, fwd[1] + right[1] * a + up[1] * b, fwd[2] + right[2] * a + up[2] * b);
	}

	static double[] sky(double x, double y, double z) {
		if (y < 0) {
			double t = Math.min(1, -y * 6);
			return new double[] {0.62 - 0.36 * t, 0.66 - 0.40 * t, 0.70 - 0.44 * t};
		}
		double t = Math.pow(y, 0.55);
		return new double[] {0.86 - 0.52 * t, 0.91 - 0.36 * t, 0.97 - 0.12 * t};
	}

	private void put(int x, int y, double r, double g, double b) {
		int o = (y * w + x) * 3;
		rgb[o] = (float) r;
		rgb[o + 1] = (float) g;
		rgb[o + 2] = (float) b;
	}

	public void mesh(MeshData m, float[] px, float[] py, float[] pz, float[] nx, float[] ny, float[] nz, float[] dmg, boolean[] hidden, int paint, double ox, double oy, double oz, boolean glass) {
		double[][] sv = new double[4][];
		for (int i = 0; i < m.quads; i++) {
			if (hidden != null && hidden[i] || m.kind[i] == MeshData.WINDOW != glass) {
				continue;
			}
			boolean ok = true;
			for (int k = 0; k < 4; k++) {
				int v = m.q[i * 4 + k];
				double dx = px[v] + ox - eye[0];
				double dy = py[v] + oy - eye[1];
				double dz = pz[v] + oz - eye[2];
				double d = dx * fwd[0] + dy * fwd[1] + dz * fwd[2];
				if (d < 0.05) {
					ok = false;
					break;
				}
				sv[k] = new double[] {w / 2.0 + (dx * right[0] + dy * right[1] + dz * right[2]) / d * focal, h / 2.0 - (dx * up[0] + dy * up[1] + dz * up[2]) / d * focal, 1 / d};
			}
			if (!ok) {
				continue;
			}
			tri(m, i, 0, 1, 2, sv, px, py, pz, nx, ny, nz, dmg, paint, ox, oy, oz);
			tri(m, i, 0, 2, 3, sv, px, py, pz, nx, ny, nz, dmg, paint, ox, oy, oz);
		}
	}

	private void tri(MeshData m, int q, int a, int b, int c, double[][] sv, float[] px, float[] py, float[] pz, float[] nx, float[] ny, float[] nz, float[] dmg, int paint, double ox, double oy, double oz) {
		double[] A = sv[a];
		double[] B = sv[b];
		double[] C = sv[c];
		double area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
		if (Math.abs(area) < 1e-9) {
			return;
		}
		boolean back = area > 0;
		int x0 = (int) Math.max(0, Math.floor(Math.min(A[0], Math.min(B[0], C[0]))));
		int x1 = (int) Math.min(w - 1, Math.ceil(Math.max(A[0], Math.max(B[0], C[0]))));
		int y0 = (int) Math.max(0, Math.floor(Math.min(A[1], Math.min(B[1], C[1]))));
		int y1 = (int) Math.min(h - 1, Math.ceil(Math.max(A[1], Math.max(B[1], C[1]))));
		int va = m.q[q * 4 + a];
		int vb = m.q[q * 4 + b];
		int vc = m.q[q * 4 + c];
		int tile = m.tile(q);
		for (int y = y0; y <= y1; y++) {
			for (int x = x0; x <= x1; x++) {
				double fx = x + 0.5;
				double fy = y + 0.5;
				double wb = ((fx - A[0]) * (C[1] - A[1]) - (fy - A[1]) * (C[0] - A[0])) / area;
				double wc = ((B[0] - A[0]) * (fy - A[1]) - (B[1] - A[1]) * (fx - A[0])) / area;
				double wa = 1 - wb - wc;
				if (wa < 0 || wb < 0 || wc < 0) {
					continue;
				}
				double iz = wa * A[2] + wb * B[2] + wc * C[2];
				float d = (float) (1 / iz);
				int o = y * w + x;
				if (d >= depth[o]) {
					continue;
				}
				double ka = wa * A[2] / iz;
				double kb = wb * B[2] / iz;
				double kc = wc * C[2] / iz;
				double[] n = norm(ka * nx[va] + kb * nx[vb] + kc * nx[vc] + 1e-9, ka * ny[va] + kb * ny[vb] + kc * ny[vc], ka * nz[va] + kb * nz[vb] + kc * nz[vc]);
				double tu = ka * m.u[va] + kb * m.u[vb] + kc * m.u[vc];
				double tv = ka * m.v[va] + kb * m.v[vb] + kc * m.v[vc];
				double dam = dmg == null ? 0 : ka * dmg[va] + kb * dmg[vb] + kc * dmg[vc];
				double vx = ka * px[va] + kb * px[vb] + kc * px[vc] + ox - eye[0];
				double vy = ka * py[va] + kb * py[vb] + kc * py[vc] + oy - eye[1];
				double vz = ka * pz[va] + kb * pz[vb] + kc * pz[vc] + oz - eye[2];
				double[] v = norm(vx, vy, vz);
				if (back) {
					n = new double[] {-n[0], -n[1], -n[2]};
				}
				int argb = atlas.getRGB(Math.min(atlas.getWidth() - 1, (int) (tu * atlas.getWidth())), Math.min(atlas.getHeight() - 1, (int) (tv * atlas.getHeight())));
				int tint = m.tint[va];
				if ((tint >> 24) == 1) {
					tint = paint;
				}
				double[] col = {(argb >> 16 & 255) / 255.0 * (tint >> 16 & 255) / 255, (argb >> 8 & 255) / 255.0 * (tint >> 8 & 255) / 255, (argb & 255) / 255.0 * (tint & 255) / 255};
				double alpha = (argb >>> 24) / 255.0;
				double gloss = switch (tile) {
					case 0, 25 -> 0.10;
					case 2, 3 -> 0.16;
					case 7 -> 0.72;
					case 10 -> 0.30;
					case 4, 5 -> 0.12;
					default -> 0.012;
				};
				if (tile == 0 && back) {
					col = new double[] {0.10, 0.10, 0.11};
					gloss = 0.01;
				}
				if (tile == 0) {
					gloss *= 1 - 0.8 * dam;
				}
				double vn = Math.max(0, -(v[0] * n[0] + v[1] * n[1] + v[2] * n[2]));
				double fres = gloss + (1 - gloss) * Math.pow(1 - vn, 5) * (gloss > 0.05 ? 0.8 : 0.05);
				double dot = 2 * (v[0] * n[0] + v[1] * n[1] + v[2] * n[2]);
				double[] r = {v[0] - n[0] * dot, v[1] - n[1] * dot, v[2] - n[2] * dot};
				double[] env = sky(r[0], r[1], r[2]);
				double sun = Math.max(0, n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]);
				double amb = 0.42 + 0.22 * n[1];
				double spec = Math.pow(Math.max(0, r[0] * SUN[0] + r[1] * SUN[1] + r[2] * SUN[2]), 90) * (gloss > 0.05 ? 0.9 : 0.05);
				double[] out = new double[3];
				for (int i = 0; i < 3; i++) {
					out[i] = col[i] * (amb + 0.62 * sun) * (1 - fres) + env[i] * fres + spec;
				}
				int p = o * 3;
				mark[o] = (byte) (tile == 0 && !back ? 1 : 2);
				if (tile == 2 || tile == 3) {
					double al = Math.min(1, alpha + fres);
					for (int i = 0; i < 3; i++) {
						rgb[p + i] = (float) (rgb[p + i] * (1 - al) + out[i] * al);
					}
				} else {
					depth[o] = d;
					for (int i = 0; i < 3; i++) {
						rgb[p + i] = (float) out[i];
					}
				}
			}
		}
	}

	public BufferedImage image(int scale) {
		int ww = w / scale;
		int hh = h / scale;
		BufferedImage img = new BufferedImage(ww, hh, BufferedImage.TYPE_INT_RGB);
		for (int y = 0; y < hh; y++) {
			for (int x = 0; x < ww; x++) {
				int c = 0;
				for (int k = 0; k < 3; k++) {
					double s = 0;
					for (int j = 0; j < scale; j++) {
						for (int i = 0; i < scale; i++) {
							s += rgb[((y * scale + j) * w + x * scale + i) * 3 + k];
						}
					}
					c = c << 8 | (int) (255 * Math.max(0, Math.min(1, s / scale / scale)));
				}
				img.setRGB(x, y, c);
			}
		}
		return img;
	}

	// ------------------------------------------------------------------

	record Visual(MeshData mesh, Skin skin, MeshData front, MeshData rear) {
	}

	private static final Map<String, Visual> CACHE = new HashMap<>();

	static Visual visual(String id) {
		return CACHE.computeIfAbsent(id, k -> {
			VehicleCatalog.Model m = VehicleCatalog.get(id);
			long t = System.nanoTime();
			MeshData mesh = CarMesher.build(m.spec(), m.shape(), m.lattice(), 1);
			Visual v = new Visual(mesh, new Skin(mesh, m.lattice()), WheelMesher.build(m.spec(), true, 1), WheelMesher.build(m.spec(), false, 1));
			System.out.printf("%s: %d quads, %d verts, wheel %d quads, built in %d ms%n", id, mesh.quads, mesh.verts, v.front.quads, (System.nanoTime() - t) / 1000000);
			return v;
		});
	}

	public void draw(SoftBody b, double cx, double cy, double cz, boolean glass) {
		Visual v = visual(b.spec.id);
		int n = b.n;
		float[] px = new float[n];
		float[] py = new float[n];
		float[] pz = new float[n];
		for (int i = 0; i < n; i++) {
			px[i] = (float) (b.px[i] - cx);
			py[i] = (float) (b.py[i] - cy);
			pz[i] = (float) (b.pz[i] - cz);
		}
		float[] nd = new float[n];
		Poser.nodeDamage(b.lattice, px, py, pz, b.nodeOn, nd);
		Poser p = new Poser(v.mesh, v.skin, b.lattice);
		p.pose(px, py, pz, b.nodeOn, nd);
		mesh(v.mesh, p.x, p.y, p.z, p.nx, p.ny, p.nz, p.damage, p.hidden, white ? 0xFFFFFF : b.spec.defaultColor, 0, 0, 0, glass);
		if (!glass) {
			for (Wheel w : b.wheels) {
				if (w.present) {
					wheel(w, w.mount.front ? v.front : v.rear, px, py, pz);
				}
			}
		}
	}

	private void wheel(Wheel w, MeshData m, float[] hx, float[] hy, float[] hz) {
		double s = w.mount.left ? 1 : -1;
		double[] a = {w.ax * s, w.ay * s, w.az * s};
		double[] f = norm(w.ay * 0 - w.az * 1, 0, w.ax);
		f = norm(-w.az, 0, w.ax);
		double[] u = {f[1] * w.az - f[2] * w.ay, f[2] * w.ax - f[0] * w.az, f[0] * w.ay - f[1] * w.ax};
		double c = Math.cos(w.angle);
		double sn = Math.sin(w.angle);
		float[] x = new float[m.verts];
		float[] y = new float[m.verts];
		float[] z = new float[m.verts];
		float[] nx = new float[m.verts];
		float[] ny = new float[m.verts];
		float[] nz = new float[m.verts];
		for (int i = 0; i < m.verts; i++) {
			double ly = m.y[i] * c - m.z[i] * sn;
			double lz = m.y[i] * sn + m.z[i] * c;
			x[i] = (float) (hx[w.mount.hub] + a[0] * m.x[i] + u[0] * ly + f[0] * lz);
			y[i] = (float) (hy[w.mount.hub] + a[1] * m.x[i] + u[1] * ly + f[1] * lz);
			z[i] = (float) (hz[w.mount.hub] + a[2] * m.x[i] + u[2] * ly + f[2] * lz);
		}
		float[] ax = new float[m.normals];
		float[] ay = new float[m.normals];
		float[] az = new float[m.normals];
		for (int i = 0; i < m.quads; i++) {
			int A = m.q[i * 4];
			int B = m.q[i * 4 + 1];
			int C = m.q[i * 4 + 2];
			int D = m.q[i * 4 + 3];
			float ux = x[C] - x[A];
			float uy = y[C] - y[A];
			float uz = z[C] - z[A];
			float vx = x[D] - x[B];
			float vy = y[D] - y[B];
			float vz = z[D] - z[B];
			float k = (float) s;
			for (int e = 0; e < 4; e++) {
				int id = m.normal[m.q[i * 4 + e]];
				ax[id] += (uy * vz - uz * vy) * k;
				ay[id] += (uz * vx - ux * vz) * k;
				az[id] += (ux * vy - uy * vx) * k;
			}
		}
		for (int i = 0; i < m.verts; i++) {
			double[] q = norm(ax[m.normal[i]] + 1e-12, ay[m.normal[i]], az[m.normal[i]]);
			nx[i] = (float) q[0];
			ny[i] = (float) q[1];
			nz[i] = (float) q[2];
		}
		mesh(m, x, y, z, nx, ny, nz, null, null, 0xFFFFFF, 0, 0, 0, false);
	}

	public static void shot(java.util.List<SoftBody> bodies, double cx, double cy, double cz, double yaw, double pitch, double dist, double ty, String file) throws Exception {
		if (atlas == null) {
			atlas = ImageIO.read(new File("src/main/resources/assets/crumplezone/textures/entity/atlas.png"));
		}
		Preview p = new Preview(1600, 900);
		p.camera(0, ty, 0, yaw, pitch, dist, 35);
		for (SoftBody b : bodies) {
			p.draw(b, cx, cy, cz, false);
		}
		for (SoftBody b : bodies) {
			p.draw(b, cx, cy, cz, true);
		}
		ImageIO.write(p.image(2), "png", new File(file));
	}

	/** Inventory icons in two layers: everything but the paint, and the paint in white so that it can be dyed. */
	private static void icons(String out, int size) throws Exception {
		if (atlas == null) {
			atlas = ImageIO.read(new File("src/main/resources/assets/crumplezone/textures/entity/atlas.png"));
		}
		int k = 6;
		for (VehicleCatalog.Model m : VehicleCatalog.all()) {
			SoftBody b = new SoftBody(m.lattice(), m.spec());
			Preview p = new Preview(size * k, size * k);
			p.white = true;
			double mid = (m.spec().zFront + m.spec().zRear) / 2;
			double length = Math.max(m.spec().zFront - m.spec().zRear, m.spec().roofMid * 1.9);
			p.camera(0, m.spec().roofMid * 0.46, mid, 38, 17, length * 2.72, 20);
			java.util.Arrays.fill(p.mark, (byte) 0);
			p.draw(b, 0, 0, 0, false);
			p.draw(b, 0, 0, 0, true);
			for (int layer = 0; layer < 2; layer++) {
				BufferedImage img = new BufferedImage(size, size, BufferedImage.TYPE_INT_ARGB);
				for (int y = 0; y < size; y++) {
					for (int x = 0; x < size; x++) {
						double[] sum = new double[3];
						int n = 0;
						int all = 0;
						for (int j = 0; j < k; j++) {
							for (int i = 0; i < k; i++) {
								int o = (y * k + j) * p.w + x * k + i;
								all += p.mark[o] != 0 ? 1 : 0;
								if (p.mark[o] == 2 - layer) {
									n++;
									for (int c = 0; c < 3; c++) {
										sum[c] += Math.min(1, p.rgb[o * 3 + c]);
									}
								}
							}
						}
						if (all * 2 < k * k || n == 0) {
							continue;
						}
						// The lower layer is opaque so that no background shines through where the two meet.
						int a = layer == 0 ? 255 : Math.min(255, 255 * n / all);
						int argb = a;
						for (int c = 0; c < 3; c++) {
							argb = argb << 8 | (int) (255 * Math.min(1, sum[c] / n));
						}
						img.setRGB(x, y, argb);
					}
				}
				ImageIO.write(img, "png", new File(out, m.spec().id + (layer == 0 ? "" : "_paint") + ".png"));
			}
			// Paint-only pixels still need something opaque underneath.
			BufferedImage base = ImageIO.read(new File(out, m.spec().id + ".png"));
			BufferedImage paint = ImageIO.read(new File(out, m.spec().id + "_paint.png"));
			for (int y = 0; y < size; y++) {
				for (int x = 0; x < size; x++) {
					int over = paint.getRGB(x, y) >>> 24;
					if (base.getRGB(x, y) >>> 24 == 0 && over > 0) {
						paint.setRGB(x, y, paint.getRGB(x, y) | 0xFF000000);
					}
				}
			}
			ImageIO.write(paint, "png", new File(out, m.spec().id + "_paint.png"));
		}
	}

	public static void main(String[] a) throws Exception {
		String out = a[0];
		if (a[1].equals("icons")) {
			icons(out, 64);
			return;
		}
		for (String id : a[1].split(",")) {
			VehicleCatalog.Model m = VehicleCatalog.get(id);
			SoftBody b = new SoftBody(m.lattice(), m.spec());
			double d = id.equals("goliath") ? 13 : m.spec().zFront * 3.9;
			double ty = m.spec().roofMid * 0.45;
			String[] views = a.length > 2 ? a[2].split(",") : new String[] {"35:14", "215:14", "90:5"};
			for (int i = 0; i < views.length; i++) {
				String[] v = views[i].split(":");
				shot(java.util.List.of(b), 0, 0, 0, Double.parseDouble(v[0]), Double.parseDouble(v[1]), v.length > 2 ? Double.parseDouble(v[2]) : d, ty, out + "/" + id + "_" + i + ".png");
			}
		}
	}
}
