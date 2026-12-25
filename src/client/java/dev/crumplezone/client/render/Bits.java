package dev.crumplezone.client.render;

import dev.crumplezone.Particles;
import net.fabricmc.fabric.api.client.particle.v1.ParticleFactoryRegistry;
import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.particle.ParticleProvider;
import net.minecraft.client.particle.SingleQuadParticle;
import net.minecraft.client.particle.SpriteSet;
import net.minecraft.client.renderer.state.QuadParticleRenderState;
import net.minecraft.core.particles.SimpleParticleType;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;
import org.joml.Quaternionf;
import org.joml.Vector3f;

import java.util.function.Function;

/** Smoke, sparks, flames and broken glass. Speeds are in blocks per second. */
public final class Bits {
	private static final int FULL = 0xF000F0;
	private static SpriteSet puff;
	private static SpriteSet spark;
	private static SpriteSet shard;
	private static SpriteSet flame;
	/** Simulated seconds per real second, so that sparks hang in the air in slow motion too. */
	public static float pace = 1;

	private Bits() {
	}

	public static void register() {
		add(Particles.PUFF, s -> puff = s, (l, x, y, z, v) -> new Puff(l, x, y, z, v, 0xB0B0B0, 0.4f, 1.4f, 0.5f, 40));
		add(Particles.SPARK, s -> spark = s, (l, x, y, z, v) -> new Spark(l, x, y, z, v));
		add(Particles.SHARD, s -> shard = s, (l, x, y, z, v) -> new Shard(l, x, y, z, v, 0xD8F0F0, 0.05f));
		add(Particles.FLAME, s -> flame = s, (l, x, y, z, v) -> new Flame(l, x, y, z, v, 0.4f, 16));
	}

	private interface Maker {
		Base make(ClientLevel l, double x, double y, double z, Vec3 v);
	}

	private static void add(SimpleParticleType type, Function<SpriteSet, SpriteSet> keep, Maker maker) {
		ParticleFactoryRegistry.getInstance().register(type, sprites -> {
			keep.apply(sprites);
			ParticleProvider<SimpleParticleType> p = (options, l, x, y, z, vx, vy, vz, random) -> maker.make(l, x, y, z, new Vec3(vx, vy, vz).scale(20));
			return p;
		});
	}

	/** False when the player asked for fewer particles and this one lost the draw. */
	private static boolean skip(boolean vital) {
		return switch (Minecraft.getInstance().options.particles().get()) {
			case ALL -> false;
			case DECREASED -> !vital && Math.random() < 0.5;
			case MINIMAL -> !vital || Math.random() < 0.6;
		};
	}

	private static void spawn(Base b) {
		Minecraft.getInstance().particleEngine.add(b);
	}

	private static ClientLevel level() {
		return Minecraft.getInstance().level;
	}

	public static void puff(Vec3 at, Vec3 v, int rgb, float from, float to, float alpha, int life, float rise) {
		if (puff != null && !skip(false)) {
			Puff p = new Puff(level(), at.x, at.y, at.z, v, rgb, from, to, alpha, life);
			p.rise = rise;
			spawn(p);
		}
	}

	public static void spark(Vec3 at, Vec3 v) {
		if (spark != null && !skip(false)) {
			spawn(new Spark(level(), at.x, at.y, at.z, v));
		}
	}

	public static void shard(Vec3 at, Vec3 v, int rgb, float size) {
		if (shard != null && !skip(false)) {
			spawn(new Shard(level(), at.x, at.y, at.z, v, rgb, size));
		}
	}

	public static void flame(Vec3 at, Vec3 v, float size, int life) {
		if (flame != null && !skip(true)) {
			spawn(new Flame(level(), at.x, at.y, at.z, v, size, life));
		}
	}

	private abstract static class Base extends SingleQuadParticle {
		/** Age and velocity in simulated time. */
		protected float t;
		protected float before;
		protected Vec3 v;
		protected float drag = 0.98f;
		protected float weight;
		protected float bounce;
		protected float radius = 0.02f;

