package net.alicemod.client.face;

import net.alicemod.client.rig.Atlas;
import net.alicemod.client.rig.Loft;
import net.alicemod.client.rig.MeshWriter;
import net.minecraft.client.renderer.LightTexture;
import org.joml.Matrix4fc;

/**
 * Builds the head and every facial feature from a {@link FacePose}, fresh each frame. Features are
 * real geometry rather than texture swaps, which is what lets eyes, lids, brows and mouth move
 * independently and pass smoothly through every in-between shape.
 *
 * <p>Head space: x -4..4 (positive is her left), y 0 (chin) to 8 (crown), face plane at z = 4.
 */
public final class FaceMesh {
	private static final float FACE_Z = 4.0f;
	private static final Loft HEAD = Loft.builder(Atlas.HEAD).chamfer(0.7f).lift(0.55f)
		.roundTop(8.0f, 4.0f, 4.0f).ring(4.0f, 4.0f, 4.0f).ring(1.7f, 4.0f, 4.0f).shade(0.93f).ring(0.9f, 3.85f, 3.95f).shade(0.82f)
		.roundBottom(0.0f, 3.65f, 3.9f).build();

	private static final int EYE_STRIPS = 12;
	private static final float EYE_X = 1.95f;
	private static final float EYE_HALF_WIDTH = 1.12f;
	private static final float EYE_BOTTOM = 2.45f;
	private static final float EYE_TOP = 4.85f;
	private static final float IRIS_HALF_WIDTH = 0.8f;
	private static final float IRIS_HALF_HEIGHT = 0.95f;

	private static final int MOUTH_STRIPS = 18;
	private static final float MOUTH_HALF_WIDTH = 1.05f;
	private static final float MOUTH_CENTER_Y = 1.18f;

	private static final int LASH = 0xFF2B1410;
	private static final int BROW = 0xFF9A3E12;
	private static final int BROW_DARK = 0xFF77300F;
	private static final int LIP_UPPER = 0xFFC66A5C;
	private static final int LIP_LOWER = 0xFFDD8474;
	private static final int LIP_LINE = 0xFF7E302B;
	private static final int MOUTH_INSIDE = 0xFF5A1720;
	private static final int MOUTH_DEEP = 0xFF31090F;
	private static final int TOOTH = 0xFFFFFBF2;
	private static final int TOOTH_SHADE = 0xFFE4DACB;
	private static final int TONGUE = 0xFFD9636A;
	private static final int EYE_WHITE = 0xFFFFFFFF;
	private static final int EYE_WHITE_SHADE = 0xFFB9BCCB;

	/** Distance between stacked features; grows with camera distance so they never z-fight. */
	private float layer = 0.03f;

	public void emit(MeshWriter out, Matrix4fc head, FacePose pose, float cameraDistance) {
		this.layer = 0.03f * Math.max(1.0f, cameraDistance / 10.0f);
		HEAD.emit(out, head);
		out.bone(head);
		this.cheeks(out, pose);
		this.eye(out, pose, -1.0f, pose.get(FaceChannel.LID_R));
		this.eye(out, pose, 1.0f, pose.get(FaceChannel.LID_L));
		this.brow(out, -1.0f, pose.get(FaceChannel.BROW_IN_R), pose.get(FaceChannel.BROW_OUT_R), pose.get(FaceChannel.BROW_ARCH));
		this.brow(out, 1.0f, pose.get(FaceChannel.BROW_IN_L), pose.get(FaceChannel.BROW_OUT_L), pose.get(FaceChannel.BROW_ARCH));
		this.nose(out);
		this.mouth(out, pose);
	}

	// --- eyes -------------------------------------------------------------------------------

