package dev.fullstop.client.vfx;

import dev.fullstop.FullStop;
import dev.fullstop.client.vfx.Vfx.Batch;
import dev.fullstop.client.vfx.Vfx.Element;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Supplier;
import net.minecraft.client.Minecraft;
import net.minecraft.core.BlockPos;
import net.minecraft.resources.Identifier;
import net.minecraft.util.Mth;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;

/** The vocabulary the choreography in {@link Director} is written in. */
public final class Shapes {
	private Shapes() {
	}

	static float easeOut(float t) {
		float u = 1 - Mth.clamp(t, 0, 1);
		return 1 - u * u * u;
	}

	static int mix(int a, int b, float t) {
		int r = (int) Mth.lerp(t, a >> 16 & 255, b >> 16 & 255), g = (int) Mth.lerp(t, a >> 8 & 255, b >> 8 & 255), l = (int) Mth.lerp(t, a & 255, b & 255);
		return r << 16 | g << 8 | l;
	}

	/** Smoke and dust should sit in the scene's light, not glow. */
	static float ambient(Vec3 p) {
		Level level = Minecraft.getInstance().level;
		if (level == null) return 1;
		BlockPos at = BlockPos.containing(p.x, p.y + 0.6, p.z);
		if (!level.hasChunkAt(at)) return Mth.clamp(1 - level.getSkyDarken() / 15F, 0.16F, 1);
		// smoke often starts inside the block that is about to vanish, so look a little higher as well
		if (level.getBlockState(at).canOcclude()) at = at.above(2);
		float sky = level.getBrightness(LightLayer.SKY, at) - level.getSkyDarken();
		return Mth.clamp(0.16F + 0.84F * Math.max(sky, level.getBrightness(LightLayer.BLOCK, at)) / 15F, 0.16F, 1);
	}

	/** Two unit vectors perpendicular to {@code n}. */
	static Vec3[] basis(Vec3 n) {
		Vec3 a = n.cross(Math.abs(n.y) < 0.95 ? new Vec3(0, 1, 0) : new Vec3(1, 0, 0)).normalize();
		return new Vec3[]{a, n.cross(a).normalize()};
	}

	// ------------------------------------------------------------------ billboard
	public static final class Sprite extends Element {
		double x, y, z;
		float vx, vy, vz, drag = 1, gravity, wobble;
		float s0 = 1, s1 = 1, rot, spin, stretch, additive = 1, erode0, erode1, alpha = 1, fadeIn = 0.06F, fadeOut = 1;
		int cell, soft = 2, c0 = Vfx.WHITE, c1 = Vfx.WHITE;
		boolean collide;
		Vec3 gather;
		float gatherPull;

		Sprite(int cell, Vec3 p) {
			this.cell = cell;
			this.x = p.x;
			this.y = p.y;
			this.z = p.z;
			this.rot = Vfx.RANDOM.nextFloat() * Mth.TWO_PI;
		}

		public Sprite vel(Vec3 v) {
			this.vx = (float) v.x;
			this.vy = (float) v.y;
			this.vz = (float) v.z;
			return this;
		}

		public Sprite life(float ticks) {
			this.life = ticks;
			return this;
		}

		public Sprite size(float from, float to) {
			this.s0 = from;
			this.s1 = to;
			return this;
		}

		public Sprite color(int from, int to) {
			this.c0 = from;
			this.c1 = to;
			return this;
		}

		public Sprite color(int c) {
			return this.color(c, c);
		}

		public Sprite alpha(float a) {
			this.alpha = a;
			return this;
		}

		public Sprite fade(float in, float outPower) {
			this.fadeIn = in;
			this.fadeOut = outPower;
			return this;
		}

		/** 1 = pure light, 0 = opaque matter */
		public Sprite glow(float additive) {
			this.additive = additive;
			return this;
		}

		public Sprite soft(int s) {
			this.soft = s;
			return this;
		}

		public Sprite erode(float from, float to) {
			this.erode0 = from;
			this.erode1 = to;
			return this;
		}

		public Sprite physics(float drag, float gravity) {
			this.drag = drag;
			this.gravity = gravity;
			return this;
		}

