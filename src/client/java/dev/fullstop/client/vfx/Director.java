package dev.fullstop.client.vfx;

import static dev.fullstop.client.vfx.Shapes.*;
import static dev.fullstop.client.vfx.Vfx.*;

import dev.fullstop.Anim;
import dev.fullstop.Hero;
import dev.fullstop.HeroServer;
import dev.fullstop.ModSounds;
import dev.fullstop.Move;
import dev.fullstop.Net;
import dev.fullstop.client.FullStopClient;
import dev.fullstop.client.HeroHud;
import dev.fullstop.client.LoopSound;
import dev.fullstop.client.Sounds;
import dev.fullstop.client.anim.HeroAnims;
import java.util.HashMap;
import java.util.Map;
import java.util.function.Supplier;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.core.BlockPos;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.tags.BlockTags;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

/** Stages every effect: what it looks like, what it sounds like, and what it does to the camera. */
public final class Director {
	private static final Vec3 UP = new Vec3(0, 1, 0);
	private static final SoundEvent[] DOTS = {ModSounds.ELLIPSIS_DOT1, ModSounds.ELLIPSIS_DOT2, ModSounds.ELLIPSIS_DOT3};
	private static final Map<Integer, Integer> CHARGE_LEVEL = new HashMap<>();

	private Director() {
	}

	// ------------------------------------------------------------------ helpers
	private static float rnd() {
		return RANDOM.nextFloat();
	}

	private static Vec3 scatter() {
		return new Vec3(RANDOM.nextGaussian(), RANDOM.nextGaussian(), RANDOM.nextGaussian());
	}

	private static Vec3 onSphere() {
		return scatter().normalize();
	}

	private static float partial() {
		return Minecraft.getInstance().getDeltaTracker().getGameTimeDeltaPartialTick(false);
	}

	private static double camDist(Vec3 p) {
		return Minecraft.getInstance().gameRenderer.getMainCamera().position().distanceTo(p);
	}

	private static boolean isMe(Entity e) {
		return e == Minecraft.getInstance().player;
	}

	private static boolean firstPerson(Entity e) {
		return isMe(e) && Minecraft.getInstance().options.getCameraType().isFirstPerson() && !CameraFx.cinematic(partial());
	}

	/** Roughly where a hero's fist is right now, in whichever view the hero is being seen. */
	static Vec3 fist(Entity e, boolean right, float reach) {
		float pt = partial();
		Vec3 look = e.getViewVector(pt), side = look.cross(UP);
		side = side.lengthSqr() < 1e-4 ? new Vec3(1, 0, 0) : side.normalize();
		if (firstPerson(e)) {
			Vec3 up = side.cross(look);
			return e.getEyePosition(pt).add(look.scale(0.55 + reach * 0.7)).add(side.scale((right ? 1 : -1) * (0.46 - reach * 0.3))).add(up.scale(-0.34 + reach * 0.16));
		}
		return e.getPosition(pt).add(0, 1.12, 0).add(look.scale(reach * 1.1 - 0.42 * (1 - reach))).add(side.scale((right ? 1 : -1) * (0.52 - reach * 0.45)));
	}

	private static Vec3 ground(Vec3 p, double down) {
		HitResult h = Minecraft.getInstance().level.clip(new ClipContext(p.add(0, 0.5, 0), p.subtract(0, down, 0), ClipContext.Block.COLLIDER, ClipContext.Fluid.ANY, Minecraft.getInstance().player));
		return h.getType() == HitResult.Type.MISS ? null : h.getLocation();
	}

	/** The colour of whatever is underfoot, for dust that belongs to the place. */
	private static int dustColor(Vec3 p) {
		ClientLevel level = Minecraft.getInstance().level;
		BlockPos at = BlockPos.containing(p.x, p.y - 0.4, p.z);
		BlockState s = level.getBlockState(at);
		if (!s.isAir() && !s.isCollisionShapeFullBlock(level, at)) s = level.getBlockState(at = at.below());
		// turf is green on top, but what a blow throws up is soil
		int c = s.isAir() ? 0xF2F6FA : s.is(BlockTags.DIRT) ? 0x8A6A4A : s.getMapColor(level, at).col;
		return mix(c, 0xCFCBC2, 0.5F);
	}

	private static void star(Vec3 p, float size, float life, int halo) {
		sprite(GLOW, p).size(size * 1.6F, size * 2.6F).life(life * 1.6F).color(halo).alpha(0.55F).fade(0, 1.4F).soft(4);
		sprite(STAR, p).size(size, size * 1.7F).life(life).color(WHITE, halo).fade(0, 0.8F).soft(0).spin(0.05F);
		sprite(STAR, p).size(size * 0.7F, size * 1.2F).life(life * 0.7F).color(WHITE).fade(0, 0.6F).soft(0);
	}

	private static void sparks(Vec3 p, Vec3 dir, float spread, float speed, int n, int color) {
		for (int i = 0; i < count(n); i++) {
			Vec3 v = dir.add(scatter().scale(spread)).normalize().scale(speed * (0.35 + rnd()));
			sprite(STREAK, p).vel(v).life(7 + rnd() * 12).size(0.10F + rnd() * 0.10F, 0.02F).stretch(1.7F).color(WHITE, color).physics(0.9F, 0.03F).fade(0, 0.7F).soft(0);
		}
	}

	private static void ink(Vec3 p, Vec3 dir, float speed, int n, float size) {
		for (int i = 0; i < count(n); i++) {
			Vec3 v = dir.scale(speed * (0.3 + rnd())).add(scatter().scale(speed * 0.22));
			sprite(SPLAT + RANDOM.nextInt(2), p.add(scatter().scale(0.15))).vel(v).life(14 + rnd() * 16).size(size * (0.3F + rnd() * 0.4F), size * (0.7F + rnd() * 0.7F))
				.color(INK, 0x1B1440).glow(0).erode(0, 0.8F).fade(0, 0.15F).physics(0.86F, 0.045F).spin((rnd() - 0.5F) * 0.3F).soft(2);
		}
	}

	private static void dustRing(Vec3 c, float radius, float speed, int n, float size) {
		int color = dustColor(c);
		n = count(n);
		for (int i = 0; i < n; i++) {
			double a = Math.PI * 2 * (i + rnd()) / n;
			Vec3 d = new Vec3(Math.cos(a), 0, Math.sin(a));
			smoke(c.add(d.scale(radius * (0.5 + rnd() * 0.5))).add(0, 0.3 + rnd() * 0.5, 0), color).vel(d.scale(speed * (0.6 + rnd() * 0.8)).add(0, rnd() * speed * 0.18, 0))
				.life(26 + rnd() * 34).size(size * 0.5F, size * (1.4F + rnd())).alpha(0.62F).physics(0.90F, -0.003F);
		}
	}

	private static void bolts(Supplier<Vec3> from, float reach, int n, float life) {
		for (int i = 0; i < n; i++) {
			Vec3 off = onSphere().scale(reach * (0.5 + rnd() * 0.5));
			bolt(from, () -> from.get().add(off), 0.025F, 0.13F * reach, life * (0.6F + rnd() * 0.6F), rnd() < 0.7F ? TEAL : VIOLET);
		}
	}

	private static void sound(SoundEvent s, Vec3 p, float vol, float pitch) {
		Sounds.at(s, p, vol, pitch, 0);
	}

