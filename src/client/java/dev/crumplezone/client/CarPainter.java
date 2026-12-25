package dev.crumplezone.client;

import com.mojang.blaze3d.vertex.VertexConsumer;
import dev.crumplezone.mesh.CarMeshes;
import dev.crumplezone.mesh.CarSkin;
import dev.crumplezone.mesh.Mat;
import dev.crumplezone.mesh.Mesh;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.util.Mth;

/** Writes car meshes into vertex buffers, in the layout of either the mod's shader or the vanilla entity one. */
final class CarPainter {
	private static final float WHITE_U = 908 / 1024f;
	private static final float WHITE_V = 12 / 1024f;
	private static final int BURNT_PAINT = 0x1d1b19;
	private static final Mat[] MATS = Mat.VALUES;

	/** Everything that is the same for a whole car this frame. */
	static final class Look {
		boolean custom;
		/** Offset from the camera to the car's frame. */
		float x, y, z;
		int paint;
		boolean burnt;
		/** Packed light at the back, middle and front of the car. */
		final int[] light = new int[3];
		float back, front;
		/** Upper bytes for the light coordinates: sun angle and daylight. */
		int sun, day;
		/** Smallest quad worth drawing, in metres. */
		float smallest;
		float low, high, tail, stop, reverse, left, right, dash;
	}

	private CarPainter() {
	}

	private static int light(Look k, float z) {
		float t = Mth.clamp((z - k.back) / (k.front - k.back), 0, 1) * 2;
		int a = k.light[t < 1 ? 0 : 1];
		int b = k.light[t < 1 ? 1 : 2];
		float u = t < 1 ? t : t - 1;
		int block = (int) Mth.lerp(u, a & 0xff, b & 0xff);
		int sky = (int) Mth.lerp(u, a >> 16 & 0xff, b >> 16 & 0xff);
		return k.custom ? block | k.sun << 8 | sky << 16 | k.day << 24 : block | sky << 16;
	}

	/** Packs a unit vector into two signed shorts. */
	private static int octahedral(float x, float y, float z) {
		float s = 1 / (Math.abs(x) + Math.abs(y) + Math.abs(z) + 1e-9f);
		float u = x * s;
		float v = y * s;

		if (z < 0) {
			float t = u;
			u = (1 - Math.abs(v)) * (t >= 0 ? 1 : -1);
			v = (1 - Math.abs(t)) * (v >= 0 ? 1 : -1);
		}

		return (int) (u * 32767) & 0xffff | (int) (v * 32767) << 16;
	}

	private static float glow(Look k, Mat mat, int tag, float damage) {
		float on = switch (mat) {
			case HEADLIGHT -> Math.max(k.low, k.high);
			case TAILLIGHT -> Math.max(k.tail, k.stop);
			case REVERSE -> k.reverse;
			case INDICATOR -> tag == CarMeshes.LAMP_LEFT ? k.left : k.right;
			case GAUGE -> k.dash;
			default -> 0;
		};
		return mat != Mat.GAUGE && damage > 0.45f ? 0 : on;
	}

	private static boolean interior(Mat mat) {
		return mat == Mat.CLOTH || mat == Mat.GAUGE || mat == Mat.LEATHER;
	}

	/** Draws the bodywork, or only its glass. */
	static void body(VertexConsumer out, ClientCar car, Look k, boolean glass) {
		Mesh m = car.meshes.body.mesh;
		CarSkin.Pose p = car.pose;

		for (int q = 0; q < m.quadCount; q++) {
			Mat mat = MATS[m.material[q]];

			if (mat == Mat.GLASS != glass || p.torn[q] || m.span[q] < k.smallest || k.smallest > 0.03f && interior(mat)) {
				continue;
			}

			float cracked = 0;

			if (glass) {
				if (car.shattered[car.pane[q]]) {
					continue;
				}

				cracked = car.cracks[car.pane[q]];
			}

			for (int c = 0; c < 4; c++) {
				int i = m.quads[q * 4 + c];
				float damage = glass ? cracked : p.damage[i];
				vertex(out, k, mat, m.tag[q], p.x[i], p.y[i], p.z[i], p.nx[i], p.ny[i], p.nz[i], m.u[i], m.v[i], m.openness[i], damage, light(k, m.z[i]));
			}
		}
	}