		public Sprite spin(float s) {
			this.spin = s;
			return this;
		}

		public Sprite rot(float r) {
			this.rot = r;
			return this;
		}

		/** Lengthen along the direction of travel by this many ticks of motion. */
		public Sprite stretch(float s) {
			this.stretch = s;
			return this;
		}

		public Sprite wobble(float w) {
			this.wobble = w;
			return this;
		}

		public Sprite collide() {
			this.collide = true;
			return this;
		}

		/** Spiral into a point. */
		public Sprite gather(Vec3 to, float pull) {
			this.gather = to;
			this.gatherPull = pull;
			return this;
		}

		@Override
		Vec3 center() {
			return new Vec3(this.x, this.y, this.z);
		}

		@Override
		void update(float dt) {
			float d = (float) Math.pow(this.drag, dt);
			this.vx *= d;
			this.vy = this.vy * d - this.gravity * dt;
			this.vz *= d;
			if (this.wobble > 0) {
				this.vx += (Vfx.RANDOM.nextFloat() - 0.5F) * this.wobble * dt;
				this.vy += (Vfx.RANDOM.nextFloat() - 0.5F) * this.wobble * dt;
				this.vz += (Vfx.RANDOM.nextFloat() - 0.5F) * this.wobble * dt;
			}
			if (this.gather != null) {
				float k = this.gatherPull * this.t() * dt;
				this.vx += (float) (this.gather.x - this.x) * k;
				this.vy += (float) (this.gather.y - this.y) * k;
				this.vz += (float) (this.gather.z - this.z) * k;
			}
			this.x += this.vx * dt;
			this.y += this.vy * dt;
			this.z += this.vz * dt;
			this.rot += this.spin * dt;
			if (this.collide) {
				Level level = Minecraft.getInstance().level;
				BlockPos at = BlockPos.containing(this.x, this.y, this.z);
				if (level != null && level.getBlockState(at).isCollisionShapeFullBlock(level, at)) {
					this.y -= this.vy * dt;
					this.vy *= -0.35F;
					this.vx *= 0.6F;
					this.vz *= 0.6F;
				}
			}
		}

		@Override
		void draw(Batch b) {
			float t = this.t(), s = Mth.lerp(easeOut(t), this.s0, this.s1) * 0.5F;
			float a = this.alpha * Math.min(1, t / Math.max(0.001F, this.fadeIn)) * (this.fadeOut == 0 ? 1 : (float) Math.pow(1 - t, this.fadeOut));
			b.style(this.cell, this.additive, this.soft, Mth.lerp(t, this.erode0, this.erode1)).color(mix(this.c0, this.c1, t), a);
			float rx, ry, rz, ux, uy, uz;
			if (this.stretch > 0) {
				float speed = Mth.sqrt(this.vx * this.vx + this.vy * this.vy + this.vz * this.vz);
				if (speed < 1e-4F) return;
				float half = Math.max(s, speed * this.stretch * 0.5F);
				rx = this.vx / speed;
				ry = this.vy / speed;
				rz = this.vz / speed;
				float ex = (float) (this.x - b.cx), ey = (float) (this.y - b.cy), ez = (float) (this.z - b.cz);
				ux = ry * ez - rz * ey;
				uy = rz * ex - rx * ez;
				uz = rx * ey - ry * ex;
				float l = Mth.sqrt(ux * ux + uy * uy + uz * uz);
				if (l < 1e-4F) return;
				ux *= s / l;
				uy *= s / l;
				uz *= s / l;
				rx *= half;
				ry *= half;
				rz *= half;
			} else {
				float c = Mth.cos(this.rot) * s, n = Mth.sin(this.rot) * s;
				rx = b.right.x * c + b.up.x * n;
				ry = b.right.y * c + b.up.y * n;
				rz = b.right.z * c + b.up.z * n;
				ux = b.up.x * c - b.right.x * n;
				uy = b.up.y * c - b.right.y * n;
				uz = b.up.z * c - b.right.z * n;
			}
			b.v(this.x - rx - ux, this.y - ry - uy, this.z - rz - uz, 0, 0.999F);
			b.v(this.x + rx - ux, this.y + ry - uy, this.z + rz - uz, 0.999F, 0.999F);
			b.v(this.x + rx + ux, this.y + ry + uy, this.z + rz + uz, 0.999F, 0);
			b.v(this.x - rx + ux, this.y - ry + uy, this.z - rz + uz, 0, 0);
		}
	}

