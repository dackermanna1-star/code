package net.alicemod.client.rig;

import java.util.ArrayList;
import java.util.List;
import org.joml.Matrix4f;
import org.joml.Matrix4fc;
import org.joml.Vector3f;

/**
 * Alice's hair: a cap on the skull plus individually modelled locks. Every lock is a tapered,
 * ridged ribbon along a curve. Roots follow the head, lengths drape towards the shoulders, and the
 * tips are pushed around by {@link Sway}.
 */
public final class HairMesh {
	public static final int FRINGE = 0;
	public static final int FRONT = 1;
	public static final int BACK = 2;
	public static final int BRAID = 3;
	private static final int SAMPLES = 9;
	private static final Matrix4f IDENTITY = new Matrix4f();

	private static final List<Lock> LOCKS = new ArrayList<>();
	private static final Lock BRAID_PATH;
	private static final Loft CAP = Loft.builder(Atlas.HAIR_CAP).chamfer(0.85f)
		.roundTop(8.85f, 4.42f, 4.42f).ring(7.4f, 4.5f, 4.5f).shade(0.9f).ring(6.55f, 4.46f, 4.46f).shade(0.55f).ring(6.3f, 4.02f, 4.02f).build();
	private static final Loft BACK_PANEL = Loft.builder(Atlas.HAIR_CAP).chamfer(0.9f).center(0.0f, -2.35f)
		.ring(7.2f, 4.48f, 2.1f).ring(3.0f, 4.45f, 2.15f).shade(0.85f).center(0.0f, -2.5f).ring(0.2f, 4.2f, 1.95f).shade(0.65f)
		.center(0.0f, -2.6f).roundBottom(-1.6f, 3.7f, 1.6f).textureScale(0.8f).build();
	private static final Loft SIDE_PANEL_R = side(-4.2f, 3.6f);
	private static final Loft SIDE_PANEL_L = side(4.2f, 2.6f);
	private static final Loft KNOB = Loft.builder(Atlas.HAIR_CAP).chamfer(0.45f)
		.shade(0.7f).ring(1.05f, 0.5f, 0.45f).shade(1.0f).ring(0.45f, 0.95f, 0.78f).ring(-0.15f, 0.9f, 0.76f).shade(0.68f).ring(-0.95f, 0.42f, 0.42f).build();
	private static final Loft TIE = Loft.builder(Atlas.RIBBON).chamfer(0.25f).roundTop(0.42f, 0.72f, 0.66f).roundBottom(-0.42f, 0.72f, 0.66f).build();
	private static final Loft BOW = Loft.builder(Atlas.RIBBON).chamfer(0.2f).ring(0.15f, 0.2f, 0.18f).ring(-0.7f, 0.5f, 0.24f).roundBottom(-1.35f, 0.62f, 0.22f).build();

