package dev.fullstop.client.render;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import dev.fullstop.Anim;
import dev.fullstop.Hero;
import dev.fullstop.client.FullStopClient;
import dev.fullstop.client.anim.HeroAnims;
import net.minecraft.client.Minecraft;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.model.player.PlayerModel;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.entity.player.AvatarRenderer;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.resources.Identifier;
import net.minecraft.util.ARGB;
import net.minecraft.util.Mth;

/** Both fists, all the time. Arms are placed directly in view space: +x right, +y up, -z forward. */
public final class FirstPerson {
	/** x, y, z of the shoulder; pitch up, yaw left, roll */
	private record Arm(float x, float y, float z, float pitch, float yaw, float roll) {
		Arm lerp(Arm o, float k) {
			return new Arm(Mth.lerp(k, this.x, o.x), Mth.lerp(k, this.y, o.y), Mth.lerp(k, this.z, o.z), Mth.lerp(k, this.pitch, o.pitch), Mth.lerp(k, this.yaw, o.yaw), Mth.lerp(k, this.roll, o.roll));
		}

		Arm mirror() {
			return new Arm(-this.x, this.y, this.z, this.pitch, -this.yaw, -this.roll);
		}

		Arm add(float dx, float dy, float dz, float dp) {
			return new Arm(this.x + dx, this.y + dy, this.z + dz, this.pitch + dp, this.yaw, this.roll);
		}
	}

	// right-hand poses; the left hand uses their mirror images
	private static final Arm REST = new Arm(0.56F, -0.72F, -0.22F, 26, 12, 10);
	private static final Arm PULLED = new Arm(0.62F, -0.46F, 0.16F, 4, 2, 30);
	private static final Arm EXTENDED = new Arm(0.26F, -0.30F, -0.72F, 9, 13, -20);
	private static final Arm THROUGH = new Arm(0.20F, -0.28F, -0.92F, 9, 14, -28);
	private static final Arm GUARD = new Arm(0.44F, -0.52F, -0.32F, 34, 24, 8);
	private static final Arm MEASURE = new Arm(0.34F, -0.42F, -0.55F, 16, 6, 40);
	private static final Arm DOWN = new Arm(0.60F, -1.05F, 0.05F, -30, 4, 0);
	private static final Arm SWEPT = new Arm(0.78F, -0.52F, 0.10F, -6, -18, 0);
	private static final Arm RAISED = new Arm(0.34F, -0.34F, -0.42F, 62, 12, 0);
	private static final Arm CROSSED = new Arm(0.42F, -0.42F, -0.42F, 30, 56, 0);

	private FirstPerson() {
	}

	private static float ease(float t) {
		t = Mth.clamp(t, 0, 1);
		return t * t * (3 - 2 * t);
	}

	private static float out(float t) {
		float u = 1 - Mth.clamp(t, 0, 1);
		return 1 - u * u * u;
	}

	/** @return {right, left} or null to leave vanilla in charge */
	private static Arm[] pose(LocalPlayer p, HeroAnims.Track track, float partial) {
		float now = FullStopClient.now(partial), t = track.time(partial);
		float sway = Mth.sin(now * 0.09F) * 0.008F;
		float speed = p.walkAnimation.speed(partial), walk = p.walkAnimation.position(partial);
		float run = Mth.lerp(partial, track.runO, track.run);
		Arm r = REST.add(0, sway + Mth.sin(walk * 0.66F) * 0.035F * speed, Mth.cos(walk * 0.66F) * 0.05F * speed, 0);
		Arm l = REST.mirror().add(0, sway - Mth.sin(walk * 0.66F) * 0.035F * speed, -Mth.cos(walk * 0.66F) * 0.05F * speed, 0);
		if (run > 0.1F) {
			r = r.lerp(SWEPT, run * 0.8F);
			l = l.lerp(SWEPT.mirror(), run * 0.8F);
		}
		Arm r0 = r, l0 = l;
		switch (track.anim) {
			case JAB -> {
				Arm hit = t < 1.2F ? PULLED.lerp(THROUGH, out(t / 1.2F)) : t < 3 ? THROUGH.lerp(EXTENDED, (t - 1.2F) / 1.8F) : EXTENDED.lerp(REST, ease((t - 3) / 5));
				Arm off = REST.lerp(GUARD, t < 3 ? out(t / 1.5F) : 1 - ease((t - 3) / 5));
				r = track.leftHanded() ? off : hit;
				l = (track.leftHanded() ? hit : off).mirror();
			}
			case CHARGE -> {
				float k = out(t / 8), power = Mth.clamp(t / 60, 0, 1), s = power * 0.011F;
				r = r0.lerp(PULLED.add(Mth.sin(now * 5.3F) * s, Mth.sin(now * 6.1F) * s + power * 0.05F, power * 0.05F, 0), k);
				l = l0.lerp(MEASURE.mirror().add(Mth.sin(now * 4.7F) * s * 0.5F, 0, 0, 0), k);
			}
			case PERIOD_STRIKE, BARRAGE_FINISH, STORY_STRIKE -> {
				float hold = track.anim == Anim.STORY_STRIKE ? 34 : 14;
				r = t < 1.8F ? PULLED.add(0, 0, 0.05F * t, 0) : t < 3 ? PULLED.lerp(THROUGH, out((t - 1.8F) / 1.2F)) : THROUGH.lerp(EXTENDED, out((t - 3) / 10)).lerp(REST, ease((t - hold) / 8));
				l = MEASURE.mirror().lerp(SWEPT.mirror(), out((t - 1.6F) / 1.6F)).lerp(REST.mirror(), ease((t - hold) / 8));
			}
			case BARRAGE -> {
				float a = 0.5F - 0.5F * Mth.sin(now * 2.5F);
				r = PULLED.lerp(THROUGH, a).add(Mth.sin(now * 7.1F) * 0.06F, Mth.sin(now * 8.3F) * 0.06F, 0, 0);
				l = PULLED.lerp(THROUGH, 1 - a).mirror().add(Mth.sin(now * 6.7F) * 0.06F, Mth.sin(now * 9.1F) * 0.06F, 0, 0);
			}
			case LEAP -> {
				r = r0.lerp(RAISED, out(t / 3));
				l = l0.lerp(DOWN.mirror(), out(t / 3));
			}
			case DIVE -> {
				r = RAISED.lerp(THROUGH, out(t / 3)).add(Mth.sin(now * 5) * 0.012F, Mth.sin(now * 6) * 0.012F, 0, 0);
				l = SWEPT.mirror();
			}
			case SLAM_LAND, LAND -> {
				float end = track.anim == Anim.LAND ? 5 : 13;
				r = EXTENDED.add(0, -0.22F, 0.05F, -24).lerp(r0, ease((t - end) / 10));
				l = SWEPT.mirror().lerp(l0, ease((t - end) / 10));
			}
			case DASH -> {
				float back = ease((t - 9) / 8);
				r = SWEPT.lerp(r0, back);
				l = SWEPT.mirror().lerp(l0, back);
			}
			case COMMA -> {
				r = t < 7 ? r0.lerp(RAISED, out(t / 5)) : RAISED.lerp(EXTENDED.add(0.08F, 0, 0.2F, 8), out((t - 7) / 1.5F)).lerp(r0, ease((t - 14) / 8));
			}
			case TRANSFORM -> {
				float k = t < 9 ? out(t / 8) : 1 - out((t - 9) / 3);
				Arm open = SWEPT.lerp(REST, ease((t - 18) / 12));
				r = (t < 9 ? r0 : open).lerp(CROSSED, k);
				l = (t < 9 ? r0 : open).lerp(CROSSED, k).mirror();
			}
			default -> {
			}
		}
		return new Arm[]{r, l};
	}