	public static Sprite sprite(int cell, Vec3 p) {
		return Vfx.add(new Sprite(cell, p));
	}

	/** Lit, opaque-ish, dissolving. */
	public static Sprite smoke(Vec3 p, int color) {
		float l = ambient(p);
		int c = mix(0, color, l);
		return sprite(Vfx.SMOKE + Vfx.RANDOM.nextInt(4), p).glow(0).color(c, mix(c, 0, 0.15F)).erode(0, 0.75F).fade(0.08F, 0.35F).soft(6).spin((Vfx.RANDOM.nextFloat() - 0.5F) * 0.12F).physics(0.88F, -0.004F);
	}

	// ----------------------------------------------------------------- flat rings
	/** An expanding annulus facing {@code n}. */
	public static final class Ring extends Element {
		final Vec3 c, u, v, n;
		final float r0, r1, width;
		final int color;
		float alpha = 1, additive = 1, travel;
		int soft = 3;

		Ring(Vec3 c, Vec3 n, float r0, float r1, float width, float life, int color) {
			this.c = c;
			this.n = n;
			Vec3[] b = basis(n);
			this.u = b[0];
			this.v = b[1];
			this.r0 = r0;
			this.r1 = r1;
			this.width = width;
			this.life = life;
			this.color = color;
		}

		public Ring alpha(float a) {
			this.alpha = a;
			return this;
		}

		public Ring glow(float g) {
			this.additive = g;
			return this;
		}

		/** Drift along the normal over its life. */
		public Ring travel(float blocks) {
			this.travel = blocks;
			return this;
		}

		@Override
		Vec3 center() {
			return this.c;
		}

		@Override
		void draw(Batch b) {
			float t = this.t(), e = easeOut(t);
			float r = Mth.lerp(e, this.r0, this.r1), w = this.width * (0.35F + 0.65F * (1 - t));
			Vec3 o = this.c.add(this.n.scale(this.travel * e));
			int seg = Mth.clamp((int) (r * 5), 28, 84);
			float a = this.alpha * (1 - t) * (1 - t);
			b.style(Vfx.WIND, this.additive, this.soft, 0);
			for (int i = 0; i < seg; i++) {
				strip(b, o, i, seg, Math.max(0, r - w), r, 0, a, 0.0F);
				strip(b, o, i, seg, r, r + w * 0.22F, a, 0, 0.5F);
			}
		}

		private void strip(Batch b, Vec3 o, int i, int seg, float ra, float rb, float aa, float ab, float vv) {
			float t0 = Mth.TWO_PI * i / seg, t1 = Mth.TWO_PI * (i + 1) / seg;
			float c0 = Mth.cos(t0), s0 = Mth.sin(t0), c1 = Mth.cos(t1), s1 = Mth.sin(t1);
			b.style(Vfx.SOLID, this.additive, this.soft, 0);
			b.color(this.color, aa);
			this.p(b, o, c0, s0, ra);
			this.p(b, o, c1, s1, ra);
			b.color(this.color, ab);
			this.p(b, o, c1, s1, rb);
			this.p(b, o, c0, s0, rb);
		}

		private void p(Batch b, Vec3 o, float cos, float sin, float r) {
			b.v(o.x + (this.u.x * cos + this.v.x * sin) * r, o.y + (this.u.y * cos + this.v.y * sin) * r, o.z + (this.u.z * cos + this.v.z * sin) * r, 0.5F, 0.5F);
		}
	}

	public static Ring ring(Vec3 c, Vec3 n, float r0, float r1, float width, float life, int color) {
		return Vfx.add(new Ring(c, n, r0, r1, width, life, color));
	}