	static {
		// Swept fringe. The parting sits above her left eye.
		lock(FRINGE, 0.62f, 0.42f, 0.0f, 0, 1.0f, 0, 0.15f, 1, 1.3f, 8.75f, 2.6f, 0.4f, 8.5f, 4.75f, -1.2f, 7.35f, 5.1f, -2.5f, 6.15f, 4.95f, -3.3f, 5.1f, 4.6f);
		lock(FRINGE, 0.75f, 0.45f, 0.0f, 3, 0.96f, -0.3f, 0.2f, 1, 1.1f, 8.85f, 1.8f, -1.0f, 8.7f, 4.45f, -2.8f, 7.5f, 4.95f, -4.0f, 5.9f, 4.5f, -4.55f, 4.2f, 3.8f);
		lock(FRINGE, 0.55f, 0.4f, 0.0f, 6, 1.04f, 0, 0.1f, 1, 1.45f, 8.7f, 3.0f, 1.05f, 8.35f, 4.85f, 0.15f, 7.4f, 5.2f, -0.75f, 6.5f, 5.1f, -1.45f, 5.75f, 4.85f);
		lock(FRINGE, 0.42f, 0.35f, 0.0f, 9, 1.08f, 0, 0.1f, 1, 1.55f, 8.7f, 3.2f, 1.5f, 8.2f, 4.9f, 1.05f, 7.45f, 5.2f, 0.5f, 6.85f, 5.15f, 0.05f, 6.35f, 4.95f);
		lock(FRINGE, 0.6f, 0.42f, 0.0f, 12, 1.0f, 0.1f, 0.1f, 1, 1.5f, 8.75f, 2.8f, 2.1f, 8.4f, 4.75f, 3.0f, 7.4f, 4.95f, 3.75f, 6.2f, 4.75f, 4.25f, 5.0f, 4.35f);
		lock(FRINGE, 0.42f, 0.35f, 0.0f, 2, 1.06f, 0, 0.1f, 1, 1.6f, 8.7f, 3.2f, 1.9f, 8.15f, 4.9f, 2.35f, 7.45f, 5.1f, 2.85f, 6.8f, 5.0f, 3.2f, 6.2f, 4.85f);
		lock(FRINGE, 0.7f, 0.45f, 0.0f, 5, 0.94f, 0.5f, 0.2f, 0.8f, 1.6f, 8.85f, 1.6f, 3.1f, 8.6f, 3.6f, 4.35f, 7.4f, 3.9f, 4.75f, 5.8f, 3.6f, 4.8f, 4.3f, 3.2f);
		// A few flyaways on the crown so the silhouette is not a box.
		lock(FRINGE, 0.28f, 0.22f, 0.0f, 8, 1.1f, 0, 1, 0.2f, 0.4f, 8.7f, -0.4f, 0.7f, 9.7f, 0.1f, 1.4f, 10.15f, 0.9f, 2.2f, 10.0f, 1.6f, 2.8f, 9.5f, 2.1f);
		lock(FRINGE, 0.55f, 0.35f, 0.0f, 10, 1.02f, -0.6f, 1, 0, 0.8f, 8.7f, 1.0f, -0.8f, 9.25f, 0.6f, -2.6f, 9.1f, 0.0f, -4.1f, 8.3f, -0.6f, -4.9f, 7.0f, -1.0f);
		lock(FRINGE, 0.55f, 0.35f, 0.0f, 13, 1.0f, 0.6f, 1, 0, 1.4f, 8.7f, 0.6f, 2.6f, 9.2f, 0.2f, 3.9f, 8.7f, -0.4f, 4.7f, 7.7f, -0.9f, 5.0f, 6.4f, -1.4f);
		lock(FRINGE, 0.7f, 0.35f, 0.0f, 4, 0.98f, 0, 1, -0.6f, 0.6f, 8.8f, -0.5f, 0.0f, 9.2f, -2.2f, -0.6f, 8.8f, -3.9f, -0.9f, 7.6f, -5.0f, -1.0f, 6.0f, -5.3f);

		// Face-framing locks.
		lock(FRONT, 0.78f, 0.5f, 0.75f, 1, 1.02f, -0.8f, 0, 0.6f, -4.1f, 7.3f, 2.9f, -4.85f, 4.8f, 3.3f, -4.7f, 1.8f, 3.45f, -5.0f, -1.2f, 3.3f, -4.5f, -4.6f, 3.5f);
		lock(FRONT, 0.62f, 0.45f, 0.8f, 11, 0.92f, -1, 0, 0.2f, -4.2f, 7.0f, 1.4f, -4.95f, 4.2f, 1.8f, -5.0f, 0.8f, 2.1f, -5.3f, -2.6f, 2.6f, -4.9f, -6.4f, 2.7f);
		lock(FRONT, 0.6f, 0.45f, 0.5f, 7, 1.02f, 0.8f, 0, 0.6f, 4.1f, 7.2f, 3.1f, 4.85f, 5.2f, 3.4f, 4.75f, 3.0f, 3.55f, 4.95f, 1.0f, 3.5f, 4.5f, -1.2f, 3.7f);

		// Long waves down her back, in two overlapping layers.
		for (int i = 0; i < 6; i++) {
			float x = -3.75f + i * 1.5f;
			float wave = (i & 1) == 0 ? 0.35f : -0.35f;
			float end = -8.2f - (i % 3) * 0.9f;
			lock(BACK, 0.98f, 0.55f, 0.92f, 2 + i * 5, 0.86f, x * 0.08f, 0, -1,
				x * 0.95f, 5.5f, -4.2f, x * 1.08f + wave, 1.5f, -4.9f, x * 1.05f - wave, -2.8f, -4.5f, x * 1.0f + wave, -6.0f, -3.9f, x * 0.92f - wave, end, -4.5f);
		}
		for (int i = 0; i < 5; i++) {
			float x = -3.3f + i * 1.65f;
			float wave = (i & 1) == 0 ? -0.4f : 0.4f;
			float end = -5.6f - (i * 2 % 3) * 0.8f;
			lock(BACK, 0.9f, 0.5f, 0.9f, 4 + i * 5, 1.0f, x * 0.1f, 0.1f, -1,
				x * 0.8f, 7.6f, -4.3f, x * 1.05f, 4.0f, -5.3f, x * 1.12f + wave, 0.2f, -5.5f, x * 1.1f - wave, -3.2f, -4.9f, x * 1.0f + wave, end, -5.3f);
		}
		lock(BACK, 0.8f, 0.5f, 0.85f, 9, 0.95f, -1, 0, -0.4f, -4.2f, 6.8f, -1.2f, -5.0f, 3.4f, -1.8f, -5.0f, 0.0f, -2.4f, -4.9f, -3.4f, -2.9f, -4.5f, -7.0f, -3.2f);
		lock(BACK, 0.8f, 0.5f, 0.85f, 12, 0.95f, 1, 0, -0.4f, 4.2f, 6.8f, -1.6f, 5.0f, 3.4f, -2.2f, 5.0f, 0.0f, -2.7f, 4.9f, -3.2f, -3.0f, 4.6f, -6.4f, -3.4f);

		BRAID_PATH = new Lock(BRAID, 0.0f, 0.0f, 0.95f, 0, 1.0f, new Vector3f(0.15f, 0, 1).normalize(),
			curve(4.45f, 4.2f, 1.0f, 4.95f, 1.2f, 2.0f, 4.45f, -1.8f, 3.35f, 3.75f, -5.2f, 3.55f, 3.55f, -8.8f, 3.35f));
	}

