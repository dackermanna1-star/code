package dev.fullstop.client.render;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import dev.fullstop.FullStop;
import dev.fullstop.client.FullStopClient;
import dev.fullstop.client.anim.Scarf;
import net.minecraft.client.Minecraft;
import net.minecraft.client.model.player.PlayerModel;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.entity.RenderLayerParent;
import net.minecraft.client.renderer.entity.layers.RenderLayer;
import net.minecraft.client.renderer.entity.state.AvatarRenderState;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.resources.Identifier;
import net.minecraft.util.ARGB;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.world.phys.Vec3;
import org.joml.Quaternionf;
import org.joml.Vector3f;

/** Light lines, scarf, and the extra arms of an Ellipsis. */
public class HeroLayer extends RenderLayer<AvatarRenderState, PlayerModel> {
	private static final Identifier SCARF = FullStop.id("textures/entity/hero/scarf.png");

	public HeroLayer(RenderLayerParent<AvatarRenderState, PlayerModel> parent) {
		super(parent);
	}

	@Override
	public void submit(PoseStack pose, SubmitNodeCollector out, int light, AvatarRenderState state, float yRot, float xRot) {
		HeroLook look = state.getData(HeroLook.KEY);
		if (look == null || state.isInvisible) return;
		PlayerModel model = this.getParentModel();
		int c = (int) (look.light * 255);
		out.submitModel(model, state, pose, RenderTypes.eyes(look.glow), LightTexture.FULL_BRIGHT, OverlayTexture.NO_OVERLAY, ARGB.color(255, c, c, c), null, 0, null);
		this.scarf(pose, out, light, look, model);
		if (look.ghosts) ghosts(pose, out, look, model);
	}

	private void scarf(PoseStack pose, SubmitNodeCollector out, int light, HeroLook look, PlayerModel model) {
		pose.pushPose();
		model.root().translateAndRotate(pose);
		model.body.translateAndRotate(pose);
		// the wrap: a snug collar of cloth, slightly proud of the chest
		out.submitCustomGeometry(pose, RenderTypes.entityCutoutNoCull(SCARF), (p, vc) -> {
			box(p, vc, -4.6F, -1.1F, -2.7F, 4.6F, 1.5F, 2.9F, light, 0.06F);
			box(p, vc, -2.6F, 0.4F, 2.2F, 2.6F, 2.4F, 3.4F, light, 0.12F);
		});
		if (HeroLook.inWorld && look.track != null) {
			Vec3 eye = Minecraft.getInstance().gameRenderer.getMainCamera().position();
			Vec3[] knots = new Vec3[2];
			for (int i = 0; i < 2; i++) {
				Vector3f k = pose.last().pose().transformPosition(new Vector3f(i == 0 ? -0.1F : 0.1F, 0.08F, 0.2F));
				knots[i] = eye.add(k.x, k.y, k.z);
			}
			Vector3f b = pose.last().pose().transformDirection(new Vector3f(0, 0, 1)).normalize();
			Vec3 back = new Vec3(b.x, b.y * 0.4, b.z).normalize();
			look.track.scarf.simulate(knots, back, look.motion.scale(-0.25), FullStopClient.now(Minecraft.getInstance().getDeltaTracker().getGameTimeDeltaPartialTick(false)));
			Scarf scarf = look.track.scarf;
			out.submitCustomGeometry(new PoseStack(), RenderTypes.entityCutoutNoCull(SCARF), (p, vc) -> scarf.draw(p, vc, eye, back, light));
		} else {
			out.submitCustomGeometry(pose, RenderTypes.entityCutoutNoCull(SCARF), (p, vc) -> Scarf.drape(p, vc, light));
		}
		pose.popPose();
	}

	private static void ghosts(PoseStack pose, SubmitNodeCollector out, HeroLook look, PlayerModel model) {
		float now = FullStopClient.now(Minecraft.getInstance().getDeltaTracker().getGameTimeDeltaPartialTick(false));
		pose.pushPose();
		model.root().translateAndRotate(pose);
		for (int i = 0; i < 7; i++) {
			float seed = i * 1.7F + (int) (now * 1.3F + i * 0.37F) * 2.3F, phase = Mth.frac(now * 0.65F + i * 0.31F);
			boolean right = (i & 1) == 0;
			ModelPart arm = right ? model.rightArm : model.leftArm;
			pose.pushPose();
			pose.translate((right ? -0.28F : 0.28F) + Mth.sin(seed) * 0.16F, 0.14F + Mth.sin(seed * 1.9F) * 0.26F, -0.1F - 0.75F * Mth.sin(phase * Mth.PI));
			pose.mulPose(new Quaternionf().rotationXYZ((-90 + Mth.sin(seed * 2.7F) * 16) * Mth.DEG_TO_RAD, 0, Mth.sin(seed * 3.3F) * 0.3F));
			limb(pose, out, arm, look.glow, look.suit, 0.55F * Mth.sin(phase * Mth.PI));
			pose.popPose();
		}
		pose.popPose();
	}

	/** One free-floating translucent arm hanging from the current pose. Shared with first person. */
	static void limb(PoseStack pose, SubmitNodeCollector out, ModelPart arm, Identifier glow, Identifier suit, float alpha) {
		int a = (int) (Mth.clamp(alpha, 0, 1) * 255);
		out.submitCustomGeometry(pose, RenderTypes.entityTranslucentEmissive(suit), (p, vc) -> cube(arm, p, vc, ARGB.color(a, 150, 240, 235)));
		out.submitCustomGeometry(pose, RenderTypes.eyes(glow), (p, vc) -> cube(arm, p, vc, ARGB.color(255, a, a, a)));
	}

	private static void cube(ModelPart arm, PoseStack.Pose p, VertexConsumer vc, int color) {
		arm.getRandomCube(RandomSource.create(0)).compile(p, vc, LightTexture.FULL_BRIGHT, OverlayTexture.NO_OVERLAY, color);
	}

	/** A box in model pixels, textured from a strip of the scarf cloth starting at {@code v}. */
	private static void box(PoseStack.Pose p, VertexConsumer vc, float x0, float y0, float z0, float x1, float y1, float z1, int light, float v) {
		float[][] f = {
			{x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0, 0, 0, -1}, {x1, y0, z1, x0, y0, z1, x0, y1, z1, x1, y1, z1, 0, 0, 1},
			{x0, y0, z1, x0, y0, z0, x0, y1, z0, x0, y1, z1, -1, 0, 0}, {x1, y0, z0, x1, y0, z1, x1, y1, z1, x1, y1, z0, 1, 0, 0},
			{x0, y0, z1, x1, y0, z1, x1, y0, z0, x0, y0, z0, 0, -1, 0}, {x0, y1, z0, x1, y1, z0, x1, y1, z1, x0, y1, z1, 0, 1, 0}};
		float[][] uv = {{0, 0}, {0, 0.14F}, {1, 0.14F}, {1, 0}};
		for (float[] q : f) {
			for (int i = 0; i < 4; i++) {
				vc.addVertex(p, q[i * 3] / 16, q[i * 3 + 1] / 16, q[i * 3 + 2] / 16).setColor(-1).setUv(uv[i][0], v + uv[i][1])
					.setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(p, q[12], q[13], q[14]);
			}
		}
	}
}