	// ----------------------------------------------------------------- surfaces of revolution
	/**
	 * A tube around an axis whose radius follows a profile. Lit at grazing angles, so it reads as a skin of
	 * compressed air or light rather than a solid. Vapour cones, pillars, wind tunnels and spheres are all this.
	 */
	public static final class Tube extends Element {
		public interface Profile {
			/** @param s 0..1 along the axis, @param t 0..1 through life */
			float radius(float s, float t);
		}

		Supplier<Vec3> origin;
		final Vec3 axis, u, v;
		final float length;
		final Profile profile;
		final int color;
		float alpha = 1, additive = 1, scroll, tile = 1, grow = 1, rim = 2, core;
		int cell = Vfx.WIND, soft = 4, sides = 22, rows = 10;
		float taper = 0.18F;

		Tube(Supplier<Vec3> origin, Vec3 axis, float length, Profile profile, float life, int color) {
			this.origin = origin;
			this.axis = axis;
			Vec3[] b = basis(axis);
			this.u = b[0];
			this.v = b[1];
			this.length = length;
			this.profile = profile;
			this.life = life;
			this.color = color;
		}

		public Tube alpha(float a) {
			this.alpha = a;
			return this;
		}

		public Tube glow(float g) {
			this.additive = g;
			return this;
		}

		public Tube texture(int cell, float tile, float scroll) {
			this.cell = cell;
			this.tile = tile;
			this.scroll = scroll;
			return this;
		}

		/** Exponent of the grazing-angle glow; {@code core} adds light where it is seen face on. */
		public Tube rim(float power, float core) {
			this.rim = power;
			this.core = core;
			return this;
		}

		/** Fraction of life spent shooting out to full length. */
		public Tube grow(float fraction) {
			this.grow = fraction;
			return this;
		}

		public Tube taper(float ends) {
			this.taper = ends;
			return this;
		}

		public Tube detail(int sides, int rows) {
			this.sides = sides;
			this.rows = rows;
			return this;
		}

		@Override
		Vec3 center() {
			return this.origin.get().add(this.axis.scale(this.length * 0.5));
		}

		@Override
		void draw(Batch b) {
			float t = this.t();
			float reach = this.grow <= 0 ? 1 : Mth.clamp(t / this.grow, 0.02F, 1);
			float fade = this.alpha * Math.min(1, t * 12) * (1 - t) * (1 - t * 0.4F);
			Vec3 o = this.origin.get();
			b.style(this.cell, this.additive, this.soft, 0);
			float[][] px = new float[2][(this.sides + 1) * 4];
			for (int j = 0; j <= this.rows; j++) {
				float s = (float) j / this.rows * reach;
				float r = this.profile.radius(s, t);
				float slope = (this.profile.radius(Math.min(1, s + 0.02F), t) - this.profile.radius(Math.max(0, s - 0.02F), t)) / Math.max(0.001F, 0.04F * this.length);
				float ends = this.taper <= 0 ? 1 : Mth.clamp(s / this.taper, 0, 1) * Mth.clamp((reach - s) / this.taper, 0, 1);
				float[] row = px[j & 1];
				double ax = o.x + this.axis.x * this.length * s, ay = o.y + this.axis.y * this.length * s, az = o.z + this.axis.z * this.length * s;
				for (int i = 0; i <= this.sides; i++) {
					float th = Mth.TWO_PI * i / this.sides, c = Mth.cos(th), n = Mth.sin(th);
					double dx = this.u.x * c + this.v.x * n, dy = this.u.y * c + this.v.y * n, dz = this.u.z * c + this.v.z * n;
					double x = ax + dx * r, y = ay + dy * r, z = az + dz * r;
					double nx = dx - this.axis.x * slope, ny = dy - this.axis.y * slope, nz = dz - this.axis.z * slope;
					double nl = Math.sqrt(nx * nx + ny * ny + nz * nz);
					double ex = x - b.cx, ey = y - b.cy, ez = z - b.cz, el = Math.sqrt(ex * ex + ey * ey + ez * ez) + 1e-6;
					float facing = (float) Math.abs((nx * ex + ny * ey + nz * ez) / (nl * el));
					row[i * 4] = (float) (x - b.cx);
					row[i * 4 + 1] = (float) (y - b.cy);
					row[i * 4 + 2] = (float) (z - b.cz);
					row[i * 4 + 3] = fade * ends * ((float) Math.pow(1 - facing, this.rim) + this.core * facing);
				}
				if (j == 0) continue;
				float[] prev = px[j - 1 & 1];
				float v0 = (float) (j - 1) / this.rows * reach, v1 = s;
				// the wind texture runs along u, so u follows the axis
				float ua = v0 * this.tile - this.scroll * this.age, ub = v1 * this.tile - this.scroll * this.age;
				float base = Mth.floor(ua);
				ua -= base;
				ub -= base;
				if (ub > 0.999F && ua < 0.5F) ub = 0.999F;
				else if (ub > 0.999F) {
					ua = 0;
					ub = Math.max(0.05F, ub - 1);
				}
				for (int i = 0; i < this.sides; i++) {
					float va = (float) (i % 11) / 11, vb = va + 1 / 11F - 0.002F;
					this.corner(b, prev, i, ua, va);
					this.corner(b, prev, i + 1, ua, vb);
					this.corner(b, row, i + 1, ub, vb);
					this.corner(b, row, i, ub, va);
				}
			}
		}