	// ------------------------------------------------------------- animation cues
	/** The local swing: air moves whether or not anything was there. */
	public static void jab(AbstractClientPlayer p, boolean left) {
		Vec3 look = p.getViewVector(1), f = fist(p, !left, 0.9F);
		Sounds.at(ModSounds.WHOOSH, f, 0.8F, 1.15F, 0);
		ring(f.add(look.scale(0.9)), look, 0.1F, 0.9F, 0.35F, 5, 0xDDF7FF).alpha(0.35F).travel(1.2F);
		for (int i = 0; i < 4; i++) {
			sprite(STREAK, f.add(scatter().scale(0.18))).vel(look.scale(1.1 + rnd() * 0.8)).life(4 + rnd() * 2).size(0.05F, 0.01F).stretch(1.4F).color(0xE8FBFF).alpha(0.45F).soft(0);
		}
		if (isMe(p)) CameraFx.punch(1.6F);
	}

	public static void animated(AbstractClientPlayer p, Anim anim, float param) {
		int id = p.getId();
		switch (anim) {
			case CHARGE -> {
				CHARGE_LEVEL.put(id, 0);
				LoopSound.start(ModSounds.PERIOD_CHARGE, () -> p.position().add(0, 1, 0), () -> {
					HeroAnims.Track t = HeroAnims.of(id);
					return p.isRemoved() || t == null || t.anim != Anim.CHARGE ? -1 : Mth.clamp(0.15 + t.time(1) / 60, 0.15, 1.1);
				}, () -> {
					HeroAnims.Track t = HeroAnims.of(id);
					return t == null ? 1 : 0.75 + Mth.clamp(t.time(1) / HeroServer.FULL_CHARGE, 0, 1) * 0.85;
				});
			}
			case BARRAGE -> {
				if (isMe(p)) HeroHud.card(Move.ELLIPSIS);
			}
			case PERIOD_STRIKE, BARRAGE_FINISH -> Sounds.at(ModSounds.WHOOSH, p.getEyePosition(), 1.4F, 0.7F, 0);
			case COMMA -> {
				if (isMe(p)) HeroHud.card(Move.COMMA);
				Vec3 f = p.getEyePosition().add(p.getViewVector(1).scale(0.8));
				sprite(DOT, f).size(0.9F, 0.05F).life(8).color(INK).glow(0).soft(0).fade(0.2F, 0);
			}
			case LEAP, DIVE -> {
				if (isMe(p) && anim == Anim.LEAP) HeroHud.card(Move.EXCLAMATION);
				if (anim == Anim.DIVE) {
					sound(ModSounds.SONIC_BOOM, p.position(), 2, 1.1F);
					Vec3 d = p.getDeltaMovement().lengthSqr() > 0.5 ? p.getDeltaMovement().normalize() : UP.scale(-1);
					vapour(p.position().add(0, 1, 0), d, 3.4F, 9);
					ring(p.position().add(0, 1, 0), d, 0.5F, 6, 1.6F, 10, 0xE8FBFF).alpha(0.7F);
					if (isMe(p)) CameraFx.punch(16);
				}
			}
			default -> {
			}
		}
	}

	// ------------------------------------------------------------ one-shot effects
	public static void receive(Net.Effect e) {
		ClientLevel level = Minecraft.getInstance().level;
		if (level == null) return;
		Entity src = level.getEntity(e.entity());
		Vec3 p = e.pos(), d = e.dir();
		float k = e.power();
		switch (e.fx()) {
			case KILL -> kill(p, d, k);
			case DEFLECT -> deflect(p, d, k);
			case PERIOD_RELEASE -> periodRelease(src, p, d, k);
			case TUNNEL_FRONT -> tunnelFront(p, d, k);
			case TUNNEL_END -> tunnelEnd(p, d, k);
			case ELLIPSIS_HIT -> ellipsisHit(p, d, k > 0);
			case DOT -> dot(p, d, (int) k);
			case DASH -> dash(src, p, p.add(d));
			case DASH_CUT -> dashCut(p, p.add(d), k);
			case LEAP -> leap(p, k);
			case LAND -> land(p, k);
			case SLAM -> slam(src, p, k);
			case SONIC_BOOM -> sonicBoom(src, p, d);
			case STORY_WINDUP -> {
				sound(ModSounds.STORY_WINDUP, p, 5, 1);
				if (isMe(src)) HeroHud.card(Move.END_OF_STORY);
				cracks(p, 6.5F, 130);
			}
			case STORY_RELEASE -> storyRelease(src, p, d);
			case STORY_END -> storyEnd(p, d);
			case TRANSFORM -> transform(p, src);
			case REVERT -> {
				sound(ModSounds.REVERT, p, 1.4F, 1);
				for (int i = 0; i < count(26); i++) {
					Vec3 at = p.add(scatter().multiply(0.35, 0, 0.35)).add(0, rnd() * 1.9, 0);
					sprite(GLOW, at).vel(new Vec3(0, 0.03 + rnd() * 0.07, 0)).life(18 + rnd() * 20).size(0.12F, 0.02F).color(TEAL, VIOLET).wobble(0.02F).soft(0);
				}
			}
			case BOSS_ROAR -> roar(p, d);
			case BOSS_SLAM -> bossSlam(p);
			case BOSS_STEP -> {
				dustRing(p, 1.8F, 0.12F, 9, 1.4F);
				CameraFx.shakeAt(p, 0.32F, 34);
			}
			case BOSS_BREAKING -> bossBreaking(src, p, d);
			case BOSS_DEATH -> bossDeath(p);
			case CORPSE_IMPACT -> {
				sound(ModSounds.CRATER, p, 1.2F, 1.5F);
				for (int i = 0; i < count(8); i++) smoke(p.add(scatter().scale(0.5)), 0xC9C4B8).vel(scatter().scale(0.12).add(d.scale(0.2))).life(18 + rnd() * 16).size(0.8F, 2.2F).alpha(0.6F);
				ring(p, d, 0.3F, 2.8F, 0.8F, 8, 0xE8E2D2).alpha(0.4F).glow(0.5F);
				CameraFx.shakeAt(p, 0.22F, 30);
			}
		}
	}

	private static void kill(Vec3 p, Vec3 d, float k) {
		boolean near = camDist(p) < 12;
		star(p, 2.2F + k * 1.6F, 5, TEAL);
		ring(p, d, 0.2F, 2.4F + 2.6F * k, 0.9F, 9, 0xDFFFFB).travel(1.5F * k);
		ring(p.add(d), d, 0.1F, 1.5F + 1.6F * k, 0.6F, 12, VIOLET).alpha(0.8F).travel(3.5F * k);
		sparks(p, d, 0.5F, 1.5F * k + 0.5F, 26, TEAL);
		ink(p, d, 0.75F, 12, 1);
		for (int i = 0; i < count(10); i++) smoke(p.add(scatter().scale(0.25)), 0xE6E9EF).vel(d.scale(0.2 + rnd() * 0.8 * k).add(scatter().scale(0.08))).life(14 + rnd() * 14).size(0.5F, 1.9F).alpha(0.42F);
		if (k >= 1) {
			vapour(p.add(d.scale(1.4)), d, 2.6F, 8);
			Vec3 g = ground(p, 3);
			if (g != null) {
				int c = dustColor(g);
				for (int i = 0; i < count(16); i++) {
					float along = rnd() * 9;
					smoke(g.add(d.horizontal().scale(along)).add(scatter().multiply(0.7, 0, 0.7)).add(0, 0.3, 0), c).vel(d.horizontal().scale(0.35).add(scatter().scale(0.06))).life(20 + rnd() * 20).size(0.7F, 2.6F).alpha(0.4F).after(along * 0.35F);
				}
			}
		}
		PostFx.ripple(p, 0.035F * k + 0.01F, 0.3F, 7 * k + 2, 1.1F, 8, true);
		sound(ModSounds.PUNCH_HEAVY, p, 2.2F, 1);
		if (k >= 1) Sounds.at(ModSounds.SHOCKWAVE, p, 1.2F, 1.35F, 1);
		if (near) {
			CameraFx.shake(0.42F * k + 0.1F);
			CameraFx.punch(5 * k);
			PostFx.blur(p, 0.16F * k, 0.02F * k);
			if (k >= 1) PostFx.impact(p, 1.7F, 0.32F);
		}
	}