	private void eye(MeshWriter out, FacePose pose, float side, float lid) {
		float slant = pose.get(FaceChannel.LID_SLANT);
		float squint = pose.get(FaceChannel.SQUINT);
		float open = Math.clamp(lid, 0.0f, 1.3f);
		float cx = side * EYE_X;
		float[] xs = new float[EYE_STRIPS + 1];
		float[] lower = new float[EYE_STRIPS + 1];
		float[] upper = new float[EYE_STRIPS + 1];
		// Closed lids meet in a gentle downward curve; with raised cheeks they arch up instead (^ ^).
		float closedArch = -0.32f + 0.95f * Math.clamp(squint, 0.0f, 1.0f);
		float closedY = EYE_BOTTOM + 0.55f + 0.35f * squint;
		for (int i = 0; i <= EYE_STRIPS; i++) {
			float n = i / (float) EYE_STRIPS * 2.0f - 1.0f;
			float a = Math.abs(n);
			xs[i] = cx + n * EYE_HALF_WIDTH;
			float shapeTop = EYE_TOP - 0.55f * a * a * a + (open > 1.0f ? (open - 1.0f) * 0.9f : 0.0f);
			float shapeBottom = EYE_BOTTOM + 0.5f * a * a * a * a - (open > 1.0f ? (open - 1.0f) * 0.3f : 0.0f);
			// Towards the nose is negative side*n.
			float inner = -side * n;
			float lidLine = EYE_BOTTOM + (EYE_TOP - EYE_BOTTOM) * Math.min(open, 1.0f) * 1.04f - slant * 0.62f * (inner + 0.15f) - 0.22f * a * a * (1.0f - open);
			float cheek = shapeBottom + squint * (0.95f - 0.35f * a * a);
			float closed = closedY + closedArch * (1.0f - a * a);
			float blend = smooth(open / 0.45f);
			lower[i] = closed + (cheek - closed) * blend;
			upper[i] = closed + (Math.min(shapeTop, lidLine) - closed) * blend;
			if (upper[i] < lower[i]) {
				upper[i] = lower[i] = (upper[i] + lower[i]) * 0.5f;
			}
		}

		// Skin around the eye: a soft shadow under the brow, and the lid itself when lowered.
		float z = FACE_Z + this.layer;
		for (int i = 0; i < EYE_STRIPS; i++) {
			float top0 = EYE_TOP + 0.35f;
			// Tint fades out towards the corners, so the lid has no visible outline.
			int lid0 = tint(0xFFE9B5A6, rim(i));
			int lid1 = tint(0xFFE9B5A6, rim(i + 1));
			this.skinVertex(out, xs[i], top0, z, 0xFFFFFFFF);
			this.skinVertex(out, xs[i], upper[i], z, lid0);
			this.skinVertex(out, xs[i + 1], upper[i + 1], z, lid1);
			this.skinVertex(out, xs[i + 1], top0, z, 0xFFFFFFFF);
			this.skinVertex(out, xs[i], lower[i], z, tint(0xFFEBC4B8, rim(i)));
			this.skinVertex(out, xs[i], lower[i] - 0.32f, z, 0xFFFFFFFF);
			this.skinVertex(out, xs[i + 1], lower[i + 1] - 0.32f, z, 0xFFFFFFFF);
			this.skinVertex(out, xs[i + 1], lower[i + 1], z, tint(0xFFEBC4B8, rim(i + 1)));
		}
		// Crease above an open eye.
		if (open > 0.35f) {
			for (int i = 0; i < EYE_STRIPS; i++) {
				float y0 = upper[i] + 0.3f;
				float y1 = upper[i + 1] + 0.3f;
				this.skin(out, xs[i], xs[i + 1], y0, y1, y0 + 0.1f, y1 + 0.1f, z + this.layer * 0.5f, 0xFFD9A290, 0xFFD9A290);
			}
		}

		z += this.layer;
		float gazeX = cx + pose.get(FaceChannel.GAZE_X) * 0.44f;
		float gazeY = (EYE_TOP + EYE_BOTTOM) * 0.5f + 0.02f + pose.get(FaceChannel.GAZE_Y) * 0.42f;
		for (int i = 0; i < EYE_STRIPS; i++) {
			if (upper[i] - lower[i] < 0.02f && upper[i + 1] - lower[i + 1] < 0.02f) {
				continue;
			}
			// White of the eye, shaded by the lid above it.
			float m0 = upper[i] + (lower[i] - upper[i]) * 0.38f;
			float m1 = upper[i + 1] + (lower[i + 1] - upper[i + 1]) * 0.38f;
			this.flat(out, xs[i], xs[i + 1], m0, m1, upper[i], upper[i + 1], z, EYE_WHITE, EYE_WHITE_SHADE, true);
			this.flat(out, xs[i], xs[i + 1], lower[i], lower[i + 1], m0, m1, z, EYE_WHITE, EYE_WHITE, true);
		}
		float dilate = pose.get(FaceChannel.PUPIL);
		float irisScale = 1.0f + (dilate - 1.0f) * 0.12f;
		this.clipped(out, xs, lower, upper, gazeX, gazeY, IRIS_HALF_WIDTH * irisScale, IRIS_HALF_HEIGHT * irisScale, z + this.layer, Atlas.IRIS, -1);
		this.clipped(out, xs, lower, upper, gazeX, gazeY + 0.03f, 0.38f * dilate, 0.5f * dilate, z + this.layer * 2.0f, Atlas.PUPIL, 0xFF1A1210);
		// Catch lights barely follow the iris, which is what makes the eyes look wet and alive.
		float wet = pose.get(FaceChannel.TEARS);
		float glintX = cx + pose.get(FaceChannel.GAZE_X) * 0.3f - 0.3f;
		float glintY = gazeY + 0.42f;
		this.glint(out, xs, lower, upper, glintX, glintY, 0.24f + wet * 0.05f, 0.27f + wet * 0.05f, z + this.layer * 3.0f, 0xFFFFFFFF);
		this.glint(out, xs, lower, upper, glintX + 0.62f, glintY - 0.85f, 0.13f + wet * 0.16f, 0.12f + wet * 0.06f, z + this.layer * 3.0f, 0xFFE9FFF4);

		this.lashes(out, xs, upper, lower, side, open);
		if (wet > 0.05f) {
			for (int i = 2; i < EYE_STRIPS - 2; i++) {
				this.flat(out, xs[i], xs[i + 1], lower[i], lower[i + 1], lower[i] + 0.22f * wet, lower[i + 1] + 0.22f * wet, z + this.layer * 3.5f, 0xFFF4FBFF, 0xFFCFE6F4, true);
			}
		}
	}

