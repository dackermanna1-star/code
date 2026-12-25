package dev.fullstop.client.anim;

import static dev.fullstop.client.anim.Rig.*;

import dev.fullstop.Anim;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import net.minecraft.util.Mth;

/** Keyframed body animation. Times are in ticks; each key says how it is arrived at. */
final class Clip {
	enum Ease {
		LINEAR, SMOOTH, OUT, IN, BACK;

		float at(float t) {
			return switch (this) {
				case LINEAR -> t;
				case SMOOTH -> t * t * (3 - 2 * t);
				case OUT -> 1 - (1 - t) * (1 - t) * (1 - t);
				case IN -> t * t * t;
				case BACK -> {
					float u = t - 1;
					yield 1 + 2.4F * u * u * u + 1.4F * u * u;
				}
			};
		}
	}

	static final class Key {
		final float time;
		final Ease ease;
		final float[] p = new float[SIZE];

		Key(float time, Ease ease) {
			this.time = time;
			this.ease = ease;
			this.p[W] = 1;
		}

		private Key set(int at, float... v) {
			System.arraycopy(v, 0, this.p, at, v.length);
			return this;
		}

		Key root(float y, float z) {
			return this.set(ROOT_Y, y, z);
		}

		Key turn(float pitch, float yaw, float roll) {
			return this.set(PITCH, pitch, yaw, roll);
		}

		/** lean forward, left shoulder forward, tilt */
		Key torso(float x, float y, float z) {
			return this.set(TORSO, x, y, z);
		}

		Key ra(float x, float y, float z) {
			return this.set(RA, x, y, z);
		}

		Key la(float x, float y, float z) {
			return this.set(LA, x, y, z);
		}

		Key legs(float rx, float rz, float lx, float lz) {
			this.set(RL, rx, 0, rz);
			return this.set(LL, lx, 0, lz);
		}

		Key head(float x, float y, float z) {
			return this.set(HEAD, x, y, z);
		}

		Key aim(float a) {
			return this.set(AIM, a);
		}

		Key weight(float w) {
			return this.set(W, w);
		}
	}

	private static final Map<Anim, Clip> ALL = new EnumMap<>(Anim.class);
	final List<Key> keys = new ArrayList<>();

	float length() {
		return this.keys.getLast().time;
	}

	private Key key(float time, Ease ease) {
		Key k = new Key(time, ease);
		this.keys.add(k);
		return k;
	}

	float[] sample(float t) {
		int i = 0;
		while (i < this.keys.size() - 1 && this.keys.get(i + 1).time <= t) i++;
		Key a = this.keys.get(i);
		if (i == this.keys.size() - 1) return a.p.clone();
		Key b = this.keys.get(i + 1);
		float k = b.ease.at(Mth.clamp((t - a.time) / (b.time - a.time), 0, 1));
		return lerp(a.p, b.p, k);
	}

	static float[] lerp(float[] a, float[] b, float k) {
		float[] out = new float[SIZE];
		for (int i = 0; i < SIZE; i++) out[i] = Mth.lerp(k, a[i], b[i]);
		return out;
	}

	static Clip get(Anim a) {
		return ALL.get(a);
	}

	private static Clip clip(Anim a) {
		Clip c = new Clip();
		ALL.put(a, c);
		return c;
	}

