package dev.crumplezone.client.render;

import com.mojang.blaze3d.vertex.PoseStack;
import net.fabricmc.fabric.api.client.rendering.v1.world.WorldRenderContext;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.core.BlockPos;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;

/** Rubber left on the road. Purely cosmetic and only as long-lived as the session. */
public final class SkidMarks {
	private static final int MAX = 6000;
	private static final int LIFE = 20 * 90;
	private static final int STRIDE = 12;
	private static final double[] MARKS = new double[MAX * STRIDE];
	/** Alpha at both ends, colour, and when it was made. */
	private static final float[] ALPHA = new float[MAX * 2];
	private static final int[] COLOR = new int[MAX];
	private static final long[] BORN = new long[MAX];
	private static int head;
	private static int count;

	private SkidMarks() {
	}

	public static void clear() {
		count = 0;
		head = 0;
	}

	/** Adds a strip from one contact patch to the next; w is half the tyre's width across. */
	public static void add(Vec3 a, Vec3 b, Vec3 wa, Vec3 wb, float alphaA, float alphaB, int rgb, long now) {
		int i = head;
		head = (head + 1) % MAX;
		count = Math.min(MAX, count + 1);
		int o = i * STRIDE;
		put(o, a.subtract(wa));
		put(o + 3, a.add(wa));
		put(o + 6, b.add(wb));
		put(o + 9, b.subtract(wb));
		ALPHA[i * 2] = alphaA;
		ALPHA[i * 2 + 1] = alphaB;
		COLOR[i] = rgb;
		BORN[i] = now;
	}

	private static void put(int o, Vec3 v) {
		MARKS[o] = v.x;
		MARKS[o + 1] = v.y;
		MARKS[o + 2] = v.z;
	}

	public static void render(WorldRenderContext c) {
		ClientLevel level = Minecraft.getInstance().level;
		if (count == 0 || level == null) {
			return;
		}
		Vec3 cam = c.worldState().cameraRenderState.pos;
		long now = level.getGameTime();
		PoseStack poses = c.matrices();
		c.commandQueue().submitCustomGeometry(poses, RenderTypes.entityShadow(CarRenderTypes.SKID), (pose, v) -> {
			BlockPos.MutableBlockPos at = new BlockPos.MutableBlockPos();
			for (int i = 0; i < count; i++) {
				long age = now - BORN[i];
				int o = i * STRIDE;
				double dx = MARKS[o] - cam.x;
				double dy = MARKS[o + 1] - cam.y;
				double dz = MARKS[o + 2] - cam.z;
				if (age > LIFE || age < 0 || dx * dx + dy * dy + dz * dz > 96 * 96) {
					continue;
				}
				float fade = Mth.clamp((LIFE - age) / 400f, 0, 1);
				at.set(MARKS[o], MARKS[o + 1] + 0.3, MARKS[o + 2]);
				int light = LevelRenderer.getLightColor(level, at);
				float bright = 0.2f + 0.8f * Math.max(light & 0xFFFF, light >> 16) / 240f;
				int rgb = COLOR[i];
				int shade = (int) ((rgb >> 16 & 255) * bright) << 16 | (int) ((rgb >> 8 & 255) * bright) << 8 | (int) ((rgb & 255) * bright);
				for (int k = 0; k < 4; k++) {
					int argb = (int) (Mth.clamp(ALPHA[i * 2 + (k >= 2 ? 1 : 0)] * fade, 0, 1) * 255) << 24 | shade;
					v.addVertex(pose, (float) (MARKS[o + k * 3] - cam.x), (float) (MARKS[o + k * 3 + 1] - cam.y), (float) (MARKS[o + k * 3 + 2] - cam.z)).setColor(argb)
							.setUv(k == 1 || k == 2 ? 1 : 0, k >= 2 ? 1 : 0).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, 0, 1, 0);
				}
			}
		});
	}
}