	private static void deflect(Vec3 p, Vec3 d, float k) {
		sprite(STAR, p).size(0.5F * k, 1.1F * k).life(4).color(WHITE, TEAL).soft(0).fade(0, 0.6F);
		ring(p, d, 0.05F, 0.7F * k, 0.3F, 6, TEAL).alpha(0.8F);
		sparks(p, d, 0.8F, 0.4F, 7, 0xFFE9B0);
		sound(ModSounds.DEFLECT, p, 0.7F, 0.9F + rnd() * 0.3F);
	}

	private static void periodRelease(Entity src, Vec3 p, Vec3 d, float k) {
		boolean mine = isMe(src);
		sound(ModSounds.PERIOD_RELEASE, p, 3 + k * 7, 1.12F - k * 0.2F);
		sound(ModSounds.PUNCH_HEAVY, p, 2, 0.95F);
		Sounds.at(ModSounds.SHOCKWAVE, p.add(d.scale(20 * k)), 3 + k * 7, 1.05F - k * 0.25F, 2);
		star(p, 2.6F + k * 5, 6 + k * 3, TEAL);
		sprite(DOT, p.add(d.scale(0.6))).size(0.3F, 1.6F + 2 * k).life(3).color(INK).glow(0).soft(0).fade(0, 0);
		float len = 8 + 34 * k;
		tube(p, d, len, (s, t) -> (0.35F + s * (1.6F + 5 * k)) * (0.5F + easeOut(t) * 0.8F), 11 + 5 * k, 0xCFFFF8).texture(WIND, 3, 0.35F).grow(0.3F).rim(1, 0.35F).alpha(0.75F);
		tube(p, d, len * 0.8F, (s, t) -> (0.12F + s * (0.5F + 2 * k)) * (1 - t * 0.6F), 8 + 3 * k, WHITE).texture(WIND, 2, 0.5F).grow(0.2F).rim(0.6F, 0.6F);
		for (int i = 0; i < 2 + (int) (k * 3); i++) {
			float at = 1.5F + i * (2.5F + 3 * k);
			vapour(p.add(d.scale(at)), d, 1.6F + i * 1.0F + 2.2F * k, 9 + i * 2).after(i * 0.8F);
			ring(p.add(d.scale(at)), d, 0.3F, 2.5F + i * 1.3F + 3 * k, 1.1F, 10 + i * 2, i % 2 == 0 ? TEAL : VIOLET).after(i * 0.8F);
		}
		sparks(p, d, 0.35F, 2 + k * 2, 24 + (int) (40 * k), TEAL);
		Vec3 g = ground(p, 4);
		if (g != null) {
			int c = dustColor(g);
			Vec3 flat = d.horizontal().normalize(), side = new Vec3(-flat.z, 0, flat.x);
			for (int i = 0; i < count(18 + 46 * k); i++) {
				float along = rnd() * (6 + 26 * k), s = rnd() < 0.5F ? -1 : 1;
				smoke(g.add(flat.scale(along)).add(side.scale(s * (0.4 + along * 0.07))).add(0, 0.3, 0), c).vel(side.scale(s * (0.1 + rnd() * 0.3 * (0.5 + k))).add(flat.scale(0.25)).add(0, rnd() * 0.12, 0))
					.life(26 + rnd() * 36).size(0.9F, 3 + 2.5F * k).alpha(0.5F).after(along * 0.12F);
			}
			dustRing(g, 1.2F, 0.3F + k * 0.45F, 18 + (int) (22 * k), 1.6F + k);
			if (k > 0.45F) cracks(g, 2.5F + 3.5F * k, 90 + 120 * k);
		}
		DebrisField.scatter(p.subtract(d.scale(2)), 0.9F + k);
		PostFx.ripple(p, 0.05F + 0.05F * k, 0.5F, 12 + 36 * k, 1.6F + 2 * k, 10 + 9 * k, true);
		if (mine) {
			CameraFx.shake(0.45F + 0.65F * k);
			CameraFx.punch(8 + 16 * k);
			PostFx.blur(p.add(d.scale(6)), 0.22F + 0.35F * k, 0.02F + 0.05F * k);
			if (k > 0.35F) PostFx.impact(p.add(d.scale(6)), 2 + 2.6F * k, 0.45F);
			PostFx.flash(0xD8FFFA, 0.2F + 0.35F * k);
			HeroHud.card(Move.PERIOD);
		} else CameraFx.shakeAt(p, 0.5F + 0.6F * k, 50 + 60 * k);
	}

	private static void tunnelFront(Vec3 p, Vec3 d, float r) {
		ring(p, d, r * 0.4F, r * 1.7F, r * 0.45F, 12, rnd() < 0.7F ? 0xBFFFF6 : VIOLET).alpha(0.65F).travel(3);
		star(p, r * 0.9F, 4, TEAL);
		Vec3[] b = basis(d);
		int n = count(7 + r * 1.9F);
		for (int i = 0; i < n; i++) {
			double a = Math.PI * 2 * rnd();
			Vec3 out = b[0].scale(Math.cos(a)).add(b[1].scale(Math.sin(a)));
			Vec3 at = p.add(out.scale(r * (0.55 + rnd() * 0.5))).subtract(d.scale(rnd() * 6));
			smoke(at, dustColor(at)).vel(out.scale(0.08 + rnd() * 0.2).add(d.scale(0.25 + rnd() * 0.4))).life(28 + rnd() * 46).size(1.2F + r * 0.18F, 3 + r * 0.55F).alpha(0.55F);
			if (i % 2 == 0) sprite(STREAK, at).vel(d.scale(2.4 + rnd() * 2).add(out.scale(0.3))).life(6 + rnd() * 6).size(0.18F + r * 0.02F, 0.03F).stretch(2).color(WHITE, TEAL).alpha(0.8F).soft(0);
		}
		if (r > 5 && rnd() < 0.7F) {
			Vec3 out = b[0].scale(RANDOM.nextGaussian()).add(b[1].scale(RANDOM.nextGaussian())).normalize().scale(r);
			bolt(p, p.add(out).subtract(d.scale(6)), 0.07F, 0.8F, 7, TEAL);
		}
		CameraFx.shakeAt(p, 0.05F + r * 0.022F, 30 + r * 8);
		if (rnd() < 0.34F) sound(ModSounds.CRATER, p, 2 + r * 0.8F, 1.25F - r * 0.03F);
	}