	/** 0 at the corners of the eye, 1 across its middle. */
	private static float rim(int strip) {
		float n = Math.abs(strip / (float) EYE_STRIPS * 2.0f - 1.0f);
		return 1.0f - n * n * n;
	}

	/** Dark extruded upper lash line with an outer flick, plus a thin lower line. */
	private void lashes(MeshWriter out, float[] xs, float[] upper, float[] lower, float side, float open) {
		float back = FACE_Z + this.layer;
		float front = FACE_Z + this.layer * 5.0f + 0.14f;
		for (int i = 0; i < EYE_STRIPS; i++) {
			float outerness = side * ((i + 0.5f) / EYE_STRIPS * 2.0f - 1.0f) * 0.5f + 0.5f;
			float thick = 0.13f + 0.13f * outerness;
			this.ridge(out, xs[i], xs[i + 1], upper[i] - 0.03f, upper[i + 1] - 0.03f, upper[i] + thick, upper[i + 1] + thick, back, front, LASH, LASH);
			this.flat(out, xs[i], xs[i + 1], lower[i] - 0.06f, lower[i + 1] - 0.06f, lower[i] + 0.02f, lower[i + 1] + 0.02f, back + this.layer * 3.0f, 0xFF9A5B4C, 0xFF9A5B4C, false);
		}
		int corner = side > 0.0f ? EYE_STRIPS : 0;
		float x = xs[corner];
		float y = upper[corner];
		float flick = 0.16f + 0.2f * Math.min(open, 1.0f);
		for (int k = 0; k < 2; k++) {
			float len = 0.42f - k * 0.12f;
			float base = y + 0.22f - k * 0.22f;
			float tip = base + flick - k * 0.1f;
			float x0 = x - side * 0.08f;
			float x1 = x + side * len;
			if (side > 0.0f) {
				this.ridge(out, x0, x1, base - 0.16f, tip - 0.04f, base, tip, back, front, LASH, LASH);
			} else {
				this.ridge(out, x1, x0, tip - 0.04f, base - 0.16f, tip, base, back, front, LASH, LASH);
			}
		}
	}