	/** @return true if vanilla's hand rendering should be skipped */
	public static boolean render(PoseStack pose, SubmitNodeCollector out, LocalPlayer p, float partial, int light) {
		if (!Hero.is(p) || p.isInvisible()) return false;
		HeroAnims.Track track = HeroAnims.of(p.getId());
		boolean empty = p.getMainHandItem().isEmpty() && p.getOffhandItem().isEmpty();
		if (track == null || !empty && (track.anim == Anim.NONE || track.anim == Anim.JAB)) return false;
		AvatarRenderer<?> renderer = Minecraft.getInstance().getEntityRenderDispatcher().getPlayerRenderer(p);
		PlayerModel model = (PlayerModel) renderer.getModel();
		Identifier suit = HeroLook.suit(p), glow = HeroLook.glow(p);
		Arm[] arms = pose(p, track, partial);
		int g = (int) (HeroLook.lightOf(track, partial) * 255);
		for (int side = 0; side < 2; side++) {
			ModelPart arm = side == 0 ? model.rightArm : model.leftArm;
			pose.pushPose();
			place(pose, arms[side]);
			arm.resetPose();
			arm.setPos(0, 0, 0);
			arm.setRotation(0, 0, 0);
			arm.visible = true;
			model.rightSleeve.visible = model.leftSleeve.visible = true;
			out.submitModelPart(arm, pose, RenderTypes.entityTranslucent(suit), light, OverlayTexture.NO_OVERLAY, null);
			out.submitModelPart(arm, pose, RenderTypes.eyes(glow), LightTexture.FULL_BRIGHT, OverlayTexture.NO_OVERLAY, null, ARGB.color(255, g, g, g), null);
			pose.popPose();
		}
		if (track.anim == Anim.BARRAGE) {
			float now = FullStopClient.now(partial);
			for (int i = 0; i < 9; i++) {
				float beat = now * 0.6F + i * 0.29F, phase = Mth.frac(beat), seed = (int) beat * 3.7F + i * 5.1F;
				boolean right = (i & 1) == 0;
				float a = 6.28F * Mth.frac(seed * 0.618F), d = 0.18F + 0.34F * Mth.frac(seed * 0.377F);
				Arm hit = PULLED.lerp(THROUGH, out(phase * 1.5F));
				hit = right ? hit : hit.mirror();
				pose.pushPose();
				place(pose, hit.add(Mth.cos(a) * d * 1.3F, Mth.sin(a) * d, 0, 0));
				HeroLayer.limb(pose, out, right ? model.rightArm : model.leftArm, glow, suit, 0.7F * Mth.sin(phase * Mth.PI));
				pose.popPose();
			}
		}
		return true;
	}

	private static void place(PoseStack pose, Arm a) {
		pose.translate(a.x, a.y, a.z);
		pose.mulPose(Axis.YP.rotationDegrees(a.yaw));
		pose.mulPose(Axis.XP.rotationDegrees(a.pitch - 90));
		pose.mulPose(Axis.YP.rotationDegrees(a.roll));
	}
}
