package dev.fullstop.client.anim;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import dev.fullstop.client.FullStopClient;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;
import org.joml.Vector3f;

/** Two ribbons of cloth, simulated in world space so they stream behind real movement. */
public final class Scarf {
	private static final int N = 15;
	private static final double SEG = 0.135;
	private static final float WIDTH = 0.2F;

	private final Vec3[][] pos = new Vec3[2][N], old = new Vec3[2][N];
	private float last = -1;
	private Vec3 anchorO = Vec3.ZERO;

	/**
	 * @param anchors world positions of the two knots
	 * @param back    unit vector out of the wearer's back
	 */
	public void simulate(Vec3[] anchors, Vec3 back, Vec3 gust, float now) {
		float dt = this.last < 0 ? 0 : Mth.clamp(now - this.last, 0, 4);
		boolean fresh = this.last < 0 || now - this.last > 20 || anchors[0].distanceToSqr(this.anchorO) > 256;
		this.last = now;
		this.anchorO = anchors[0];
		for (int r = 0; r < 2; r++) {
			if (fresh) {
				for (int i = 0; i < N; i++) this.pos[r][i] = this.old[r][i] = anchors[r].add(back.scale(0.05 * i)).subtract(0, SEG * i * 0.95, 0);
				continue;
			}
			int steps = Math.max(1, Mth.ceil(dt / 0.5F));
			float h = dt / steps;
			for (int s = 0; s < steps && h > 0; s++) this.step(r, anchors[r], back, gust, now - dt + h * (s + 1), h);
			this.constrain(r, anchors[r], back);
		}
	}

	private void step(int r, Vec3 anchor, Vec3 back, Vec3 gust, float time, float h) {
		double damp = Math.pow(0.86, h);
		for (int i = 1; i < N; i++) {
			Vec3 p = this.pos[r][i], v = p.subtract(this.old[r][i]).scale(damp);
			if (v.lengthSqr() > 1) v = v.normalize();
			double f = (double) i / N;
			double flutter = Mth.sin(time * 0.55F + i * 0.75F + r * 2.1F) * 0.012 + Mth.sin(time * 0.23F + i * 0.4F + r) * 0.010;
			Vec3 side = new Vec3(-back.z, 0, back.x);
			Vec3 a = new Vec3(0, -0.034, 0).add(back.scale(0.011)).add(side.scale(flutter * (0.4 + f) + (r == 0 ? -0.0035 : 0.0035))).add(gust.scale(0.05 * (0.5 + f)));
			this.old[r][i] = p;
			this.pos[r][i] = p.add(v.scale(1)).add(a.scale(h * h));
		}
		this.constrain(r, anchor, back);
	}

	private void constrain(int r, Vec3 anchor, Vec3 back) {
		this.pos[r][0] = anchor;
		for (int k = 0; k < 6; k++) {
			for (int i = 1; i < N; i++) {
				Vec3 a = this.pos[r][i - 1], b = this.pos[r][i], d = b.subtract(a);
				double l = Math.max(1e-6, d.length()), over = (l - SEG) / l;
				if (i == 1) this.pos[r][i] = b.subtract(d.scale(over));
				else {
					this.pos[r][i - 1] = a.add(d.scale(over * 0.4));
					this.pos[r][i] = b.subtract(d.scale(over * 0.6));
				}
			}
			// do not sink through the wearer
			for (int i = 1; i < N; i++) {
				Vec3 d = this.pos[r][i].subtract(anchor);
				double in = d.dot(back) - 0.02;
				if (in < 0 && d.y > -1.35 && d.subtract(back.scale(d.dot(back))).horizontalDistanceSqr() < 0.12) this.pos[r][i] = this.pos[r][i].subtract(back.scale(in));
			}
		}
		// absolute tether: cloth never stretches, however fast the hero leaves
		for (int i = 1; i < N; i++) {
			Vec3 d = this.pos[r][i].subtract(this.pos[r][i - 1]);
			double l = d.length();
			if (l > SEG * 1.12) this.pos[r][i] = this.pos[r][i - 1].add(d.scale(SEG * 1.12 / l));
		}
	}