	private void glint(MeshWriter out, float[] xs, float[] lower, float[] upper, float x, float y, float hw, float hh, float z, int color) {
		this.clip(out, xs, lower, upper, x, y, hw, hh, z, Atlas.WHITE, color, LightTexture.FULL_BRIGHT);
	}

	private void clipped(MeshWriter out, float[] xs, float[] lower, float[] upper, float x, float y, float hw, float hh, float z, Atlas.Rect rect, int color) {
		this.clip(out, xs, lower, upper, x, y, hw, hh, z, rect, color, out.light());
	}

	/** Draws a textured rectangle, cut to the area between two curves sampled at {@code xs}. */
	private void clip(
		MeshWriter out, float[] xs, float[] lower, float[] upper, float x, float y, float hw, float hh, float z, Atlas.Rect rect, int color, int light
	) {
		float left = x - hw;
		float right = x + hw;
		for (int i = 0; i < xs.length - 1; i++) {
			float x0 = Math.max(xs[i], left);
			float x1 = Math.min(xs[i + 1], right);
			if (x1 <= x0) {
				continue;
			}
			float span = xs[i + 1] - xs[i];
			float t0 = (x0 - xs[i]) / span;
			float t1 = (x1 - xs[i]) / span;
			float b0 = Math.max(lower[i] + (lower[i + 1] - lower[i]) * t0, y - hh);
			float b1 = Math.max(lower[i] + (lower[i + 1] - lower[i]) * t1, y - hh);
			float a0 = Math.min(upper[i] + (upper[i + 1] - upper[i]) * t0, y + hh);
			float a1 = Math.min(upper[i] + (upper[i + 1] - upper[i]) * t1, y + hh);
			if (a0 <= b0 && a1 <= b1) {
				continue;
			}
			a0 = Math.max(a0, b0);
			a1 = Math.max(a1, b1);
			float u0 = rect.u((x0 - left) / (2 * hw));
			float u1 = rect.u((x1 - left) / (2 * hw));
			out.vertex(x0, a0, z, u0, rect.v((y + hh - a0) / (2 * hh)), 0, 0.8f, 0.6f, color, light);
			out.vertex(x0, b0, z, u0, rect.v((y + hh - b0) / (2 * hh)), 0, 0.8f, 0.6f, color, light);
			out.vertex(x1, b1, z, u1, rect.v((y + hh - b1) / (2 * hh)), 0, 0.8f, 0.6f, color, light);
			out.vertex(x1, a1, z, u1, rect.v((y + hh - a1) / (2 * hh)), 0, 0.8f, 0.6f, color, light);
		}
	}

	// --- brows, nose, cheeks ----------------------------------------------------------------

