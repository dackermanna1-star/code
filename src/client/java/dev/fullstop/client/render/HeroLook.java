package dev.fullstop.client.render;

import dev.fullstop.Anim;
import dev.fullstop.FullStop;
import dev.fullstop.Hero;
import dev.fullstop.client.anim.HeroAnims;
import dev.fullstop.client.anim.Rig;
import net.fabricmc.fabric.api.client.rendering.v1.RenderStateDataKey;
import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.client.renderer.entity.state.AvatarRenderState;
import net.minecraft.resources.Identifier;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.player.PlayerModelType;
import net.minecraft.world.phys.Vec3;

/** Everything the renderer needs to know about a hero this frame. */
public final class HeroLook {
	public static final RenderStateDataKey<HeroLook> KEY = RenderStateDataKey.create(() -> "fullstop hero");
	/** True while the world (not a menu) is being drawn. */
	public static boolean inWorld;

	private static final Identifier WIDE = FullStop.id("textures/entity/hero/suit_wide.png"), WIDE_GLOW = FullStop.id("textures/entity/hero/suit_wide_glow.png");
	private static final Identifier SLIM = FullStop.id("textures/entity/hero/suit_slim.png"), SLIM_GLOW = FullStop.id("textures/entity/hero/suit_slim_glow.png");

	public float[] pose;
	public HeroAnims.Track track;
	public Identifier suit, glow;
	/** 0..1 brightness of the suit's light lines. */
	public float light;
	public boolean ghosts;
	public Vec3 motion = Vec3.ZERO;

	public static Identifier suit(AbstractClientPlayer p) {
		return p.getSkin().model() == PlayerModelType.SLIM ? SLIM : WIDE;
	}

	public static Identifier glow(AbstractClientPlayer p) {
		return p.getSkin().model() == PlayerModelType.SLIM ? SLIM_GLOW : WIDE_GLOW;
	}

	/** How brightly the suit burns: a slow breath at rest, blinding when charged. */
	public static float lightOf(HeroAnims.Track t, float partial) {
		float now = dev.fullstop.client.FullStopClient.now(partial), base = 0.72F + 0.1F * Mth.sin(now * 0.12F);
		if (t == null) return base;
		float at = t.time(partial);
		return Mth.clamp(switch (t.anim) {
			case CHARGE -> base + Mth.clamp(at / 60, 0, 1) * 0.3F * (0.7F + 0.3F * Mth.sin(now * 2.4F));
			case STORY_WINDUP, BARRAGE, DIVE, DASH, PERIOD_STRIKE, STORY_STRIKE -> 1;
			default -> base + t.run * 0.2F;
		}, 0, 1);
	}

	public static void extract(AbstractClientPlayer p, AvatarRenderState state, float partial) {
		if (!Hero.is(p)) return;
		HeroLook l = new HeroLook();
		l.track = HeroAnims.of(p.getId());
		l.suit = suit(p);
		l.glow = glow(p);
		l.light = lightOf(l.track, partial);
		l.motion = p.position().subtract(p.xo, p.yo, p.zo);
		if (l.track != null) {
			float tip = 0;
			if (l.track.anim == Anim.DIVE) {
				Vec3 v = l.motion.lengthSqr() > 0.2 ? l.motion.normalize() : new Vec3(0, -1, 0);
				tip = 90 + (float) Math.toDegrees(Math.asin(Mth.clamp(-v.y, -1, 1)));
			}
			l.pose = l.track.pose(partial, tip, state.walkAnimationPos);
			l.ghosts = l.track.anim == Anim.BARRAGE;
			float w = l.pose[Rig.W];
			if (w > 0 && state.bedOrientation == null) {
				// square the hips up to where the hero is looking so punches go straight
				float head = state.bodyRot + state.yRot;
				state.bodyRot = Mth.rotLerp(w, state.bodyRot, head);
				state.yRot = Mth.wrapDegrees(head - state.bodyRot);
			}
		}
		state.showHat = state.showJacket = state.showLeftPants = state.showRightPants = state.showLeftSleeve = state.showRightSleeve = true;
		state.showCape = false;
		state.setData(KEY, l);
	}
}