	/** Draws a rigid piece at a position relative to the car's frame, given the directions of its three axes. */
	static void rigid(VertexConsumer out, Mesh m, Look k, float[] o, float[] ax, float[] ay, float[] az, float z, float shade) {
		int light = light(k, z);

		for (int q = 0; q < m.quadCount; q++) {
			if (m.span[q] < k.smallest) {
				continue;
			}

			Mat mat = MATS[m.material[q]];

			for (int c = 0; c < 4; c++) {
				int i = m.quads[q * 4 + c];
				float x = m.x[i];
				float y = m.y[i];
				float w = m.z[i];
				float nx = m.nx[i];
				float ny = m.ny[i];
				float nz = m.nz[i];
				vertex(out, k, mat, 0, o[0] + ax[0] * x + ay[0] * y + az[0] * w, o[1] + ax[1] * x + ay[1] * y + az[1] * w, o[2] + ax[2] * x + ay[2] * y + az[2] * w,
						ax[0] * nx + ay[0] * ny + az[0] * nz, ax[1] * nx + ay[1] * ny + az[1] * nz, ax[2] * nx + ay[2] * ny + az[2] * nz, m.u[i], m.v[i],
						m.openness[i] * shade, 0, light);
			}
		}
	}

	/** Draws a wheel, flattening its tyre against the ground {@code drop} below the hub (zero in the air). */
	static void wheel(VertexConsumer out, Mesh m, Look k, float[] o, float[] ax, float[] ay, float[] az, float z, float drop, float radius) {
		int light = light(k, z);
		float floor = drop > 0.05f ? o[1] - drop : Float.NEGATIVE_INFINITY;

		for (int q = 0; q < m.quadCount; q++) {
			if (m.span[q] < k.smallest) {
				continue;
			}

			Mat mat = MATS[m.material[q]];

			for (int c = 0; c < 4; c++) {
				int i = m.quads[q * 4 + c];
				float x = m.x[i];
				float y = m.y[i];
				float w = m.z[i];
				float vx = o[0] + ax[0] * x + ay[0] * y + az[0] * w;
				float vy = o[1] + ax[1] * x + ay[1] * y + az[1] * w;
				float vz = o[2] + ax[2] * x + ay[2] * y + az[2] * w;

				if (vy < floor) {
					// Squashed rubber bulges out sideways.
					float bulge = Math.min(0.03f, (floor - vy) * 0.5f) * Math.signum(x);
					vx += ax[0] * bulge;
					vz += ax[2] * bulge;
					vy = floor;
				}

				float nx = m.nx[i];
				float ny = m.ny[i];
				float nz = m.nz[i];
				float height = (vy - o[1]) / radius;
				vertex(out, k, mat, 0, vx, vy, vz, ax[0] * nx + ay[0] * ny + az[0] * nz, ax[1] * nx + ay[1] * ny + az[1] * nz, ax[2] * nx + ay[2] * ny + az[2] * nz,
						m.u[i], m.v[i], m.openness[i] * Mth.clamp(0.85f - height * 0.4f, 0.4f, 1), 0, light);
			}
		}
	}

	private static void vertex(VertexConsumer out, Look k, Mat mat, int tag, float x, float y, float z, float nx, float ny, float nz, float u, float v, float open,
			float damage, int light) {
		int rgb = mat.rgb;

		if (mat == Mat.PAINT) {
			rgb = k.burnt ? BURNT_PAINT : k.paint;
		} else if (k.burnt) {
			rgb = (rgb >> 2 & 0x3f3f3f) + 0x080706;
		}

		float glow = k.burnt ? 0 : glow(k, mat, tag, damage);

		if (k.custom) {
			int colour = (int) (Mth.clamp(open, 0, 1) * 255) << 24 | rgb;
			// The half keeps rounding from ever landing on the neighbouring finish.
			out.addVertex(k.x + x, k.y + y, k.z + z, colour, u, v, octahedral(nx, ny, nz), light, (mat.ordinal() + 0.5f) / 127f, Math.min(1, damage), Math.min(1, glow));
			return;
		}

		// The vanilla shader knows nothing of finishes, so everything has to go into colour.
		float shade = (0.28f + 0.72f * open) * (1 - damage * 0.35f);
		int r = Math.min(255, (int) ((rgb >> 16 & 255) * shade));
		int g = Math.min(255, (int) ((rgb >> 8 & 255) * shade));
		int b = Math.min(255, (int) ((rgb & 255) * shade));
		int a = mat == Mat.GLASS ? 120 + (int) (Math.min(1, damage) * 100) : 255;

		if (mat == Mat.GLASS && damage > 0.05f) {
			int c = (int) (Math.min(1, damage) * 170);
			r = Math.max(r, c);
			g = Math.max(g, c);
			b = Math.max(b, c);
		}

		if (glow > 0.05f) {
			light = light & 0xff0000 | 0xf0;
			r = Math.min(255, (int) (r + (255 - r) * glow * 0.4f));
		}

		out.addVertex(k.x + x, k.y + y, k.z + z, a << 24 | r << 16 | g << 8 | b, mat.textured ? u : WHITE_U, mat.textured ? v : WHITE_V, OverlayTexture.NO_OVERLAY, light, nx,
				ny, nz);
	}
}