	private HairMesh() {
	}

	private static Loft side(float x, float bottom) {
		return Loft.builder(Atlas.HAIR_CAP).chamfer(0.35f).center(x, 1.0f)
			.ring(7.2f, 0.42f, 2.6f).ring(5.2f, 0.45f, 2.45f).shade(0.8f).center(x, 0.6f).roundBottom(bottom, 0.4f, 1.9f).build();
	}

	private static void lock(int group, float width, float thickness, float drape, int column, float shade, float ox, float oy, float oz, float... points) {
		LOCKS.add(new Lock(group, width, thickness, drape, column, shade, new Vector3f(ox, oy, oz).normalize(), curve(points)));
	}

	/** Catmull-Rom through the control points, resampled evenly. */
	private static Vector3f[] curve(float... p) {
		int n = p.length / 3;
		Vector3f[] out = new Vector3f[SAMPLES];
		for (int s = 0; s < SAMPLES; s++) {
			float f = s / (float) (SAMPLES - 1) * (n - 1);
			int i = Math.min((int) f, n - 2);
			float t = f - i;
			out[s] = new Vector3f();
			for (int axis = 0; axis < 3; axis++) {
				float a = p[Math.max(i - 1, 0) * 3 + axis];
				float b = p[i * 3 + axis];
				float c = p[(i + 1) * 3 + axis];
				float d = p[Math.min(i + 2, n - 1) * 3 + axis];
				float value = 0.5f * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
				out[s].setComponent(axis, value);
			}
		}
		return out;
	}

	public static void emit(MeshWriter out, Skeleton s, Sway sway) {
		CAP.emit(out, s.head);
		BACK_PANEL.emit(out, s.head);
		SIDE_PANEL_R.emit(out, s.head);
		SIDE_PANEL_L.emit(out, s.head);
		out.bone(IDENTITY);
		for (Lock lock : LOCKS) {
			ribbon(out, lock, deform(lock, s, sway), s);
		}
		braid(out, s, sway);
		daisy(out, s.head);
	}

	private static Vector3f[] deform(Lock lock, Skeleton s, Sway sway) {
		Vector3f[] result = new Vector3f[SAMPLES];
		Vector3f rest = new Vector3f();
		Vector3f push = new Vector3f();
		for (int i = 0; i < SAMPLES; i++) {
			float t = i / (float) (SAMPLES - 1);
			Vector3f p = s.head.transformPosition(lock.points[i], new Vector3f());
			s.headRest.transformPosition(lock.points[i], rest);
			float w = lock.drape * smooth(t * 1.25f);
			p.lerp(rest, w);
			sway.offset(lock.group, lock.column, t, push);
			s.chest.transformDirection(push);
			result[i] = p.add(push);
		}
		return result;
	}

