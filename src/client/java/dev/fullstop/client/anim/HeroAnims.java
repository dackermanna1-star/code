package dev.fullstop.client.anim;

import static dev.fullstop.client.anim.Rig.*;

import dev.fullstop.Anim;
import dev.fullstop.Hero;
import dev.fullstop.Net;
import dev.fullstop.client.FullStopClient;
import dev.fullstop.client.vfx.Director;
import java.util.HashMap;
import java.util.Map;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.Pose;
import net.minecraft.world.phys.Vec3;

/** What every visible hero's body is doing right now. */
public final class HeroAnims {
	private static final Map<Integer, Track> TRACKS = new HashMap<>();

	public static final class Track {
		public Anim anim = Anim.NONE;
		public float param;
		private float start;
		private float[] from;
		private boolean left;
		int lastSwing;
		/** 0..1 how flat-out this hero is running, smoothed. */
		public float run, runO;
		public final Scarf scarf = new Scarf();

		public float time(float partial) {
			return FullStopClient.now(partial) - this.start;
		}

		public boolean leftHanded() {
			return this.left;
		}

		void play(Anim a, float param, float partial) {
			this.from = this.pose(partial, 0, 0);
			this.anim = a;
			this.param = param;
			this.start = FullStopClient.now(partial);
		}

		/** @param bodyPitch degrees the trajectory is tipped forward, for dives */
		public float[] pose(float partial, float bodyPitch, float limb) {
			float t = this.time(partial);
			float[] p = this.raw(t, bodyPitch, partial);
			if (this.from != null) {
				float k = t / (this.anim == Anim.CHARGE || this.anim == Anim.STORY_WINDUP ? 5 : 1.6F);
				if (k < 1) p = Clip.lerp(this.from, p, Math.max(0, k));
				else this.from = null;
			}
			return p;
		}

		private float[] raw(float t, float bodyPitch, float partial) {
			if (this.anim == Anim.BARRAGE) return barrage(t);
			Clip c = Clip.get(this.anim);
			if (c == null) return this.running(partial);
			float[] p = c.sample(t);
			if (this.left && this.anim == Anim.JAB) p = mirror(p);
			switch (this.anim) {
				case CHARGE -> tremble(p, t, Mth.clamp(t / 60, 0, 1) * 1.6F);
				case STORY_WINDUP -> tremble(p, t, t > 66 ? 0 : Mth.clamp((t - 30) / 36, 0, 1) * 2.6F);
				case DIVE -> p[PITCH] += bodyPitch * Clip.Ease.OUT.at(Math.min(1, t / 3));
				default -> {
				}
			}
			if (p[W] < 1) {
				// hand over to the run, not to a standing pose
				float[] run = this.running(partial);
				if (run[W] > 0) {
					float w = p[W];
					float[] full = p.clone();
					full[W] = 1;
					p = Clip.lerp(run, full, w);
				}
			}
			return p;
		}

		/** Flat out: chest down, arms thrown back, legs left to vanilla's cycle by keeping the weight below one. */
		private float[] running(float partial) {
			float r = Mth.lerp(partial, this.runO, this.run);
			float[] p = new float[SIZE];
			if (r < 0.02F) return p;
			float t = FullStopClient.now(partial);
			p[TORSO] = 34;
			p[TORSO + 1] = 5 * Mth.sin(t * 1.2F);
			p[RA] = 72 + 4 * Mth.sin(t * 2.1F);
			p[LA] = 72 + 4 * Mth.sin(t * 2.1F + 2);
			p[RA + 2] = 12;
			p[LA + 2] = -12;
			float stride = Mth.sin(t * 1.25F) * 62;
			p[RL] = stride;
			p[LL] = -stride;
			p[ROOT_Y] = 1.2F + Mth.abs(Mth.cos(t * 1.25F)) * -1.6F;
			p[HEAD] = 0;
			p[W] = Mth.clamp((r - 0.35F) / 0.3F, 0, 1);
			return p;
		}
	}

	private HeroAnims() {
	}

	private static void tremble(float[] p, float t, float amount) {
		p[RA] += Mth.sin(t * 5.1F) * amount;
		p[RA + 2] += Mth.sin(t * 6.3F) * amount;
		p[TORSO + 1] += Mth.sin(t * 4.7F) * amount * 0.5F;
		p[LA] += Mth.sin(t * 5.7F) * amount * 0.4F;
	}