	private void brow(MeshWriter out, float side, float inner, float outer, float arch) {
		int strips = 7;
		float back = FACE_Z;
		float front = FACE_Z + 0.34f;
		for (int i = 0; i < strips; i++) {
			float t0 = i / (float) strips;
			float t1 = (i + 1) / (float) strips;
			float x0 = side * (0.72f + 2.45f * t0);
			float x1 = side * (0.72f + 2.45f * t1);
			float y0 = browY(t0, inner, outer, arch);
			float y1 = browY(t1, inner, outer, arch);
			float h0 = 0.27f * browThickness(t0);
			float h1 = 0.27f * browThickness(t1);
			if (side > 0.0f) {
				this.ridge(out, x0, x1, y0 - h0, y1 - h1, y0 + h0, y1 + h1, back, front, BROW_DARK, BROW);
			} else {
				this.ridge(out, x1, x0, y1 - h1, y0 - h0, y1 + h1, y0 + h0, back, front, BROW_DARK, BROW);
			}
		}
	}

	private static float browY(float t, float inner, float outer, float arch) {
		return 5.55f + inner * 0.95f * (1.0f - t) * (1.0f - t * 0.4f) + outer * 0.85f * t + (0.34f + arch * 0.6f) * 4.0f * t * (1.0f - t) * (0.6f + 0.5f * t);
	}

	private static float browThickness(float t) {
		return t < 0.2f ? 0.75f + t * 1.25f : 1.0f - (t - 0.2f) * 0.85f;
	}

	private void nose(MeshWriter out) {
		float x = 0.42f;
		float top = 2.75f;
		float bottom = 2.02f;
		float z = FACE_Z;
		float tip = FACE_Z + 0.46f;
		int skin = 0xFFFFF3EC;
		int under = 0xFFD9A08C;
		// Bridge, underside and two sides; the skin texture carries on from the face.
		this.skinQuad(out, -x * 0.55f, x * 0.55f, top, z, -x * 0.8f, x * 0.8f, bottom + 0.12f, tip, 0, 0.7f, 1.0f, 0xFFFFFFFF, skin);
		this.skinQuad(out, -x * 0.8f, x * 0.8f, bottom + 0.12f, tip, -x, x, bottom, z, 0, -0.9f, 0.3f, under, under);
		for (float side = -1.0f; side <= 1.0f; side += 2.0f) {
			float ax = side * x * 0.55f;
			float bx = side * x * 0.8f;
			float cx = side * x;
			float u = faceU(cx);
			if (side > 0) {
				tri(out, bx, bottom + 0.12f, tip, cx, bottom, z, ax, top, z, u, side, 0xFFF0CDBD);
			} else {
				tri(out, ax, top, z, cx, bottom, z, bx, bottom + 0.12f, tip, u, side, 0xFFF0CDBD);
			}
		}
	}

	private static void tri(MeshWriter out, float x0, float y0, float z0, float x1, float y1, float z1, float x2, float y2, float z2, float u, float side, int color) {
		float v = faceV(2.4f);
		out.vertex(x0, y0, z0, u, v, side, 0.1f, 0.4f, color, out.light());
		out.vertex(x1, y1, z1, u, v, side, 0.1f, 0.4f, color, out.light());
		out.vertex(x2, y2, z2, u, v, side, 0.1f, 0.4f, color, out.light());
		out.vertex(x2, y2, z2, u, v, side, 0.1f, 0.4f, color, out.light());
	}

	/** Blush, drawn as tinted skin that fades to untinted at its rim so there is no visible edge. */
	private void cheeks(MeshWriter out, FacePose pose) {
		float blush = Math.clamp(0.22f + pose.get(FaceChannel.BLUSH), 0.0f, 1.0f);
		float lift = pose.get(FaceChannel.CHEEK) * 0.35f;
		int full = tint(0xFFF28C82, blush);
		for (float side = -1.0f; side <= 1.0f; side += 2.0f) {
			float cx = side * 2.55f;
			float cy = 2.0f + lift;
			int rim = 10;
			for (int i = 0; i < rim; i += 2) {
				float[] a = {angle(i, rim), angle(i + 1, rim), angle(i + 2, rim)};
				float z = FACE_Z + this.layer * 0.5f;
				this.skinVertex(out, cx, cy, z, full);
				for (float angle : a) {
					float x = Math.clamp(cx + (float) Math.cos(angle) * 0.95f, -3.29f, 3.29f);
					float y = Math.max(cy + (float) Math.sin(angle) * 0.62f, 1.7f);
					this.skinVertex(out, x, y, z, 0xFFFFFFFF);
				}
			}
		}
	}