		private void corner(Batch b, float[] p, int i, float u, float v) {
			b.color(this.color, p[i * 4 + 3]);
			b.v(p[i * 4] + b.cx, p[i * 4 + 1] + b.cy, p[i * 4 + 2] + b.cz, u, v);
		}
	}

	public static Tube tube(Vec3 from, Vec3 axis, float length, Tube.Profile profile, float life, int color) {
		return Vfx.add(new Tube(() -> from, axis, length, profile, life, color));
	}

	public static Tube tube(Supplier<Vec3> from, Vec3 axis, float length, Tube.Profile profile, float life, int color) {
		return Vfx.add(new Tube(from, axis, length, profile, life, color));
	}

	/** Thin glowing sphere growing from r0 to r1. */
	public static Tube shell(Vec3 c, float r0, float r1, float life, int color) {
		float full = Math.max(r0, r1);
		return tube(c.subtract(0, full, 0), new Vec3(0, 1, 0), full * 2, (s, t) -> {
			float r = Mth.lerp(easeOut(t), r0, r1), y = (s * 2 - 1) * full;
			return Mth.sqrt(Math.max(0, r * r - y * y));
		}, life, color).texture(Vfx.SOLID, 1, 0).grow(0).taper(0).detail(26, 26).rim(2.6F, 0.05F);
	}

	/** Sonic-boom skirt of condensation, opening back along {@code -dir}. */
	public static Tube vapour(Vec3 at, Vec3 dir, float r, float life) {
		return tube(at.subtract(dir.scale(r * 0.9)), dir, r * 0.9F, (s, t) -> r * (0.25F + 0.75F * easeOut(t)) * Mth.sqrt(Math.max(0, 1 - s * 0.92F)), life, 0xEAF6FF)
			.texture(Vfx.WIND, 1, 0.05F).grow(0).taper(0.12F).rim(1.1F, 0.25F).glow(0.55F);
	}

	// ----------------------------------------------------------------- lightning
	public static final class Bolt extends Element {
		final Supplier<Vec3> a, b;
		final float width, jag;
		final int color;
		Vec3[] pts;
		float next;

		Bolt(Supplier<Vec3> a, Supplier<Vec3> b, float width, float jag, float life, int color) {
			this.a = a;
			this.b = b;
			this.width = width;
			this.jag = jag;
			this.life = life;
			this.color = color;
		}

		@Override
		Vec3 center() {
			return this.a.get().lerp(this.b.get(), 0.5);
		}