	private static void tunnelEnd(Vec3 p, Vec3 d, float k) {
		float r = 3 + 11 * k;
		sound(ModSounds.CRATER, p, 4 + 9 * k, 0.95F - k * 0.2F);
		star(p, r * 1.5F, 9, TEAL);
		shell(p, r * 0.2F, r * 1.7F, 13, TEAL);
		shell(p, r * 0.1F, r * 1.2F, 17, VIOLET).alpha(0.7F);
		for (int i = 0; i < count(16 + 34 * k); i++) {
			Vec3 o = onSphere();
			smoke(p.add(o.scale(r * 0.4 * rnd())), dustColor(p)).vel(o.scale(0.18 + rnd() * 0.32 * (1 + k))).life(36 + rnd() * 50).size(2, 4 + r * 0.5F).alpha(0.6F);
		}
		sparks(p, d, 1.4F, 1.2F + k, 20 + (int) (30 * k), TEAL);
		PostFx.ripple(p, 0.05F + 0.05F * k, 1, r * 5, 2.5F + 2 * k, 20, true);
		CameraFx.shakeAt(p, 0.4F + 0.5F * k, 60 + 90 * k);
	}

	private static void ellipsisHit(Vec3 p, Vec3 d, boolean solid) {
		if (solid) {
			star(p, 1.2F, 3, TEAL);
			ring(p, d.scale(-1), 0.1F, 1.8F, 0.6F, 7, 0xDFFFFB);
			for (int i = 0; i < count(3); i++) smoke(p.add(scatter().scale(0.3)), dustColor(p)).vel(scatter().scale(0.08).subtract(d.scale(0.15))).life(16 + rnd() * 14).size(0.6F, 1.9F).alpha(0.5F);
		} else {
			ring(p.subtract(d.scale(4 + rnd() * 3)), d, 0.1F, 1.0F + rnd(), 0.4F, 6, rnd() < 0.7F ? 0xDFFFFB : VIOLET).alpha(0.6F).travel(3);
		}
		sound(ModSounds.ELLIPSIS_HIT, p.subtract(d.scale(5)), 1.5F, 0.85F + rnd() * 0.35F);
		CameraFx.shakeAt(p, 0.08F, 24);
	}

	private static void dot(Vec3 p, Vec3 d, int n) {
		float r = new float[]{3, 4.6F, 6.8F}[Mth.clamp(n - 1, 0, 2)];
		sound(DOTS[Mth.clamp(n - 1, 0, 2)], p, 4 + n * 2, 1);
		// a literal full stop, for an instant, before it goes
		sprite(DOT, p).size(r * 1.7F, r * 0.2F).life(4).color(INK).glow(0).soft(0).fade(0, 0).rot(0);
		star(p, r * 1.3F, 7, n == 3 ? VIOLET : TEAL);
		shell(p, r * 0.3F, r * 1.6F, 11, TEAL).after(1);
		shell(p, r * 0.1F, r * 1.15F, 15, VIOLET).alpha(0.8F).texture(VEINS, 1, 0.02F).after(1);
		ring(p, UP, r * 0.3F, r * 2.3F, r * 0.5F, 13, 0xDFFFFB).after(1);
		for (int i = 0; i < count(14 + n * 5); i++) {
			Vec3 o = onSphere();
			smoke(p.add(o.scale(r * 0.3)), 0xD8D4CC).vel(o.scale(0.2 + rnd() * 0.3)).life(24 + rnd() * 26).size(r * 0.4F, r * (0.8F + rnd() * 0.6F)).alpha(0.55F).after(1);
		}
		sparks(p, UP, 2, 1.1F + 0.3F * n, 22, TEAL);
		ink(p, UP, 0.9F, 8 + n * 2, r * 0.35F);
		bolts(() -> p, r * 1.4F, 3 + n, 8);
		PostFx.ripple(p, 0.045F + 0.015F * n, r * 0.3F, r * 6, 1.4F + n * 0.5F, 13, true);
		CameraFx.shakeAt(p, 0.35F + n * 0.18F, 70);
		if (camDist(p) < 60) {
			PostFx.blur(p, 0.08F + n * 0.05F, 0.01F * n);
			if (n == 3) PostFx.impact(p, 2.4F, 0.4F);
		}
	}

	private static void dash(Entity src, Vec3 a, Vec3 b) {
		Vec3 d = b.subtract(a);
		float len = (float) d.length();
		if (len < 0.5F) return;
		d = d.normalize();
		sound(ModSounds.DASH, a, 2.5F, 1);
		beam(a, b, 0.30F, 15, TEAL);
		beam(a, b, 0.12F, 22, VIOLET).alpha(0.7F);
		vapour(a.add(d.scale(1.5)), d, 2, 7);
		ring(a, d, 0.2F, 3, 1, 8, 0xE8FBFF);
		for (int i = 0; i < count(len * 1.6F); i++) {
			float s = rnd() * len;
			sprite(STREAK, a.add(d.scale(s)).add(scatter().scale(0.45))).vel(d.scale(0.6 + rnd())).life(6 + rnd() * 8).size(0.08F, 0.01F).stretch(3).color(WHITE, TEAL).soft(0).after(s * 0.1F);
		}
		Vec3 g = ground(a, 3);
		if (g != null) {
			dustRing(g, 0.6F, 0.25F, 14, 1.3F);
			int c = dustColor(g);
			for (int i = 0; i < count(len * 0.9F); i++) {
				float s = rnd() * len;
				Vec3 at = ground(a.add(d.scale(s)), 3);
				if (at != null) smoke(at.add(0, 0.3, 0), c).vel(scatter().multiply(0.06, 0.03, 0.06).add(d.scale(0.12))).life(18 + rnd() * 20).size(0.5F, 1.8F).alpha(0.45F).after(s * 0.12F);
			}
		}
		if (isMe(src)) {
			CameraFx.punch(20);
			PostFx.blur(b, 0.5F, 0.05F);
			HeroHud.card(Move.EM_DASH);
		}
	}

	private static void dashCut(Vec3 a, Vec3 b, float hits) {
		Vec3 mid = a.lerp(b, 0.5);
		sound(ModSounds.DASH_CUT, mid, 3, hits > 0 ? 1 : 1.25F);
		if (a.distanceTo(b) < 0.5) return;
		beam(a, b, hits > 0 ? 0.5F : 0.16F, 9, WHITE).draw(0.05F);
		if (hits <= 0) return;
		beam(a, b, 0.24F, 16, TEAL).draw(0);
		if (camDist(mid) < 50) {
			PostFx.impact(mid, 2, 0.2F);
			CameraFx.shake(0.4F);
		}
		PostFx.ripple(mid, 0.04F, 1, 20, 1.5F, 11, true);
	}

	private static void leap(Vec3 p, float k) {
		sound(ModSounds.LEAP, p, 1.6F + k * 2, 1.2F - k * 0.25F);
		dustRing(p, 0.8F, 0.35F + 0.3F * k, 16 + (int) (20 * k), 1.4F + k);
		ring(p.add(0, 0.2, 0), UP, 0.3F, 4 + 4 * k, 1.4F, 11, 0xE8FBFF).alpha(0.8F);
		tube(p, UP, 7 + 9 * k, (s, t) -> (0.7F + s * 0.8F) * (1 - s * 0.4F) * (1 - t * 0.5F), 9, 0xDDF7FF).texture(WIND, 2, 0.3F).grow(0.4F).rim(0.9F, 0.4F).alpha(0.6F);
		if (k > 0.8F) cracks(p, 3.6F, 140);
		PostFx.ripple(p, 0.03F * k + 0.01F, 0.5F, 10, 1.2F, 9, true);
		CameraFx.shakeAt(p, 0.35F * k + 0.1F, 30);
	}