	private static float angle(int i, int count) {
		return (float) (i * Math.PI * 2.0 / count);
	}

	// --- mouth ------------------------------------------------------------------------------

	private void mouth(MeshWriter out, FacePose pose) {
		float round = Math.clamp(pose.get(FaceChannel.MOUTH_ROUND), 0.0f, 1.0f);
		float open = Math.max(0.0f, pose.get(FaceChannel.MOUTH_OPEN));
		float press = Math.clamp(pose.get(FaceChannel.LIP_PRESS), 0.0f, 1.0f);
		float wave = pose.get(FaceChannel.MOUTH_WAVE);
		float smileR = pose.get(FaceChannel.SMILE_R);
		float smileL = pose.get(FaceChannel.SMILE_L);
		float half = MOUTH_HALF_WIDTH * pose.get(FaceChannel.MOUTH_WIDTH) * (1.0f + 0.16f * Math.max(0.0f, (smileR + smileL) * 0.5f)) * (1.0f - 0.52f * round);
		half = Math.clamp(half, 0.25f, 2.0f);
		float cx = pose.get(FaceChannel.MOUTH_X) * 0.5f;
		float cy = MOUTH_CENTER_Y + pose.get(FaceChannel.MOUTH_Y) * 0.4f;
		float[] xs = new float[MOUTH_STRIPS + 1];
		float[] upper = new float[MOUTH_STRIPS + 1];
		float[] lower = new float[MOUTH_STRIPS + 1];
		float[] lipTop = new float[MOUTH_STRIPS + 1];
		float[] lipBottom = new float[MOUTH_STRIPS + 1];
		for (int i = 0; i <= MOUTH_STRIPS; i++) {
			float n = i / (float) MOUTH_STRIPS * 2.0f - 1.0f;
			float a = Math.abs(n);
			xs[i] = cx + n * half;
			float side = n < 0.0f ? smileR : smileL;
			float curve = cy + side * 0.62f * a * a - 0.1f * Math.max(0.0f, (smileR + smileL) * 0.5f) * (1.0f - a * a)
				+ wave * 0.16f * (float) Math.sin(n * 7.5f) * (1.0f - a * 0.4f);
			// Rounder openings bulge near the corners, relaxed ones are pointed.
			float bulge = (float) Math.pow(Math.max(0.0f, 1.0f - a * a), 0.62f - 0.14f * round);
			upper[i] = curve + open * (0.34f + 0.3f * round) * bulge;
			lower[i] = curve - open * (0.86f - 0.1f * round) * bulge;
			float body = (float) Math.sqrt(Math.max(0.0f, 1.0f - a * a));
			float cupid = 1.0f - 0.35f * (float) Math.exp(-n * n * 40.0f);
			float thin = 1.0f - 0.65f * press;
			lipTop[i] = upper[i] + 0.02f + 0.15f * body * cupid * thin;
			lipBottom[i] = lower[i] - 0.02f - 0.2f * body * thin * (1.0f - 0.25f * Math.min(open, 1.0f));
		}
		float z = FACE_Z + this.layer;
		boolean isOpen = open > 0.03f;
		if (isOpen) {
			for (int i = 0; i < MOUTH_STRIPS; i++) {
				this.flat(out, xs[i], xs[i + 1], lower[i], lower[i + 1], upper[i], upper[i + 1], z, MOUTH_INSIDE, MOUTH_DEEP, false);
			}
			this.tongueAndTeeth(out, pose, xs, lower, upper, half, cx, cy, open, round, z + this.layer);
		}
		for (int i = 0; i < MOUTH_STRIPS; i++) {
			float front = z + this.layer * 2.0f + 0.05f;
			this.ridge(out, xs[i], xs[i + 1], upper[i], upper[i + 1], lipTop[i], lipTop[i + 1], z, front, LIP_UPPER, LIP_UPPER);
			this.ridge(out, xs[i], xs[i + 1], lipBottom[i], lipBottom[i + 1], lower[i], lower[i + 1], z, front + 0.03f, LIP_LOWER, LIP_LOWER);
			// The line where the lips meet stays visible until the mouth is properly open.
			float line = 0.055f * (1.0f - Math.min(open * 6.0f, 1.0f));
			if (line > 0.004f) {
				this.flat(out, xs[i], xs[i + 1], lower[i] - line, lower[i + 1] - line, upper[i] + line, upper[i + 1] + line, front + this.layer + 0.03f, LIP_LINE, LIP_LINE, false);
			}
		}
	}