	private static void ribbon(MeshWriter out, Lock lock, Vector3f[] p, Skeleton s) {
		Vector3f tangent = new Vector3f();
		Vector3f headOut = s.head.transformDirection(lock.outward, new Vector3f());
		Vector3f restOut = s.headRest.transformDirection(lock.outward, new Vector3f());
		Vector3f outward = new Vector3f();
		Vector3f[][] ring = new Vector3f[SAMPLES][];
		Vector3f[][] normal = new Vector3f[SAMPLES][];
		for (int i = 0; i < SAMPLES; i++) {
			float t = i / (float) (SAMPLES - 1);
			p[Math.min(i + 1, SAMPLES - 1)].sub(p[Math.max(i - 1, 0)], tangent).normalize();
			outward.set(headOut).lerp(restOut, lock.drape * smooth(t));
			outward.fma(-outward.dot(tangent), tangent).normalize();
			Vector3f side = tangent.cross(outward, new Vector3f()).normalize();
			// Full at the root, swelling slightly, then tapering to a point.
			float taper = t < 0.35f ? 0.75f + 0.25f * (t / 0.35f) : (float) Math.sqrt(Math.max(0.0f, 1.0f - Math.pow((t - 0.35f) / 0.65f, 1.8)));
			float w = lock.width * Math.max(0.04f, taper);
			float h = lock.thickness * Math.max(0.06f, taper);
			ring[i] = new Vector3f[] {
				new Vector3f(p[i]).fma(-w, side),
				new Vector3f(p[i]).fma(-w * 0.45f, side).fma(h, outward),
				new Vector3f(p[i]).fma(w * 0.45f, side).fma(h, outward),
				new Vector3f(p[i]).fma(w, side),
				new Vector3f(p[i]).fma(w * 0.4f, side).fma(-h * 0.7f, outward),
				new Vector3f(p[i]).fma(-w * 0.4f, side).fma(-h * 0.7f, outward),
			};
			normal[i] = new Vector3f[] {
				new Vector3f(side).mul(-0.9f).fma(0.35f, outward),
				new Vector3f(outward).fma(-0.35f, side),
				new Vector3f(outward).fma(0.35f, side),
				new Vector3f(side).mul(0.9f).fma(0.35f, outward),
				new Vector3f(outward).mul(-1).fma(0.4f, side),
				new Vector3f(outward).mul(-1).fma(-0.4f, side),
			};
		}
		float u0 = lock.column % 13 * 8.0f;
		float[] us = {0.0f, 6.0f, 16.0f, 22.0f, 16.0f, 6.0f, 0.0f};
		for (int i = 0; i < SAMPLES - 1; i++) {
			for (int c = 0; c < 6; c++) {
				int n = (c + 1) % 6;
				float dark = c >= 3 ? 0.62f : 1.0f;
				hair(out, ring[i][c], normal[i][c], u0 + us[c], i, lock.shade * dark);
				hair(out, ring[i][n], normal[i][n], u0 + us[c + 1], i, lock.shade * dark);
				hair(out, ring[i + 1][n], normal[i + 1][n], u0 + us[c + 1], i + 1, lock.shade * dark);
				hair(out, ring[i + 1][c], normal[i + 1][c], u0 + us[c], i + 1, lock.shade * dark);
			}
		}
	}

	private static void hair(MeshWriter out, Vector3f p, Vector3f n, float u, int sample, float shade) {
		float t = sample / (float) (SAMPLES - 1);
		out.vertex(p.x, p.y, p.z, (Atlas.HAIR.x() + 0.5f + u) / Atlas.SIZE, Atlas.HAIR.v(0.01f + t * 0.98f), n.x, n.y, n.z, shade);
	}