	/** Four punches a tick is hard to draw, so the body whips and the ghost arms do the rest. */
	private static float[] barrage(float t) {
		float[] p = new float[SIZE];
		float s = Mth.sin(t * 2.5F), on = Math.min(1, t / 2);
		float right = 0.5F - 0.5F * s, left = 1 - right;
		p[TORSO] = 16;
		p[TORSO + 1] = 44 * s;
		p[RA] = Mth.lerp(right, 62, -92) + Mth.sin(t * 7.3F) * 9;
		p[RA + 1] = -p[TORSO + 1] * right + Mth.sin(t * 9.1F) * 8;
		p[RA + 2] = 24 * (1 - right);
		p[LA] = Mth.lerp(left, 62, -92) + Mth.sin(t * 6.7F) * 9;
		p[LA + 1] = -p[TORSO + 1] * left + Mth.sin(t * 8.3F) * 8;
		p[LA + 2] = -24 * (1 - left);
		p[RL] = 36;
		p[RL + 2] = 10;
		p[LL] = -38;
		p[LL + 2] = -8;
		p[ROOT_Y] = 3 + Mth.sin(t * 5) * 0.3F;
		p[AIM] = 1;
		p[W] = on;
		return p;
	}

	public static Track of(int id) {
		return TRACKS.get(id);
	}

	static Track track(int id) {
		return TRACKS.computeIfAbsent(id, k -> new Track());
	}

	public static void clear() {
		TRACKS.clear();
	}

	public static void play(Entity e, Anim anim, float param) {
		track(e.getId()).play(anim, param, 1);
	}

	public static void receive(Net.Animate a) {
		Entity e = Minecraft.getInstance().level == null ? null : Minecraft.getInstance().level.getEntity(a.entity());
		if (!(e instanceof AbstractClientPlayer p)) return;
		// your own dash already started when you pressed the key
		if (a.anim() == Anim.DASH && p.isLocalPlayer() && track(p.getId()).anim == Anim.DASH && track(p.getId()).time(1) < 12) return;
		play(p, a.anim(), a.param());
		Director.animated(p, a.anim(), a.param());
	}

	public static void tick(ClientLevel level) {
		TRACKS.keySet().removeIf(id -> level.getEntity(id) == null);
		for (AbstractClientPlayer p : level.players()) {
			if (!Hero.is(p)) {
				Track t = of(p.getId());
				if (t != null && t.anim != Anim.REVERT) TRACKS.remove(p.getId());
				continue;
			}
			Track t = track(p.getId());
			// a fresh swing with an empty hand is a jab, alternating sides
			int swing = p.swinging ? p.swingTime : 99;
			if (p.swinging && swing < t.lastSwing && p.getMainHandItem().isEmpty() && free(t)) {
				t.left = !t.left;
				t.play(Anim.JAB, 0, 1);
				Director.jab(p, t.left);
			}
			t.lastSwing = swing;
			Clip c = Clip.get(t.anim);
			boolean loop = t.anim == Anim.CHARGE || t.anim == Anim.BARRAGE || t.anim == Anim.STORY_WINDUP;
			if (c != null && !loop && t.time(1) > c.length()) t.anim = Anim.NONE;
			if (loop && t.time(1) > 1500) t.anim = Anim.NONE;
			t.runO = t.run;
			Vec3 v = p.position().subtract(new Vec3(p.xo, p.yo, p.zo));
			float want = p.isSprinting() && !p.isPassenger() && p.getPose() == Pose.STANDING ? Mth.clamp(((float) v.horizontalDistance() - 0.45F) / 0.55F, 0, 1) : 0;
			t.run += (want - t.run) * 0.22F;
		}
	}

	private static boolean free(Track t) {
		return switch (t.anim) {
			case NONE, JAB, LAND, TRANSFORM, COMMA -> true;
			case DASH -> t.time(1) > 6;
			default -> t.time(1) > 12 && t.anim != Anim.CHARGE && t.anim != Anim.STORY_WINDUP && t.anim != Anim.BARRAGE;
		};
	}
}