	private static void land(Vec3 p, float k) {
		sound(ModSounds.LAND, p, 1.5F + 2 * k, 1.1F - 0.3F * k);
		dustRing(p, 0.8F + k, 0.25F + 0.35F * k, 14 + (int) (26 * k), 1.3F + 1.4F * k);
		ring(p.add(0, 0.2, 0), UP, 0.3F, 3 + 6 * k, 1.2F, 11, 0xE8E2D2).alpha(0.55F);
		cracks(p, 2 + 3 * k, 160);
		CameraFx.shakeAt(p, 0.3F + 0.4F * k, 34);
	}

	private static void slam(Entity src, Vec3 p, float k) {
		float r = Mth.lerp(k, 6, 13);
		sound(ModSounds.CRATER, p, 6 + 6 * k, 0.95F - 0.2F * k);
		sound(ModSounds.PUNCH_HEAVY, p, 3, 0.75F);
		Sounds.at(ModSounds.SHOCKWAVE, p, 5 + 5 * k, 0.8F, 2);
		// the exclamation mark: a stroke of light with a point at the bottom
		Vec3 top = p.add(0, 7 + 5 * k, 0);
		float h = 46 + 50 * k;
		tube(top, UP, h, (s, t) -> (0.7F + 2.8F * s) * (0.6F + 0.5F * k) * (1 - 0.75F * easeOut(t)), 24, 0xBFFFF6).texture(SOLID, 1, 0).grow(0.12F).rim(0.7F, 0.9F).taper(0.06F);
		tube(top, UP, h * 0.96F, (s, t) -> (0.3F + 1.5F * s) * (0.6F + 0.5F * k) * (1 - 0.7F * easeOut(t)), 20, WHITE).texture(SOLID, 1, 0).grow(0.1F).rim(0.4F, 1).taper(0.05F);
		sprite(GLOW, p.add(0, 2.2, 0)).size(r * 0.5F, r).life(16).color(WHITE, TEAL).alpha(0.6F).fade(0, 1).soft(6);
		shell(p.add(0, 1, 0), 1, r * 2.0F, 14, TEAL);
		shell(p.add(0, 1, 0), 0.5F, r * 1.4F, 18, VIOLET).texture(VEINS, 1, 0.02F).alpha(0.8F);
		star(p.add(0, 1.5, 0), r * 0.55F, 9, TEAL);
		ring(p.add(0, 0.6, 0), UP, 1, r * 3.4F, 3.4F, 18, 0xDFFFFB);
		ring(p.add(0, 1.2, 0), UP, 0.5F, r * 2.2F, 2.2F, 22, VIOLET).after(2);
		dustRing(p, r * 0.5F, 0.75F + 0.5F * k, 44 + (int) (40 * k), 3 + 2.4F * k);
		dustRing(p.add(0, 1, 0), r * 0.9F, 0.35F, 26, 4 + 2 * k);
		int c = dustColor(p);
		for (int i = 0; i < count(26); i++) smoke(p.add(scatter().multiply(1.6, 0.5, 1.6)), c).vel(new Vec3(RANDOM.nextGaussian() * 0.16, 0.5 + rnd() * 1.1, RANDOM.nextGaussian() * 0.16)).life(40 + rnd() * 50).size(2, 5 + 3 * k).alpha(0.65F).physics(0.92F, 0.012F);
		sparks(p.add(0, 0.5, 0), UP, 0.9F, 1.8F, 60, TEAL);
		bolts(() -> p.add(0, 1, 0), r * 1.2F, 9, 11);
		cracks(p, r * 1.7F, 420);
		PostFx.ripple(p, 0.09F + 0.04F * k, 1, r * 6, 3, 19, true);
		PostFx.ripple(p, 0.05F, 0, r * 4, 2, 26, false);
		CameraFx.shakeAt(p, 0.8F + 0.45F * k, 120);
		if (camDist(p) < 40) {
			PostFx.impact(p.add(0, 1, 0), 3 + 2 * k, 0.5F);
			PostFx.blur(p, 0.4F, 0.05F);
			PostFx.flash(0xD8FFFA, 0.15F);
			CameraFx.punch(14);
		}
	}

	private static void sonicBoom(Entity src, Vec3 p, Vec3 d) {
		sound(ModSounds.SONIC_BOOM, p, 4, 1);
		vapour(p.add(d.scale(1.2)), d, 3.6F, 11);
		ring(p, d, 0.4F, 6, 1.8F, 11, 0xE8FBFF).alpha(0.8F);
		PostFx.ripple(p, 0.045F, 0.5F, 16, 1.6F, 11, true);
		Vec3 g = ground(p, 3);
		if (g != null) dustRing(g, 0.8F, 0.5F, 26, 1.7F);
		CameraFx.shakeAt(p, 0.4F, 30);
		if (isMe(src)) CameraFx.punch(10);
	}

	private static void storyRelease(Entity src, Vec3 p, Vec3 d) {
		sound(ModSounds.STORY_RELEASE, p, 16, 1);
		sound(ModSounds.PUNCH_HEAVY, p, 6, 0.7F);
		Sounds.at(ModSounds.SHOCKWAVE, p.add(d.scale(60)), 16, 0.7F, 4);
		Sounds.at(ModSounds.CRATER, p.add(d.scale(120)), 16, 0.7F, 9);
		star(p, 16, 14, TEAL);
		// the bore: a white-hot line inside a howling sleeve of air
		tube(p, d, 230, (s, t) -> (0.6F + 9 * Mth.sqrt(s)) * (1 - 0.8F * easeOut(t)), 34, WHITE).texture(SOLID, 1, 0).grow(0.55F).rim(0.5F, 1).taper(0.04F).detail(26, 20);
		tube(p, d, 230, (s, t) -> (1 + 16 * Mth.sqrt(s)) * (0.8F + 0.5F * t), 42, TEAL).texture(WIND, 9, 0.30F).grow(0.5F).rim(1.1F, 0.25F).taper(0.05F).detail(33, 24);
		tube(p, d, 220, (s, t) -> (1.5F + 21 * Mth.sqrt(s)) * (0.8F + 0.8F * t), 54, VIOLET).texture(WIND, 7, 0.22F).grow(0.5F).rim(1.4F, 0.1F).taper(0.06F).alpha(0.7F).detail(33, 24);
		for (int i = 0; i < 9; i++) {
			float at = 3 + i * i * 2.4F;
			vapour(p.add(d.scale(at)), d, 5 + i * 3.2F, 16 + i * 2).after(i * 1.3F);
			ring(p.add(d.scale(at)), d, 1, 9 + i * 5, 3 + i * 0.5F, 18 + i * 2, i % 3 == 2 ? VIOLET : 0xBFFFF6).after(i * 1.3F);
		}
		sparks(p, d, 0.4F, 5, 110, TEAL);
		Vec3 g = ground(p, 6);
		if (g != null) {
			cracks(g, 13, 500);
			dustRing(g, 3, 1.3F, 70, 4);
			dustRing(g, 1, 0.7F, 40, 5);
			ring(g.add(0, 0.6, 0), UP, 1, 40, 6, 24, 0xDFFFFB);
			int c = dustColor(g);
			Vec3 flat = d.horizontal().normalize(), side = new Vec3(-flat.z, 0, flat.x);
			for (int i = 0; i < count(120); i++) {
				float along = rnd() * 90, s = rnd() < 0.5F ? -1 : 1;
				Vec3 at = g.add(flat.scale(along)).add(side.scale(s * (2 + along * 0.13)));
				smoke(at.add(0, 0.5, 0), c).vel(side.scale(s * (0.3 + rnd() * 0.7)).add(flat.scale(0.4)).add(0, rnd() * 0.3, 0)).life(50 + rnd() * 70).size(3, 9 + rnd() * 5).alpha(0.55F).after(along * 0.1F);
			}
		}
		DebrisField.scatter(p.subtract(d.scale(3)), 2.6F);
		CloudHole.punch(p, d);
		PostFx.ripple(p, 0.15F, 1, 130, 6, 30, true);
		PostFx.ripple(p, 0.09F, 0, 80, 4, 42, true);
		CameraFx.shakeAt(p, 1.3F, 220);
		if (camDist(p) < 60) {
			PostFx.impact(p.add(d.scale(10)), 7.5F, 0.55F);
			PostFx.blur(p.add(d.scale(10)), 0.75F, 0.09F);
			PostFx.flash(WHITE, 0.95F);
			CameraFx.punch(26);
		}
	}