	private void tongueAndTeeth(
		MeshWriter out, FacePose pose, float[] xs, float[] lower, float[] upper, float half, float cx, float cy, float open, float round, float z
	) {
		float teeth = Math.clamp(pose.get(FaceChannel.TEETH), 0.0f, 1.0f);
		float drop = 0.34f * teeth * Math.min(1.0f, open * 2.2f);
		float[] bottom = new float[xs.length];
		float[] tongueTop = new float[xs.length];
		for (int i = 0; i < xs.length; i++) {
			float n = (xs[i] - cx) / half;
			bottom[i] = Math.max(lower[i], upper[i] - drop * (1.0f - 0.25f * n * n));
			float hump = Math.max(0.0f, 1.0f - n * n * 1.7f);
			tongueTop[i] = Math.min(bottom[i], lower[i] + open * 0.42f * hump * (1.0f - 0.3f * round));
		}
		for (int i = 0; i < xs.length - 1; i++) {
			if (tongueTop[i] - lower[i] > 0.01f || tongueTop[i + 1] - lower[i + 1] > 0.01f) {
				this.flat(out, xs[i], xs[i + 1], lower[i], lower[i + 1], tongueTop[i], tongueTop[i + 1], z, TONGUE, 0xFFB8464F, false);
			}
			if (drop > 0.02f) {
				this.flat(out, xs[i], xs[i + 1], bottom[i], bottom[i + 1], upper[i], upper[i + 1], z + this.layer, TOOTH, TOOTH_SHADE, true);
			}
		}
	}

	// --- quad helpers -----------------------------------------------------------------------

	/** Untextured strip on the face plane; colours at its bottom and top edge. */
	private void flat(MeshWriter out, float x0, float x1, float b0, float b1, float t0, float t1, float z, int bottom, int top, boolean bright) {
		float u = Atlas.WHITE.u(0.5f);
		float v = Atlas.WHITE.v(0.5f);
		// Bright surfaces borrow light from above so eyes and teeth read at any angle.
		float ny = bright ? 0.85f : 0.1f;
		float nz = bright ? 0.5f : 1.0f;
		out.vertex(x0, t0, z, u, v, 0, ny, nz, top, out.light());
		out.vertex(x0, b0, z, u, v, 0, ny, nz, bottom, out.light());
		out.vertex(x1, b1, z, u, v, 0, ny, nz, bottom, out.light());
		out.vertex(x1, t1, z, u, v, 0, ny, nz, top, out.light());
	}