		@Override
		void draw(Batch out) {
			Vec3 from = this.a.get(), to = this.b.get();
			int n = Mth.clamp((int) (from.distanceTo(to) * 2.2), 5, 26);
			if (this.pts == null || this.age >= this.next) {
				this.next = this.age + 1.4F;
				this.pts = new Vec3[n + 1];
				for (int i = 0; i <= n; i++) {
					float env = Mth.sin(Mth.PI * i / n) * this.jag;
					this.pts[i] = new Vec3(Vfx.RANDOM.nextGaussian() * env, Vfx.RANDOM.nextGaussian() * env, Vfx.RANDOM.nextGaussian() * env);
				}
			}
			float a = (1 - this.t()) * (0.6F + 0.4F * Vfx.RANDOM.nextFloat());
			int m = this.pts.length - 1;
			for (int pass = 0; pass < 2; pass++) {
				float w = this.width * (pass == 0 ? 5 : 1);
				out.style(pass == 0 ? Vfx.GLOW : Vfx.SOLID, 1, 0, 0).color(pass == 0 ? this.color : Vfx.WHITE, a * (pass == 0 ? 0.55F : 1));
				for (int i = 0; i < m; i++) segment(out, from.lerp(to, (double) i / m).add(this.pts[i]), from.lerp(to, (double) (i + 1) / m).add(this.pts[i + 1]), w, w, pass == 0);
			}
		}
	}

	/** Camera-facing strip between two points. */
	static void segment(Batch out, Vec3 p, Vec3 q, float w0, float w1, boolean glowCell) {
		Vec3 d = q.subtract(p);
		Vec3 side = d.cross(new Vec3(p.x - out.cx, p.y - out.cy, p.z - out.cz));
		double l = side.length();
		if (l < 1e-6) return;
		Vec3 s0 = side.scale(w0 * 0.5 / l), s1 = side.scale(w1 * 0.5 / l);
		float mid = 0.5F;
		out.v(p.x - s0.x, p.y - s0.y, p.z - s0.z, mid, 0.002F);
		out.v(q.x - s1.x, q.y - s1.y, q.z - s1.z, mid, 0.002F);
		out.v(q.x + s1.x, q.y + s1.y, q.z + s1.z, mid, 0.998F);
		out.v(p.x + s0.x, p.y + s0.y, p.z + s0.z, mid, 0.998F);
	}

	public static Bolt bolt(Vec3 a, Vec3 b, float width, float jag, float life, int color) {
		return Vfx.add(new Bolt(() -> a, () -> b, width, jag, life, color));
	}

	public static Bolt bolt(Supplier<Vec3> a, Supplier<Vec3> b, float width, float jag, float life, int color) {
		return Vfx.add(new Bolt(a, b, width, jag, life, color));
	}

	// ----------------------------------------------------------------- straight beams
	/** A line of light: wide coloured haze with a white-hot core, thinning as it dies. */
	public static final class Beam extends Element {
		final Vec3 a, b;
		final float width;
		final int color;
		float alpha = 1, draw = 0.12F;

		Beam(Vec3 a, Vec3 b, float width, float life, int color) {
			this.a = a;
			this.b = b;
			this.width = width;
			this.life = life;
			this.color = color;
		}

		public Beam alpha(float a) {
			this.alpha = a;
			return this;
		}

		/** Fraction of life it takes to cross the distance. */
		public Beam draw(float f) {
			this.draw = f;
			return this;
		}

		@Override
		Vec3 center() {
			return this.a.lerp(this.b, 0.5);
		}

		@Override
		void draw(Batch out) {
			float t = this.t(), k = this.draw <= 0 ? 1 : easeOut(t / this.draw), w = this.width * (1 - t) * (1 - t);
			Vec3 end = this.a.lerp(this.b, k);
			int n = 10;
			for (int pass = 0; pass < 3; pass++) {
				float pw = w * new float[]{7, 2.4F, 0.8F}[pass];
				out.style(Vfx.GLOW, 1, pass == 0 ? 3 : 0, 0).color(pass == 2 ? Vfx.WHITE : this.color, this.alpha * (1 - t) * new float[]{0.35F, 0.8F, 1}[pass]);
				for (int i = 0; i < n; i++) {
					float s0 = (float) i / n, s1 = (float) (i + 1) / n;
					segment(out, this.a.lerp(end, s0), this.a.lerp(end, s1), pw * end(s0), pw * end(s1), true);
				}
			}
		}

		private static float end(float s) {
			return Mth.sqrt(Math.min(1, Math.min(s, 1 - s) * 6 + 0.02F));
		}
	}