	private static void storyEnd(Vec3 p, Vec3 d) {
		sound(ModSounds.CRATER, p, 18, 0.6F);
		star(p, 46, 18, TEAL);
		shell(p, 4, 58, 26, TEAL);
		shell(p, 2, 42, 34, VIOLET).texture(VEINS, 2, 0.02F);
		int c = ground(p, 14) == null ? 0xF6F9FC : 0xC9C4B8;    // nothing up there to burn but cloud
		for (int i = 0; i < count(70); i++) {
			Vec3 o = onSphere();
			smoke(p.add(o.scale(rnd() * 14)), c).vel(o.scale(0.4 + rnd() * 0.9)).life(70 + rnd() * 90).size(8, 20 + rnd() * 10).alpha(0.6F);
		}
		PostFx.ripple(p, 0.08F, 2, 160, 7, 40, true);
		CameraFx.shakeAt(p, 0.9F, 360);
	}

	private static void transform(Vec3 p, Entity src) {
		sound(ModSounds.TRANSFORM, p, 3, 1);
		Vec3 c = p.add(0, 1, 0);
		// ink spirals in...
		for (int i = 0; i < count(46); i++) {
			double a = Math.PI * 2 * rnd(), r = 2.2 + rnd() * 1.6;
			Vec3 at = c.add(Math.cos(a) * r, rnd() * 2.4 - 1, Math.sin(a) * r);
			sprite(SPLAT + RANDOM.nextInt(2), at).vel(new Vec3(-Math.sin(a), 0.1, Math.cos(a)).scale(0.42)).gather(c, 0.16F).physics(0.93F, 0).life(8 + rnd() * 4).size(0.5F, 0.35F).color(INK).glow(0).fade(0.3F, 0.1F).soft(0).spin(0.2F);
		}
		// ...and the hero comes out
		star(c, 4.5F, 7, TEAL);
		sprite(GLOW, c).size(1, 6).life(12).color(WHITE, TEAL).after(9);
		shell(c, 0.4F, 5.5F, 12, TEAL).after(9);
		shell(c, 0.2F, 3.8F, 15, VIOLET).texture(VEINS, 1, 0.03F).after(9);
		tube(p, UP, 26, (s, t) -> (0.9F + 0.5F * s) * (1 - 0.8F * t), 16, 0xBFFFF6).texture(WIND, 3, 0.3F).grow(0.25F).rim(0.8F, 0.7F).after(9);
		ring(p.add(0, 0.2, 0), UP, 0.4F, 9, 2, 15, 0xDFFFFB).after(9);
		ring(p.add(0, 0.3, 0), UP, 0.2F, 6, 1.4F, 19, VIOLET).after(10);
		FullStopClient.later(9, () -> {
			dustRing(p, 1, 0.5F, 30, 1.8F);
			ink(c, UP, 0.7F, 20, 0.8F);
			sparks(c, UP, 1.6F, 1, 40, TEAL);
			bolts(() -> c, 3, 6, 10);
			cracks(p, 4, 160);
			PostFx.ripple(c, 0.06F, 0.5F, 18, 1.8F, 14, true);
			CameraFx.shakeAt(c, 0.55F, 30);
			if (isMe(src)) {
				PostFx.flash(0xD8FFFA, 0.6F);
				PostFx.impact(c, 2.4F, 0.3F);
				CameraFx.punch(10);
				HeroHud.intro();
			}
		});
	}

	// ---------------------------------------------------------------------- boss
	private static void roar(Vec3 p, Vec3 d) {
		sound(ModSounds.BOSS_ROAR, p, 8, 1);
		for (int i = 0; i < 6; i++) {
			ring(p.add(d.scale(2)), d, 0.5F, 13 + i, 2.4F, 16, i % 2 == 0 ? VIOLET : 0xCFC4FF).alpha(0.7F).travel(12).after(i * 5);
			FullStopClient.later(i * 6, () -> PostFx.ripple(p, 0.035F, 1, 34, 2.4F, 18, true));
		}
		FullStopClient.later(1, () -> CameraFx.shakeAt(p, 0.6F, 60));
		FullStopClient.later(14, () -> CameraFx.shakeAt(p, 0.6F, 60));
	}

	private static void bossSlam(Vec3 p) {
		sound(ModSounds.CRATER, p, 5, 0.85F);
		dustRing(p, 3, 0.7F, 40, 2.8F);
		ring(p.add(0, 0.4, 0), UP, 0.5F, 14, 3, 15, VIOLET);
		cracks(p, 7, 240);
		sparks(p.add(0, 0.6, 0), UP, 1, 1, 26, VIOLET);
		PostFx.ripple(p, 0.05F, 0.5F, 24, 2, 14, true);
		CameraFx.shakeAt(p, 0.9F, 50);
	}

	private static void bossBreaking(Entity src, Vec3 p, Vec3 d) {
		sound(ModSounds.PUNCH_HEAVY, p, 5, 0.65F);
		sound(ModSounds.BOSS_DEATH, p, 9, 1);
		star(p, 13, 9, TEAL);
		ring(p, d, 1, 17, 4, 16, 0xDFFFFB).travel(8);
		ring(p.add(d.scale(5)), d, 1, 12, 3, 20, VIOLET).travel(14);
		tube(p, d, 40, (s, t) -> (1.5F + 7 * s) * (0.7F + 0.5F * t), 16, 0xCFFFF8).texture(WIND, 4, 0.35F).grow(0.3F).rim(1, 0.35F);
		ink(p.add(d.scale(3)), d, 1.6F, 46, 2.2F);
		sparks(p, d, 0.5F, 2.6F, 70, TEAL);
		PostFx.ripple(p, 0.1F, 1, 50, 3, 18, true);
		CameraFx.shakeAt(p, 1.1F, 90);
		if (camDist(p) < 70) {
			PostFx.impact(p, 5, 0.5F);
			PostFx.blur(p, 0.4F, 0.05F);
		}
		// light finds its way out through more and more cracks
		for (int i = 0; i < 26; i++) {
			int at = i;
			FullStopClient.later(4 + i * 2, () -> {
				Vec3 c = src == null || src.isRemoved() ? p : src.getBoundingBox().getCenter();
				Vec3 o = onSphere();
				Vec3 from = c.add(o.multiply(1.4, 3.6, 1.4));
				tube(from, o, 7 + at * 0.8F, (s, t) -> 0.12F + s * (0.5F + at * 0.05F), 14, 0xBFFFF6).texture(SOLID, 1, 0).grow(0.15F).rim(0.5F, 0.8F).alpha(0.4F + at * 0.02F);
				sprite(GLOW, from).size(1, 2.4F + at * 0.08F).life(8).color(WHITE, TEAL);
				sparks(from, o, 0.5F, 0.8F, 6, TEAL);
				CameraFx.shakeAt(c, 0.10F + at * 0.012F, 60);
			});
		}
	}