	/** Strip that sticks out of the face, with a lit top and shaded underside. */
	private void ridge(MeshWriter out, float x0, float x1, float b0, float b1, float t0, float t1, float back, float front, int bottom, int top) {
		float u = Atlas.WHITE.u(0.5f);
		float v = Atlas.WHITE.v(0.5f);
		int light = out.light();
		out.vertex(x0, t0, front, u, v, 0, 0.45f, 1, top, light);
		out.vertex(x0, b0, front, u, v, 0, -0.1f, 1, bottom, light);
		out.vertex(x1, b1, front, u, v, 0, -0.1f, 1, bottom, light);
		out.vertex(x1, t1, front, u, v, 0, 0.45f, 1, top, light);
		out.vertex(x0, t0, back, u, v, 0, 1, 0.2f, top, light);
		out.vertex(x0, t0, front, u, v, 0, 1, 0.2f, top, light);
		out.vertex(x1, t1, front, u, v, 0, 1, 0.2f, top, light);
		out.vertex(x1, t1, back, u, v, 0, 1, 0.2f, top, light);
		out.vertex(x0, b0, front, u, v, 0, -1, 0.2f, bottom, light);
		out.vertex(x0, b0, back, u, v, 0, -1, 0.2f, bottom, light);
		out.vertex(x1, b1, back, u, v, 0, -1, 0.2f, bottom, light);
		out.vertex(x1, b1, front, u, v, 0, -1, 0.2f, bottom, light);
		out.vertex(x0, t0, back, u, v, -1, 0, 0.2f, top, light);
		out.vertex(x0, b0, back, u, v, -1, 0, 0.2f, bottom, light);
		out.vertex(x0, b0, front, u, v, -1, 0, 0.2f, bottom, light);
		out.vertex(x0, t0, front, u, v, -1, 0, 0.2f, top, light);
		out.vertex(x1, t1, front, u, v, 1, 0, 0.2f, top, light);
		out.vertex(x1, b1, front, u, v, 1, 0, 0.2f, bottom, light);
		out.vertex(x1, b1, back, u, v, 1, 0, 0.2f, bottom, light);
		out.vertex(x1, t1, back, u, v, 1, 0, 0.2f, top, light);
	}

	/** Strip that repeats the face texture underneath it, tinted. */
	private void skin(MeshWriter out, float x0, float x1, float b0, float b1, float t0, float t1, float z, int bottom, int top) {
		this.skinVertex(out, x0, t0, z, top);
		this.skinVertex(out, x0, b0, z, bottom);
		this.skinVertex(out, x1, b1, z, bottom);
		this.skinVertex(out, x1, t1, z, top);
	}

	private void skinVertex(MeshWriter out, float x, float y, float z, int color) {
		out.vertex(x, y, z, faceU(x), faceV(y), 0, 0.55f, 1, color, out.light());
	}

	private void skinQuad(
		MeshWriter out, float tx0, float tx1, float ty, float tz, float bx0, float bx1, float by, float bz, float nx, float ny, float nz, int top, int bottom
	) {
		out.vertex(tx0, ty, tz, faceU(tx0), faceV(ty), nx, ny, nz, top, out.light());
		out.vertex(bx0, by, bz, faceU(bx0), faceV(by), nx, ny, nz, bottom, out.light());
		out.vertex(bx1, by, bz, faceU(bx1), faceV(by), nx, ny, nz, bottom, out.light());
		out.vertex(tx1, ty, tz, faceU(tx1), faceV(ty), nx, ny, nz, top, out.light());
	}

	private static float faceU(float x) {
		return (Atlas.HEAD.x() + (Atlas.HEAD.depth() + x + 4.0f) * Atlas.DENSITY) / Atlas.SIZE;
	}

	private static float faceV(float y) {
		return (Atlas.HEAD.y() + 0.25f + (8.0f - y) * Atlas.DENSITY) / Atlas.SIZE;
	}

	private static int tint(int color, float amount) {
		int r = (int) (255 + ((color >> 16 & 255) - 255) * amount);
		int g = (int) (255 + ((color >> 8 & 255) - 255) * amount);
		int b = (int) (255 + ((color & 255) - 255) * amount);
		return 0xFF000000 | r << 16 | g << 8 | b;
	}

	private static float smooth(float t) {
		t = Math.clamp(t, 0.0f, 1.0f);
		return t * t * (3.0f - 2.0f * t);
	}
}