		Base(ClientLevel l, double x, double y, double z, Vec3 v, SpriteSet sprites, int life) {
			super(l, x, y, z, sprites.get(net.minecraft.util.RandomSource.create()));
			this.v = v;
			lifetime = life;
			setSize(0.05f, 0.05f);
		}

		@Override
		public void tick() {
			xo = x;
			yo = y;
			zo = z;
			oRoll = roll;
			before = t;
			t += pace;
			if (t >= lifetime) {
				remove();
				return;
			}
			float k = pace / 20;
			v = new Vec3(v.x, v.y - weight * k, v.z).scale(Math.pow(drag, pace));
			Vec3 d = v.scale(k);
			if (bounce > 0) {
				setBoundingBox(new net.minecraft.world.phys.AABB(x - radius, y - radius, z - radius, x + radius, y + radius, z + radius));
				Vec3 r = net.minecraft.world.entity.Entity.collideBoundingBox(null, d, getBoundingBox(), level, java.util.List.of());
				boolean ground = r.y != d.y && d.y < 0;
				if (r.x != d.x) {
					v = new Vec3(-v.x * bounce, v.y, v.z);
				}
				if (r.z != d.z) {
					v = new Vec3(v.x, v.y, -v.z * bounce);
				}
				if (r.y != d.y) {
					v = new Vec3(v.x * 0.7, Math.abs(v.y) < 0.8 ? 0 : -v.y * bounce, v.z * 0.7);
				}
				onGround = ground;
				d = r;
			}
			x += d.x;
			y += d.y;
			z += d.z;
			step();
		}

		protected void step() {
		}

		protected float life(float partial) {
			return Mth.clamp(Mth.lerp(partial, before, t) / lifetime, 0, 1);
		}
	}

	private static final class Puff extends Base {
		private final float from;
		private final float to;
		private final float strength;
		private final float turn;
		float rise = 0.6f;

		Puff(ClientLevel l, double x, double y, double z, Vec3 v, int rgb, float from, float to, float alpha, int life) {
			super(l, x, y, z, v, puff, life);
			this.from = from;
			this.to = to;
			strength = alpha;
			float shade = 0.92f + 0.12f * random.nextFloat();
			setColor(Math.min(1, (rgb >> 16 & 255) / 255f * shade), Math.min(1, (rgb >> 8 & 255) / 255f * shade), Math.min(1, (rgb & 255) / 255f * shade));
			drag = 0.88f;
			roll = oRoll = random.nextFloat() * Mth.TWO_PI;
			turn = (random.nextFloat() - 0.5f) * 0.05f;
			this.alpha = 0;
		}

		@Override
		protected void step() {
			v = v.add(0, rise * 0.12 * pace, 0);
			roll += turn * pace;
			float a = life(1);
			// Smoke swells upwards rather than into the ground.
			y += (to - from) * (Mth.sqrt(a) - Mth.sqrt(life(0))) * 0.75;
			alpha = strength * Math.min(1, t / 2.5f) * (1 - a) * (1 - a * 0.4f);
		}

		@Override
		public float getQuadSize(float partial) {
			return from + (to - from) * Mth.sqrt(life(partial));
		}

		@Override
		protected Layer getLayer() {
			return Layer.TRANSLUCENT;
		}
	}

	private static final class Flame extends Base {
		private final float size;

		Flame(ClientLevel l, double x, double y, double z, Vec3 v, float size, int life) {
			super(l, x, y, z, v, flame, life);
			this.size = size * (0.7f + 0.6f * random.nextFloat());
			drag = 0.9f;
			roll = oRoll = random.nextFloat() * Mth.TWO_PI;
		}

		@Override
		protected void step() {
			v = v.add(0, 0.35 * pace, 0);
			roll += 0.06f * pace;
			float a = life(1);
			setColor(1, 0.92f - 0.55f * a, Math.max(0.05f, 0.62f - 1.1f * a));
			alpha = Math.min(1, (1 - a) * 1.6f);
		}

		@Override
		public float getQuadSize(float partial) {
			float a = life(partial);
			return size * (0.6f + 0.7f * a) * (1 - 0.35f * a);
		}

