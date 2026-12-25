package dev.crumplezone.client.mesh;

import dev.crumplezone.vehicle.VehicleSpec;

/** Tyre, rim and brake, centred on the hub with the axle along +x (outboard side at +x). */
public final class WheelMesher {
	private final MeshData m = new MeshData();
	private final double r;
	private final double w;
	private final double rim;
	private final int seg;

	private WheelMesher(VehicleSpec s, boolean front, double detail) {
		r = s.wheelRadius;
		w = (front ? s.wheelWidth : s.rearWheelWidth) / 2;
		rim = s.rimRadius;
		seg = Math.max(12, (int) Math.round((s.offroadTyres ? 36 : 32) / detail));
		tyre(s, detail);
		rimAndSpokes(s, detail);
	}

	public static MeshData build(VehicleSpec s, boolean front, double detail) {
		return new WheelMesher(s, front, detail).m;
	}

	private void lathe(double[][] prof, int tile, int tint, double repeat) {
		int n = prof.length;
		int base = m.normals;
		int[][] id = new int[seg * 2 + 2][n];
		for (int i = 0; i < seg; i++) {
			// Each segment owns its vertices so that the texture can repeat; normals are shared.
			for (int e = 0; e < 2; e++) {
				double a = 2 * Math.PI * (i + e) / seg;
				for (int j = 0; j < n; j++) {
					id[e][j] = m.vert(prof[j][0], Math.cos(a) * prof[j][1], Math.sin(a) * prof[j][1], Material.u(tile, e * repeat), Material.v(tile, (double) j / (n - 1)), tint, 0,
							base + (i + e) % seg * n + j);
				}
			}
			for (int j = 0; j + 1 < n; j++) {
				m.quad(id[0][j], id[1][j], id[1][j + 1], id[0][j + 1], MeshData.PLAIN, -1);
			}
		}
	}

	private void tyre(VehicleSpec s, double detail) {
		double shoulder = s.offroadTyres ? 0.93 : 0.955;
		int tread = s.offroadTyres ? Material.KNOBBLY : Material.TREAD;
		lathe(new double[][] {{w * 0.86, r * shoulder}, {w * 0.70, r * 0.992}, {0, r}, {-w * 0.70, r * 0.992}, {-w * 0.86, r * shoulder}}, tread, 0xFFFFFF, 1);
		double mid = (rim + r * shoulder) / 2;
		lathe(new double[][] {{w * 0.78, rim}, {w * 1.0, mid}, {w * 0.86, r * shoulder}}, Material.SIDEWALL, 0xFFFFFF, 1);
		lathe(new double[][] {{-w * 0.86, r * shoulder}, {-w * 1.0, mid}, {-w * 0.78, rim}}, Material.SIDEWALL, 0xB0B0B0, 1);
	}

	private void rimAndSpokes(VehicleSpec s, double detail) {
		int alloy = switch (s.rimStyle) {
			case 1 -> 0x34363C;
			case 3 -> 0x8C9096;
			case 4 -> 0xB8B8B8;
			default -> 0xE2E4E8;
		};
		lathe(new double[][] {{w * 0.62, rim * 0.90}, {w * 0.80, rim * 0.93}, {w * 0.80, rim * 1.01}}, Material.ALLOY, alloy, 0.3);
		lathe(new double[][] {{-w * 0.78, rim}, {-w * 0.60, rim * 0.88}, {w * 0.62, rim * 0.90}}, Material.ALLOY, 0x606468, 0.3);
		// Brake disc and hub.
		disc(-w * 0.05, rim * 0.70, Material.BRAKE_DISC, 0xFFFFFF);
		disc(w * 0.44, rim * 0.20, Material.ALLOY, alloy);
		if (s.rimStyle == 4) {
			// Steel wheel: dished disc with holes suggested by the texture.
			lathe(new double[][] {{w * 0.44, rim * 0.20}, {w * 0.50, rim * 0.42}, {w * 0.22, rim * 0.66}, {w * 0.60, rim * 0.92}}, Material.ALLOY, alloy, 0.4);
			return;
		}
		int spokes = switch (s.rimStyle) {
			case 1 -> 10;
			case 2 -> 7;
			case 3 -> 6;
			default -> 5;
		};
		boolean twin = s.rimStyle == 0;
		double half = switch (s.rimStyle) {
			case 1 -> 0.085;
			case 2 -> 0.15;
			case 3 -> 0.22;
			default -> 0.10;
		};
		for (int i = 0; i < spokes; i++) {
			double a = 2 * Math.PI * i / spokes;
			if (twin) {
				spoke(a - 0.02, a - 0.20, half, alloy);
				spoke(a + 0.02, a + 0.20, half, alloy);
			} else {
				spoke(a, a, half, alloy);
			}
		}
	}

	private void disc(double x, double radius, int tile, int tint) {
		int n = m.normals;
		int c = m.vert(x, 0, 0, Material.u(tile, 0.5), Material.v(tile, 0.5), tint, 0, n);
		int k = seg / 2 * 2;
		int[] ring = new int[k];
		for (int i = 0; i < k; i++) {
			double a = 2 * Math.PI * i / k;
			ring[i] = m.vert(x, Math.cos(a) * radius, Math.sin(a) * radius, Material.u(tile, 0.5 + Math.cos(a) * 0.5), Material.v(tile, 0.5 + Math.sin(a) * 0.5), tint, 0, n);
		}
		for (int i = 0; i < k; i += 2) {
			m.quad(c, ring[i], ring[i + 1], ring[(i + 2) % k], MeshData.PLAIN, -1);
		}
	}

	/** Tapered bar from the hub to the rim with a crowned face. */
	private void spoke(double a0, double a1, double half, int tint) {
		double r0 = rim * 0.14;
		double r1 = rim * 0.93;
		double x0 = w * 0.42;
		double x1 = w * 0.66;
		double h0 = half * rim * 0.9;
		double h1 = half * rim * 0.75;
		double t = w * 0.30;
		double[][] f = {point(x0, r0, a0, -h0), point(x0 + 0.012, r0, a0, 0), point(x0, r0, a0, h0), point(x1, r1, a1, -h1), point(x1 + 0.006, r1, a1, 0), point(x1, r1, a1, h1)};
		face(tint, f[1], f[0], f[3], f[4]);
		face(tint, f[2], f[1], f[4], f[5]);
		double[][] b = {point(x0 - t, r0, a0, -h0), point(x0 - t, r0, a0, h0), point(x1 - t, r1, a1, -h1), point(x1 - t, r1, a1, h1)};
		face(shade(tint), f[0], b[0], b[2], f[3]);
		face(shade(tint), b[1], f[2], f[5], b[3]);
	}

	private static int shade(int c) {
		return (c >> 16 & 255) * 6 / 10 << 16 | (c >> 8 & 255) * 6 / 10 << 8 | (c & 255) * 6 / 10;
	}

	private static double[] point(double x, double r, double a, double side) {
		return new double[] {x, Math.cos(a) * r - Math.sin(a) * side, Math.sin(a) * r + Math.cos(a) * side};
	}

	private void face(int tint, double[]... p) {
		int n = m.normals;
		int[] id = new int[4];
		for (int i = 0; i < 4; i++) {
			id[i] = m.vert(p[i][0], p[i][1], p[i][2], Material.u(Material.ALLOY, i == 1 || i == 2 ? 0.9 : 0.1), Material.v(Material.ALLOY, i >= 2 ? 0.9 : 0.1), tint, 0, n);
		}
		m.quad(id[0], id[1], id[2], id[3], MeshData.PLAIN, -1);
	}
}