	public static Beam beam(Vec3 a, Vec3 b, float width, float life, int color) {
		return Vfx.add(new Beam(a, b, width, life, color));
	}

	// ----------------------------------------------------------------- ground decals
	private static final Identifier CRACKS = FullStop.id("textures/vfx/cracks.png"), CRACKS_GLOW = FullStop.id("textures/vfx/cracks_glow.png");
	private static final Identifier WIDE = FullStop.id("textures/vfx/cracks_wide.png"), WIDE_GLOW = FullStop.id("textures/vfx/cracks_wide_glow.png");

	/** Fractures painted over whatever the ground looks like right now, including a crater that is still forming. */
	public static final class Cracks extends Element {
		private record Tile(double x, double y, double z) {
		}

		final Vec3 c;
		final float r;
		final boolean glowing;
		final float cos, sin;
		List<Tile> tiles = new ArrayList<>();
		float rebuild = -1;

		Cracks(Vec3 c, float r, float life, boolean glowing, float angle) {
			this.c = c;
			this.r = r;
			this.life = life;
			this.glowing = glowing;
			this.cos = Mth.cos(angle) / (2 * r);
			this.sin = Mth.sin(angle) / (2 * r);
		}

		@Override
		Vec3 center() {
			return this.c.subtract(0, 0.5, 0);
		}

		@Override
		Identifier texture() {
			if (this.r > 9) return this.glowing ? WIDE_GLOW : WIDE;
			return this.glowing ? CRACKS_GLOW : CRACKS;
		}

		private void scan() {
			Level level = Minecraft.getInstance().level;
			this.tiles = new ArrayList<>();
			if (level == null) return;
			int n = Mth.ceil(this.r);
			BlockPos.MutableBlockPos p = new BlockPos.MutableBlockPos();
			for (int dx = -n; dx <= n; dx++) {
				for (int dz = -n; dz <= n; dz++) {
					if (dx * dx + dz * dz > n * n) continue;
					p.set(Mth.floor(this.c.x) + dx, Mth.floor(this.c.y) + 4, Mth.floor(this.c.z) + dz);
					for (int k = 0; k < 14; k++, p.move(0, -1, 0)) {
						BlockState s = level.getBlockState(p);
						if (s.isAir() || !s.isCollisionShapeFullBlock(level, p)) continue;
						if (k > 0) this.tiles.add(new Tile(p.getX(), p.getY() + 1.012, p.getZ()));
						break;
					}
				}
			}
		}

		@Override
		void draw(Batch b) {
			if (this.age >= this.rebuild) {
				this.scan();
				this.rebuild = this.age + (this.age < 24 ? 3 : 20);
			}
			float t = this.t(), a = this.glowing ? (1 - t) * (0.85F + 0.15F * Mth.sin(this.age * 0.9F)) : Math.min(1, (1 - t) * 3);
			float open = easeOut(this.age / 6);
			b.style(Vfx.WHOLE, this.glowing ? 1 : 0, 0, this.glowing ? t * 0.6F : 0).color(this.glowing ? Vfx.TEAL : Vfx.WHITE, a);
			for (Tile q : this.tiles) {
				double dx = q.x + 0.5 - this.c.x, dz = q.z + 0.5 - this.c.z;
				if (dx * dx + dz * dz > this.r * this.r * open * open) continue;
				this.p(b, q.x, q.y, q.z);
				this.p(b, q.x, q.y, q.z + 1);
				this.p(b, q.x + 1, q.y, q.z + 1);
				this.p(b, q.x + 1, q.y, q.z);
			}
		}

		private void p(Batch b, double x, double y, double z) {
			float dx = (float) (x - this.c.x), dz = (float) (z - this.c.z);
			b.v(x, y, z, 0.5F + dx * this.cos - dz * this.sin, 0.5F + dx * this.sin + dz * this.cos);
		}
	}

	public static void cracks(Vec3 c, float r, float life) {
		float angle = Vfx.RANDOM.nextFloat() * Mth.TWO_PI;
		Vfx.add(new Cracks(c, r, life, false, angle));
		Vfx.add(new Cracks(c, r, Math.min(life, 70), true, angle));
	}
}