	private static void braid(MeshWriter out, Skeleton s, Sway sway) {
		Vector3f[] p = deform(BRAID_PATH, s, sway);
		Vector3f outward = s.headRest.transformDirection(BRAID_PATH.outward, new Vector3f());
		int knobs = 15;
		for (int k = 0; k <= knobs + 1; k++) {
			float t = Math.min(k / (knobs + 0.6f), 1.0f) * (SAMPLES - 1);
			int i = Math.min((int) t, SAMPLES - 2);
			Vector3f at = p[i].lerp(p[i + 1], t - i, new Vector3f());
			Vector3f up = p[i].sub(p[i + 1], new Vector3f()).normalize();
			Vector3f front = new Vector3f(outward).fma(-outward.dot(up), up).normalize();
			Vector3f side = up.cross(front, new Vector3f());
			Matrix4f m = new Matrix4f(side.x, side.y, side.z, 0, up.x, up.y, up.z, 0, front.x, front.y, front.z, 0, at.x, at.y, at.z, 1);
			if (k < knobs) {
				float size = 1.08f - k * 0.027f;
				float lean = (k & 1) == 0 ? 1.0f : -1.0f;
				KNOB.emit(out, m.translate(lean * 0.34f * size, 0, 0).rotateZ(lean * 0.62f).scale(size));
			} else if (k == knobs) {
				TIE.emit(out, m.scale(0.85f));
				BOW.emit(out, m.translate(0.45f, 0.0f, 0.4f, new Matrix4f()).rotateZ(0.7f));
				BOW.emit(out, m.translate(-0.45f, 0.0f, 0.4f, new Matrix4f()).rotateZ(-0.7f));
			} else {
				KNOB.emit(out, m.translate(0, -0.9f, 0).scale(0.62f, 1.1f, 0.62f));
			}
		}
		out.bone(IDENTITY);
	}

	/** The flower she wears behind her right temple. */
	private static void daisy(MeshWriter out, Matrix4fc head) {
		Matrix4f m = new Matrix4f(head).translate(-4.95f, 6.35f, 3.35f).rotateY(-0.95f).rotateZ(0.25f);
		out.bone(m);
		for (int layer = 0; layer < 2; layer++) {
			float r = layer == 0 ? 1.15f : 0.8f;
			float z = layer * 0.22f;
			float spin = layer * 0.6f;
			for (int side = 0; side < 2; side++) {
				for (int c = 0; c < 4; c++) {
					int corner = side == 0 ? c : 3 - c;
					float cx = corner == 0 || corner == 1 ? -1 : 1;
					float cy = corner == 0 || corner == 3 ? 1 : -1;
					float x = (float) (cx * Math.cos(spin) - cy * Math.sin(spin)) * r;
					float y = (float) (cx * Math.sin(spin) + cy * Math.cos(spin)) * r;
					out.vertex(x, y, z, Atlas.DAISY.u(cx * 0.5f + 0.5f), Atlas.DAISY.v(0.5f - cy * 0.5f), 0, 0.5f, side == 0 ? 1 : -1, 1.0f);
				}
			}
		}
	}

	private static float smooth(float t) {
		t = Math.clamp(t, 0.0f, 1.0f);
		return t * t * (3.0f - 2.0f * t);
	}

	private record Lock(int group, float width, float thickness, float drape, int column, float shade, Vector3f outward, Vector3f[] points) {
	}

	/** Dynamic displacement for each group of hair, in chest space, plus a gentle idle breeze. */
	public static final class Sway {
		public final float[] x = new float[4];
		public final float[] z = new float[4];
		public float time;
		public float breeze = 1.0f;

		public void copyFrom(Sway other) {
			System.arraycopy(other.x, 0, this.x, 0, 4);
			System.arraycopy(other.z, 0, this.z, 0, 4);
			this.time = other.time;
			this.breeze = other.breeze;
		}

		void offset(int group, int column, float t, Vector3f out) {
			float bend = t * t;
			float phase = column * 1.7f;
			float amplitude = (group == FRINGE ? 0.07f : 0.22f) * this.breeze * bend;
			float wx = (float) Math.sin(this.time * 1.5f + phase + t * 2.0f) * amplitude;
			float wz = (float) Math.sin(this.time * 1.1f + phase * 0.7f + t * 1.4f) * amplitude * 0.7f;
			float dz = this.z[group] * bend;
			if (group == BACK) {
				dz = Math.min(dz, 0.35f * bend);
			} else if (group != FRINGE) {
				dz = Math.max(dz, -0.3f * bend);
			}
			out.set(this.x[group] * bend + wx, (Math.abs(this.x[group]) + Math.abs(dz)) * 0.18f * bend, dz + wz);
		}
	}
}