		@Override
		protected int getLightColor(float partial) {
			return FULL;
		}

		@Override
		protected Layer getLayer() {
			return Layer.TRANSLUCENT;
		}
	}

	/** A streak drawn along its own path. */
	private static final class Spark extends Base {
		Spark(ClientLevel l, double x, double y, double z, Vec3 v) {
			super(l, x, y, z, v, spark, 6 + (int) (Math.random() * Math.random() * 26));
			weight = 14;
			drag = 0.965f;
			bounce = 0.45f;
			quadSize = 0.05f + 0.06f * random.nextFloat();
			setColor(1, 0.9f, 0.6f);
		}

		@Override
		protected void step() {
			float a = life(1);
			setColor(1, 0.92f - 0.6f * a, Math.max(0, 0.65f - 1.2f * a));
			alpha = Math.min(1, (1 - a) * 2.5f);
		}

		@Override
		public void extract(QuadParticleRenderState out, Camera camera, float partial) {
			Vector3f along = v.toVector3f();
			float speed = along.length();
			Vec3 c = camera.position();
			Vector3f to = new Vector3f((float) (Mth.lerp(partial, xo, x) - c.x), (float) (Mth.lerp(partial, yo, y) - c.y), (float) (Mth.lerp(partial, zo, z) - c.z));
			if (speed < 0.5f || to.lengthSquared() < 1e-4f) {
				super.extract(out, camera, partial);
				return;
			}
			along.div(speed);
			Vector3f normal = to.negate(new Vector3f()).normalize();
			Vector3f across = normal.cross(along, new Vector3f());
			if (across.lengthSquared() < 1e-3f) {
				super.extract(out, camera, partial);
				return;
			}
			across.normalize();
			normal = along.cross(across, new Vector3f());
			Quaternionf q = new Quaternionf().setFromNormalized(new org.joml.Matrix3f(along, across, normal));
			float keep = quadSize;
			quadSize = keep * (1 + Math.min(4, speed * 0.22f));
			extractRotatedQuad(out, q, to.x, to.y, to.z, partial);
			quadSize = keep;
		}

		@Override
		protected int getLightColor(float partial) {
			return FULL;
		}

		@Override
		protected Layer getLayer() {
			return Layer.TRANSLUCENT;
		}
	}

	private static final class Shard extends Base {
		private final Quaternionf turn = new Quaternionf();
		private final Quaternionf spin;
		private final Quaternionf old = new Quaternionf();

		Shard(ClientLevel l, double x, double y, double z, Vec3 v, int rgb, float size) {
			super(l, x, y, z, v, shard, 50 + (int) (Math.random() * 90));
			weight = 17;
			bounce = 0.3f;
			quadSize = size * (0.5f + random.nextFloat());
			float shade = 0.8f + 0.25f * random.nextFloat();
			setColor(Math.min(1, (rgb >> 16 & 255) / 255f * shade), Math.min(1, (rgb >> 8 & 255) / 255f * shade), Math.min(1, (rgb & 255) / 255f * shade));
			turn.rotationXYZ(random.nextFloat() * 6, random.nextFloat() * 6, random.nextFloat() * 6);
			old.set(turn);
			spin = new Quaternionf().rotationXYZ(random.nextFloat() - 0.5f, random.nextFloat() - 0.5f, random.nextFloat() - 0.5f);
		}

		@Override
		protected void step() {
			old.set(turn);
			if (onGround) {
				turn.set(new Quaternionf().rotationX(-Mth.HALF_PI).rotateZ(quadSize * 90));
			} else {
				turn.premul(new Quaternionf().slerp(spin, pace));
			}
			float a = life(1);
			alpha = a > 0.8f ? (1 - a) * 5 : 1;
		}

		@Override
		public void extract(QuadParticleRenderState out, Camera camera, float partial) {
			extractRotatedQuad(out, camera, new Quaternionf(old).slerp(turn, partial), partial);
		}

		@Override
		protected Layer getLayer() {
			return Layer.TRANSLUCENT;
		}
	}
}