	private static void bossDeath(Vec3 p) {
		star(p, 26, 14, TEAL);
		shell(p, 2, 30, 20, TEAL);
		shell(p, 1, 22, 26, VIOLET).texture(VEINS, 2, 0.02F);
		tube(p.subtract(0, 5, 0), UP, 120, (s, t) -> (2.5F + 3 * s) * (1 - 0.8F * easeOut(t)), 32, 0xBFFFF6).texture(WIND, 6, 0.3F).grow(0.15F).rim(0.7F, 0.8F).taper(0.04F);
		ring(p, UP, 1, 44, 6, 26, 0xDFFFFB);
		ring(p, UP, 1, 30, 4, 32, VIOLET).after(3);
		ink(p, UP, 1.8F, 80, 2.6F);
		sparks(p, UP, 1.8F, 2.4F, 130, TEAL);
		for (int i = 0; i < count(50); i++) {
			Vec3 o = onSphere();
			smoke(p.add(o.scale(rnd() * 4)), 0x6A6480).vel(o.scale(0.3 + rnd() * 0.5)).life(50 + rnd() * 60).size(3, 9).alpha(0.65F);
		}
		// letters of a sentence that finally ended
		for (int i = 0; i < count(90); i++) {
			Vec3 o = onSphere();
			sprite(rnd() < 0.5F ? DOT : STREAK, p.add(o.scale(2 + rnd() * 3))).vel(o.scale(0.3).add(0, 0.1, 0)).life(80 + rnd() * 80).size(0.28F, 0.1F).color(IVORY, VIOLET).physics(0.93F, -0.004F).wobble(0.02F).fade(0, 0.6F);
		}
		PostFx.ripple(p, 0.13F, 1, 110, 5, 28, true);
		CameraFx.shakeAt(p, 1.3F, 140);
		if (camDist(p) < 100) {
			PostFx.impact(p, 6, 0.55F);
			PostFx.flash(WHITE, 0.8F);
			PostFx.blur(p, 0.5F, 0.06F);
		}
		HeroHud.sentenceOver();
	}

	// --------------------------------------------------------------- held effects
	/** Every client tick, for every hero in sight. */
	public static void tick(ClientLevel level) {
		LocalPlayer me = Minecraft.getInstance().player;
		for (AbstractClientPlayer p : level.players()) {
			if (!Hero.is(p)) continue;
			HeroAnims.Track t = HeroAnims.of(p.getId());
			if (t == null) continue;
			float at = t.time(1);
			switch (t.anim) {
				case CHARGE -> charging(p, at);
				case BARRAGE -> flurry(p, at);
				case DIVE -> diving(p);
				case LEAP -> rising(p);
				case STORY_WINDUP -> storyWindup(p, at);
				case STORY_STRIKE -> {
					if (p == me && at < 34) PostFx.hold(0.35F, 0.105F * Mth.clamp((34 - at) / 10, 0, 1));
				}
				default -> {
				}
			}
			if (t.run > 0.55F && p.onGround()) running(p, t.run);
		}
	}

	private static void charging(AbstractClientPlayer p, float t) {
		float k = Mth.clamp(t / HeroServer.FULL_CHARGE, 0, 1);
		Supplier<Vec3> f = () -> fist(p, true, 0.05F);
		Vec3 c = f.get();
		boolean fp = firstPerson(p);
		float s = fp ? 0.35F : 1;
		int level = t >= HeroServer.FULL_CHARGE ? 3 : t >= 38 ? 2 : t >= 16 ? 1 : 0;
		if (level > CHARGE_LEVEL.getOrDefault(p.getId(), 0)) {
			CHARGE_LEVEL.put(p.getId(), level);
			sound(ModSounds.PERIOD_LEVEL, c, 1.4F, 0.8F + level * 0.2F);
			ring(p.position().add(0, 0.2, 0), UP, 0.3F, 2 + level * 1.6F, 0.9F, 10, level == 3 ? VIOLET : TEAL);
			sprite(STAR, c).size(0.8F * s, 2.2F * s).life(6).color(WHITE, TEAL).soft(0);
			PostFx.ripple(c, 0.02F + 0.01F * level, 0.2F, 5 + level * 2, 0.8F, 8, true);
			if (isMe(p)) {
				CameraFx.shake(0.12F * level);
				CameraFx.punch(-2.5F * level);
			}
			if (level == 3) dustRing(p.position(), 1, 0.35F, 20, 1.4F);
		}
		for (int i = 0; i < count(2 + 4 * k); i++) {
			Vec3 o = onSphere().scale((1.4 + rnd() * 1.6 * (1 + k)) * (fp ? 0.7 : 1));
			sprite(STREAK, c.add(o)).vel(o.scale(-0.11).add(o.cross(UP).scale(0.05))).gather(c, 0.12F).life(8).size(0.07F * s + 0.02F, 0.01F).stretch(2.2F).color(rnd() < 0.7F ? TEAL : VIOLET, WHITE).fade(0.3F, 0.2F).soft(0);
		}
		sprite(GLOW, c).size((0.25F + 0.9F * k) * s, (0.4F + 1.3F * k) * s).life(2.5F).color(TEAL).alpha(0.35F + 0.4F * k).soft(0).fade(0.2F, 1);
		sprite(DOT, c).size((0.05F + 0.22F * k) * s, (0.05F + 0.22F * k) * s).life(1.6F).color(INK).glow(0).soft(0).fade(0, 0).rot(0);
		if (rnd() < 0.15F + k * 0.6F) bolts(f, (0.5F + k) * (fp ? 0.45F : 1), 1, 5);
		if (k > 0.25F && rnd() < k) DebrisField.levitate((ClientLevel) p.level(), p.position(), 2 + 3 * k, 26);
		if (k > 0.4F && rnd() < 0.5F) {
			Vec3 g = p.position();
			double a = rnd() * Math.PI * 2;
			smoke(g.add(Math.cos(a) * 1.6, 0.2, Math.sin(a) * 1.6), dustColor(g)).vel(new Vec3(-Math.sin(a) * 0.1, 0.07, Math.cos(a) * 0.1)).life(22).size(0.5F, 1.6F).alpha(0.35F);
		}
		if (isMe(p)) {
			CameraFx.rumble(k * 0.55F);
			PostFx.hold(0.25F + 0.4F * k, 0);
		}
	}