	static {
		Clip c = clip(Anim.JAB);
		c.key(0, Ease.LINEAR).torso(4, 28, 0).ra(35, 0, 18).la(-55, -10, -8).legs(18, 4, -18, -4).aim(1);
		c.key(1.6F, Ease.OUT).torso(12, -52, 0).ra(-90, 52, 0).la(38, 0, -22).legs(30, 5, -34, -4).root(1.6F, -3).aim(1);
		c.key(4, Ease.LINEAR).torso(10, -46, 0).ra(-88, 46, 0).la(34, 0, -20).legs(28, 5, -32, -4).root(1.4F, -3).aim(1);
		c.key(9, Ease.SMOOTH).weight(0);

		// coiled: front hand measures the distance, back hand is the problem
		c = clip(Anim.CHARGE);
		c.key(0, Ease.LINEAR).torso(6, 10, 0).ra(10, 0, 10).la(-40, -10, 0).legs(10, 6, -10, -6).aim(1);
		c.key(9, Ease.OUT).torso(17, 48, 0).ra(58, 0, 26).la(-88, -48, 0).legs(36, 10, -36, -8).root(2.6F, 1).aim(1);
		c.key(60, Ease.SMOOTH).torso(24, 60, 0).ra(74, 0, 32).la(-92, -60, 0).legs(44, 13, -46, -9).root(4.2F, 2).aim(1);

		c = clip(Anim.PERIOD_STRIKE);
		c.key(0, Ease.LINEAR).torso(24, 62, 0).ra(76, 0, 32).la(-92, -62, 0).legs(44, 13, -46, -9).root(4.2F, 2).aim(1);
		c.key(1.6F, Ease.IN).torso(26, 40, 0).ra(60, 0, 26).la(-60, -40, 0).legs(44, 10, -50, -7).root(4.4F, 0).aim(1);
		c.key(3, Ease.OUT).torso(20, -62, 0).ra(-92, 62, 0).la(62, 0, -34).legs(52, 8, -58, -5).root(5, -7).aim(1);
		c.key(14, Ease.SMOOTH).torso(18, -56, 0).ra(-90, 56, 0).la(54, 0, -28).legs(50, 8, -55, -5).root(4.7F, -7).aim(1);
		c.key(24, Ease.SMOOTH).weight(0);

		c = clip(Anim.BARRAGE_FINISH);
		c.key(0, Ease.LINEAR).torso(18, 58, 0).ra(70, 0, 30).la(-80, -58, 0).legs(40, 10, -42, -8).root(3.4F, 0).aim(1);
		c.key(2, Ease.OUT).torso(18, -58, 0).ra(-92, 58, 0).la(58, 0, -30).legs(46, 8, -50, -5).root(4, -5).aim(1);
		c.key(20, Ease.SMOOTH).torso(12, -50, 0).ra(-88, 50, 0).la(46, 0, -22).legs(42, 7, -46, -5).root(3.4F, -5).aim(0.9F);
		c.key(28, Ease.SMOOTH).weight(0);

		c = clip(Anim.LEAP);
		c.key(0, Ease.LINEAR).torso(40, 0, 0).ra(62, 0, 14).la(62, 0, -14).legs(-58, 5, -58, -5).root(5.5F, 0);
		c.key(2.5F, Ease.OUT).torso(-12, 0, 0).ra(-172, 0, 8).la(30, 0, -16).legs(14, 2, 4, -2).turn(6, 0, 0);
		c.key(11, Ease.SMOOTH).torso(-6, 0, 0).ra(-168, 0, 8).la(36, 0, -20).legs(18, 2, -32, -2).turn(2, 0, 0);
		c.key(16, Ease.SMOOTH).torso(26, 0, 0).ra(-150, 0, 10).la(50, 0, -30).legs(-50, 4, -78, -4).turn(30, 0, 0);
		c.key(200, Ease.LINEAR).torso(26, 0, 0).ra(-150, 0, 10).la(50, 0, -30).legs(-50, 4, -78, -4).turn(30, 0, 0);

		// fist first; the caller adds body pitch so the hero lines up with their own trajectory
		c = clip(Anim.DIVE);
		c.key(0, Ease.LINEAR).torso(10, 0, 0).ra(-150, 0, 6).la(40, 0, -20).legs(-20, 3, -50, -3);
		c.key(3, Ease.OUT).torso(4, -14, 0).ra(-178, 0, 4).la(24, 0, -14).legs(8, 2, -22, -3).head(-50, 0, 0);
		c.key(200, Ease.LINEAR).torso(4, -14, 0).ra(-178, 0, 4).la(24, 0, -14).legs(8, 2, -22, -3).head(-50, 0, 0);

		c = clip(Anim.SLAM_LAND);
		c.key(0, Ease.LINEAR).torso(66, -26, 0).ra(-68, 20, 0).la(76, 0, -46).legs(34, 14, -88, -10).root(6.5F, 0).head(-20, 0, 0);
		c.key(13, Ease.LINEAR).torso(62, -24, 0).ra(-64, 20, 0).la(70, 0, -42).legs(34, 14, -88, -10).root(6.5F, 0).head(-20, 0, 0);
		c.key(20, Ease.SMOOTH).torso(26, -8, 0).ra(-12, 0, 6).la(20, 0, -14).legs(16, 7, -40, -5).root(2.4F, 0).head(-30, 0, 0);
		c.key(28, Ease.SMOOTH).weight(0);

		c = clip(Anim.LAND);
		c.key(0, Ease.LINEAR).torso(44, 0, 0).ra(48, 0, 30).la(48, 0, -30).legs(22, 8, -70, -8).root(5, 0);
		c.key(6, Ease.LINEAR).torso(40, 0, 0).ra(42, 0, 28).la(42, 0, -28).legs(22, 8, -68, -8).root(4.8F, 0);
		c.key(14, Ease.SMOOTH).weight(0);

		c = clip(Anim.DASH);
		c.key(0, Ease.LINEAR).torso(24, 0, 0).ra(-60, 0, 0).la(40, 0, -10).legs(40, 2, -50, -2).turn(26, 0, 0).root(2, 0);
		c.key(1.5F, Ease.OUT).torso(16, 0, 0).ra(74, 0, 10).la(74, 0, -10).legs(54, 2, -40, -2).turn(44, 0, 0).root(3, 0);
		c.key(5, Ease.LINEAR).torso(16, 0, 0).ra(78, 0, 12).la(78, 0, -12).legs(46, 2, -48, -2).turn(44, 0, 0).root(3, 0);
		// skid to a stop, back to the enemy, hand out: done
		c.key(8, Ease.OUT).torso(24, -34, 0).ra(-20, 30, 64).la(44, 0, -28).legs(50, 16, -48, -12).root(4.4F, 0);
		c.key(17, Ease.SMOOTH).torso(12, -20, 0).ra(-12, 14, 44).la(24, 0, -16).legs(30, 10, -30, -8).root(2.2F, 0);
		c.key(24, Ease.SMOOTH).weight(0);

		c = clip(Anim.COMMA);
		c.key(0, Ease.LINEAR).weight(0);
		c.key(4, Ease.OUT).torso(-3, -12, 0).ra(-112, -18, 0).la(8, 0, -6).legs(4, 5, -4, -5);
		c.key(7, Ease.LINEAR).torso(-3, -12, 0).ra(-114, -18, 0).la(8, 0, -6).legs(4, 5, -4, -5);
		c.key(8.4F, Ease.OUT).torso(4, -20, 0).ra(-82, 14, 0).la(18, 0, -14).legs(8, 6, -10, -6).root(0.4F, 0);
		c.key(17, Ease.SMOOTH).torso(2, -16, 0).ra(-78, 12, 0).la(14, 0, -10).legs(6, 6, -8, -6).root(0.3F, 0);
		c.key(24, Ease.SMOOTH).weight(0);

		c = clip(Anim.STORY_WINDUP);
		c.key(0, Ease.LINEAR).weight(0);
		c.key(10, Ease.SMOOTH).torso(2, 0, 0).ra(0, 0, 10).la(0, 0, -10).legs(4, 9, -4, -9).root(0.4F, 0);
		c.key(22, Ease.SMOOTH).torso(-4, -10, 0).ra(-30, -30, 40).la(-30, 30, -40).legs(8, 12, -8, -11).root(0.8F, 0);
		c.key(36, Ease.SMOOTH).torso(8, 20, 0).ra(-60, -60, 0).la(-86, 30, 0).legs(20, 13, -20, -10).root(1.8F, 0).aim(0.5F);
		c.key(56, Ease.SMOOTH).torso(22, 60, 0).ra(66, 0, 34).la(-90, -60, 0).legs(44, 15, -46, -10).root(4.4F, 2).aim(1);
		c.key(75, Ease.SMOOTH).torso(30, 74, 0).ra(86, 0, 40).la(-94, -74, 0).legs(52, 17, -54, -11).root(5.8F, 3).aim(1);

		c = clip(Anim.STORY_STRIKE);
		c.key(0, Ease.LINEAR).torso(30, 74, 0).ra(86, 0, 40).la(-94, -74, 0).legs(52, 17, -54, -11).root(5.8F, 3).aim(1);
		c.key(1.8F, Ease.IN).torso(30, 40, 0).ra(66, 0, 30).la(-50, -40, 0).legs(52, 14, -58, -8).root(5.8F, 0).aim(1);
		c.key(3, Ease.OUT).torso(24, -70, 0).ra(-92, 70, 0).la(74, 0, -44).legs(60, 9, -66, -6).root(6.4F, -9).aim(1);
		c.key(36, Ease.LINEAR).torso(22, -66, 0).ra(-91, 66, 0).la(68, 0, -38).legs(58, 9, -64, -6).root(6.2F, -9).aim(1);
		c.key(52, Ease.SMOOTH).weight(0);

		c = clip(Anim.TRANSFORM);
		c.key(0, Ease.LINEAR).torso(10, 0, 0).ra(-40, 0, 0).la(-40, 0, 0);
		c.key(9, Ease.OUT).torso(36, 0, 0).ra(-70, -58, 0).la(-74, 58, 0).legs(-24, 6, -24, -6).root(1.4F, 0).head(20, 0, 0);
		c.key(12, Ease.BACK).torso(-14, 0, 0).ra(-20, 0, 78).la(-20, 0, -78).legs(8, 12, -8, -12).root(0.8F, 0).head(-14, 0, 0);
		c.key(24, Ease.SMOOTH).torso(-6, 0, 0).ra(8, 0, 34).la(8, 0, -34).legs(6, 11, -6, -11).root(0.7F, 0);
		c.key(36, Ease.SMOOTH).weight(0);

		c = clip(Anim.REVERT);
		c.key(0, Ease.LINEAR).weight(0);
		c.key(5, Ease.SMOOTH).torso(18, 0, 0).ra(6, 0, 12).la(6, 0, -12).head(16, 0, 0);
		c.key(16, Ease.SMOOTH).weight(0);
	}
}