	/** Emits both ribbons relative to {@code eye}. */
	public void draw(PoseStack.Pose pose, VertexConsumer out, Vec3 eye, Vec3 back, int light) {
		if (this.pos[0][0] == null) return;
		for (int r = 0; r < 2; r++) {
			Vec3 side = new Vec3(-back.z, 0, back.x);
			Vec3[] edge = new Vec3[N], nrm = new Vec3[N];
			for (int i = 0; i < N; i++) {
				Vec3 along = this.pos[r][Math.min(N - 1, i + 1)].subtract(this.pos[r][Math.max(0, i - 1)]).normalize();
				Vec3 s = side.subtract(along.scale(side.dot(along)));
				if (s.lengthSqr() < 1e-3) s = along.cross(new Vec3(0, 1, 0));
				s = s.normalize();
				float w = WIDTH * (i == 0 ? 0.55F : i < 3 ? 0.8F : 1);
				edge[i] = s.scale(w * 0.5);
				nrm[i] = s.cross(along).normalize();
			}
			for (int i = 0; i < N - 1; i++) {
				float v0 = (float) i / (N - 1), v1 = (float) (i + 1) / (N - 1);
				Vec3 a = this.pos[r][i].subtract(eye), b = this.pos[r][i + 1].subtract(eye);
				vertex(pose, out, a.subtract(edge[i]), 0, v0, nrm[i], light);
				vertex(pose, out, b.subtract(edge[i + 1]), 0, v1, nrm[i + 1], light);
				vertex(pose, out, b.add(edge[i + 1]), 1, v1, nrm[i + 1], light);
				vertex(pose, out, a.add(edge[i]), 1, v0, nrm[i], light);
			}
		}
	}

	private static void vertex(PoseStack.Pose pose, VertexConsumer out, Vec3 p, float u, float v, Vec3 n, int light) {
		out.addVertex(pose, (float) p.x, (float) p.y, (float) p.z).setColor(-1).setUv(u, v).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light)
			.setNormal(pose, (float) n.x, (float) Math.abs(n.y) + 0.35F, (float) n.z);
	}

	/** Hanging ribbons in body space, for the inventory screen. */
	public static void drape(PoseStack.Pose pose, VertexConsumer out, int light) {
		float t = FullStopClient.now(1);
		Vector3f up = new Vector3f(0, 0, 1);
		for (int r = 0; r < 2; r++) {
			float cx = r == 0 ? -0.11F : 0.11F;
			for (int i = 0; i < N - 1; i++) {
				float[] ys = new float[2], zs = new float[2], xs = new float[2];
				for (int k = 0; k < 2; k++) {
					float f = (float) (i + k) / (N - 1);
					ys[k] = 0.02F + f * 1.25F;
					zs[k] = 0.17F + f * 0.24F + 0.025F * Mth.sin(t * 0.12F + f * 6 + r * 2) * f;
					xs[k] = cx * (1 + f * 0.7F) + 0.02F * Mth.sin(t * 0.09F + f * 4 + r) * f;
				}
				float v0 = (float) i / (N - 1), v1 = (float) (i + 1) / (N - 1), w = WIDTH * 0.5F;
				quad(pose, out, xs[0] - w, ys[0], zs[0], 0, v0, up, light);
				quad(pose, out, xs[1] - w, ys[1], zs[1], 0, v1, up, light);
				quad(pose, out, xs[1] + w, ys[1], zs[1], 1, v1, up, light);
				quad(pose, out, xs[0] + w, ys[0], zs[0], 1, v0, up, light);
			}
		}
	}

	private static void quad(PoseStack.Pose pose, VertexConsumer out, float x, float y, float z, float u, float v, Vector3f n, int light) {
		out.addVertex(pose, x, y, z).setColor(-1).setUv(u, v).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, n.x, n.y, n.z);
	}
}