	private static void flurry(AbstractClientPlayer p, float t) {
		Vec3 look = p.getViewVector(1), eye = p.getEyePosition().subtract(0, 0.3, 0);
		Vec3[] b = basis(look);
		for (int i = 0; i < count(5); i++) {
			double a = rnd() * Math.PI * 2, r = 0.3 + rnd() * 1.3;
			Vec3 at = eye.add(look.scale(1.4 + rnd() * 2)).add(b[0].scale(Math.cos(a) * r)).add(b[1].scale(Math.sin(a) * r));
			sprite(STREAK, at).vel(look.scale(1.6 + rnd() * 1.6)).life(4 + rnd() * 3).size(0.13F, 0.03F).stretch(1.7F).color(WHITE, rnd() < 0.75F ? TEAL : VIOLET).soft(0);
			if (i == 0) sprite(STAR, at.add(look.scale(3 + rnd() * 3))).size(0.5F, 1.3F).life(3).color(WHITE, TEAL).soft(0);
		}
		if (isMe(p)) {
			CameraFx.rumble(0.5F);
			PostFx.hold(0.25F, 0);
			if (p.tickCount % 3 == 0) PostFx.blur(eye.add(look.scale(6)), 0.09F, 0.012F);
		}
		if (p.tickCount % 2 == 0) Sounds.at(ModSounds.WHOOSH, eye, 0.6F, 1.3F + rnd() * 0.4F, 0);
	}

	private static void rising(AbstractClientPlayer p) {
		for (int i = 0; i < count(3); i++)
			sprite(STREAK, p.position().add(scatter().multiply(0.5, 0.6, 0.5))).vel(new Vec3(0, 0.6, 0)).life(7).size(0.08F, 0.02F).stretch(3).color(0xE8FBFF, TEAL).alpha(0.6F).soft(0);
		if (p.tickCount % 2 == 0) smoke(p.position(), 0xE6E9EF).vel(scatter().scale(0.04)).life(18).size(0.6F, 1.6F).alpha(0.3F);
	}

	private static void diving(AbstractClientPlayer p) {
		Vec3 v = p.position().subtract(p.xo, p.yo, p.zo);
		if (v.lengthSqr() < 0.3) return;
		Vec3 d = v.normalize(), c = p.position().add(0, 0.9, 0);
		boolean fp = firstPerson(p);
		if (!fp) {
			sprite(GLOW, c.add(d.scale(1.4))).size(1.6F, 2.4F).life(3).color(TEAL).alpha(0.6F);
			tube(() -> p.getPosition(partial()).add(0, 0.9, 0).subtract(d.scale(3.4)), d, 5, (s, t) -> 1.5F * Mth.sqrt(Math.max(0, 1 - s * s)) + 0.05F, 3, 0xBFFFF6).texture(WIND, 1, -0.2F).grow(0).rim(1, 0.3F).alpha(0.7F);
		}
		for (int i = 0; i < count(7); i++)
			sprite(STREAK, c.add(scatter().scale(fp ? 2.2 : 0.7)).add(d.scale(fp ? 5 : 0))).vel(d.scale(fp ? -1 : 0.5)).life(8).size(0.09F, 0.02F).stretch(4).color(WHITE, TEAL).alpha(0.7F).soft(0);
		smoke(c, 0xE6E9EF).vel(scatter().scale(0.05)).life(20).size(0.9F, 2.2F).alpha(0.3F);
		if (isMe(p)) {
			CameraFx.rumble(0.8F);
			PostFx.blur(c.add(d.scale(20)), 0.22F, 0.02F);
			PostFx.hold(0.3F, 0);
		}
	}

	private static void running(AbstractClientPlayer p, float k) {
		Vec3 v = p.position().subtract(p.xo, p.yo, p.zo), g = p.position();
		boolean wet = !p.level().getFluidState(BlockPos.containing(g.x, g.y - 0.3, g.z)).isEmpty();
		int c = wet ? 0xE9F6FF : dustColor(g);
		Vec3 d = v.horizontal().lengthSqr() < 1e-4 ? Vec3.ZERO : v.horizontal().normalize(), side = new Vec3(-d.z, 0, d.x);
		for (int s = -1; s <= 1; s += 2) {
			smoke(g.add(side.scale(0.3 * s)).add(0, 0.2, 0), c).vel(side.scale(s * (0.08 + rnd() * 0.14 * k)).add(d.scale(0.1)).add(0, wet ? 0.22 : 0.06, 0)).life(16 + rnd() * 16).size(0.5F, 1.3F + k).alpha(0.5F).physics(0.88F, wet ? 0.03F : 0);
		}
		if (k > 0.85F) {
			if (!firstPerson(p)) sprite(STREAK, g.add(scatter().multiply(0.4, 0.5, 0.4)).add(0, 1, 0)).vel(d.scale(0.5)).life(6).size(0.06F, 0.01F).stretch(4).color(0xE8FBFF, TEAL).alpha(0.6F).soft(0);
			if (isMe(p)) CameraFx.rumble(0.16F);
		}
	}

	private static void storyWindup(AbstractClientPlayer p, float t) {
		float k = Mth.clamp(t / HeroServer.STORY_WINDUP, 0, 1);
		Supplier<Vec3> f = () -> fist(p, true, 0.02F);
		Vec3 c = f.get(), g = p.position();
		boolean silence = t > 66;       // everything stops for a breath, then doesn't
		if (!silence) {
			for (int i = 0; i < count(3 + 12 * k); i++) {
				Vec3 o = onSphere().scale(3 + rnd() * 7 * k);
				if (o.y < -1) o = o.multiply(1, -0.3, 1);
				sprite(STREAK, c.add(o)).vel(o.scale(-0.07).add(o.cross(UP).scale(0.03))).gather(c, 0.09F).life(12).size(0.12F, 0.02F).stretch(2.4F).color(rnd() < 0.65F ? TEAL : VIOLET, WHITE).fade(0.3F, 0.15F).soft(0);
			}
			if (rnd() < 0.25F + k) bolts(f, 0.8F + 1.8F * k, 1 + (int) (k * 3), 6);
			for (int i = 0; i < 1 + (int) (k * 4); i++) DebrisField.levitate((ClientLevel) p.level(), g, 3 + 8 * k, 74 - t);
			if (p.tickCount % 6 == 0) ring(g.add(0, 0.2 + rnd() * 1.4, 0), UP, 6 + 6 * k, 0.4F, 1.2F, 12, rnd() < 0.6F ? TEAL : VIOLET).alpha(0.7F);
			double a = t * 0.5;
			for (int s = 0; s < 3; s++) {
				double b = a + s * Math.PI * 2 / 3, r = 3.4 + k * 2;
				smoke(g.add(Math.cos(b) * r, 0.3, Math.sin(b) * r), dustColor(g)).vel(new Vec3(-Math.sin(b) * 0.3, 0.10 + 0.12 * k, Math.cos(b) * 0.3).subtract(Math.cos(b) * 0.1, 0, Math.sin(b) * 0.1)).life(24).size(0.9F, 2.4F).alpha(0.45F);
			}
		}
		sprite(GLOW, c).size(0.7F + 2.6F * k, 0.8F + 3 * k).life(2.4F).color(TEAL).alpha(silence ? 0.35F : 0.75F).soft(0).fade(0.2F, 1);
		sprite(DOT, c).size(0.1F + 0.55F * k, 0.1F + 0.55F * k).life(1.6F).color(INK).glow(0).soft(0).fade(0, 0).rot(0);
		if (t > 20 && t < 22) shell(c, 3, 0.2F, 14, TEAL).alpha(0.6F);
		if (isMe(p)) {
			CameraFx.rumble(silence ? 0.02F : k * 0.9F);
			PostFx.hold(0.3F + 0.45F * k, 0.105F);
			if (t > 72.5F) PostFx.flash(INK, 0.9F);
		} else CameraFx.shakeAt(c, 0.05F * k, 60);
	}
}
