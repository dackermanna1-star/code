package dev.crumplezone.client;

import java.util.ArrayList;
import java.util.List;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import dev.crumplezone.config.Config;
import dev.crumplezone.mesh.Mesh;
import dev.crumplezone.net.CarEvent;
import dev.crumplezone.net.CarStatus;
import dev.crumplezone.physics.Surface;
import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.BlockParticleOption;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.tags.FluidTags;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;

/** Smoke, sparks, fire, flying glass and tyre marks. Runs per frame rather than per tick, so slow motion stays smooth. */
final class Effects {
	private static final float[][] PUFF = {cell(0, 0, 128, 128), cell(128, 0, 128, 128), cell(256, 0, 128, 128), cell(384, 0, 128, 128)};
	private static final float[][] FLAME = {cell(0, 128, 128, 128), cell(128, 128, 128, 128), cell(256, 128, 128, 128), cell(384, 128, 128, 128)};
	static final float[] GLOW = cell(512, 0, 128, 128);
	static final float[] FLARE = cell(640, 0, 128, 128);
	private static final float[] SPARK = cell(768, 0, 128, 32);
	private static final float[][] SHARD = {cell(768, 32, 64, 64), cell(832, 32, 64, 64)};
	private static final float[] DROP = cell(896, 32, 64, 64);
	static final float[] SHADOW = cell(512, 128, 128, 256);
	private static final float[] RUBBER = cell(640, 128, 64, 256);
	private static final float[] RUT = cell(704, 128, 64, 256);
	private static final int FULL_BRIGHT = 0xf000f0;
	private static final int MOST = 2600;
	private static final int MARKS = 5000;
	private static final float MARK_LIFE = 90;

	private static final RandomSource RANDOM = RandomSource.create();
	private static final List<Particle> PARTICLES = new ArrayList<>();
	private static final Mark[] TRAIL = new Mark[MARKS];
	private static int nextMark;
	private static int relit;
	private static long lastFrame;
	private static float slow = 1;
	private static float clock;

	private static final class Particle {
		double x, y, z;
		float vx, vy, vz, size, grow, rot, turn, age, life, drag, gravity, alpha, fadeIn;
		int rgb, light;
		float[] cell;
		/** Drawn additively, unlit. */
		boolean glowing;
		/** Stretched along its motion. */
		boolean streak;
		/** Bounces off the ground. */
		boolean solid;
		/** Rises and wanders like something hot. */
		boolean smoke;
		double distance;
	}

	/** One stretch of tyre mark. */
	private static final class Mark {
		double x, y, z;
		/** Corners relative to the origin. */
		final float[] c = new float[12];
		float alphaA, alphaB, born;
		int light;
		boolean rut;
	}

	private Effects() {
	}

	private static float[] cell(int x, int y, int w, int h) {
		return new float[] {(x + 0.5f) / 1024, (y + 0.5f) / 512, (x + w - 0.5f) / 1024, (y + h - 0.5f) / 512};
	}

	static void clear() {
		PARTICLES.clear();
		java.util.Arrays.fill(TRAIL, null);
	}

	// ---- Making particles -----------------------------------------------------------------------------------------

	private static Particle add(Vec3 at, Vec3 velocity, float scatter, float[] cell, float size, float life) {
		if (PARTICLES.size() >= MOST) {
			PARTICLES.set(RANDOM.nextInt(MOST), PARTICLES.getLast());
			PARTICLES.removeLast();
		}

		Particle p = new Particle();
		p.x = at.x;
		p.y = at.y;
		p.z = at.z;
		p.vx = (float) velocity.x + spread(scatter);
		p.vy = (float) velocity.y + spread(scatter);
		p.vz = (float) velocity.z + spread(scatter);
		p.cell = cell;
		p.size = size;
		p.life = life * (0.75f + RANDOM.nextFloat() * 0.5f);
		p.rot = RANDOM.nextFloat() * Mth.TWO_PI;
		p.alpha = 1;
		p.rgb = 0xffffff;
		p.light = light(p.x, p.y, p.z);
		PARTICLES.add(p);
		return p;
	}

	private static float spread(float amount) {
		return (RANDOM.nextFloat() + RANDOM.nextFloat() - 1) * amount;
	}

	private static int light(double x, double y, double z) {
		ClientLevel level = Minecraft.getInstance().level;
		BlockPos pos = BlockPos.containing(x, y, z);
		int light = LevelRenderer.getLightColor(level, pos);
		return light == 0 ? LevelRenderer.getLightColor(level, pos.above()) : light;
	}

	private static Particle puff(Vec3 at, Vec3 velocity, float scatter, float size, float grow, float life, int rgb, float alpha) {
		Particle p = add(at, velocity, scatter, PUFF[RANDOM.nextInt(4)], size * (0.8f + RANDOM.nextFloat() * 0.4f), life);
		p.grow = grow;
		p.rgb = rgb;
		p.alpha = alpha;
		p.drag = 1.6f;
		p.smoke = true;
		p.turn = spread(1.2f);
		p.fadeIn = 0.08f;
		return p;
	}

	private static void sparks(Vec3 at, Vec3 velocity, int count, float speed) {
		for (int i = 0; i < count; i++) {
			Particle p = add(at, velocity, speed, SPARK, 0.018f + RANDOM.nextFloat() * 0.014f, 0.55f);
			p.vy += speed * 0.35f * RANDOM.nextFloat();
			p.glowing = true;
			p.streak = true;
			p.solid = true;
			p.gravity = 11;
			p.drag = 0.5f;
			p.light = FULL_BRIGHT;
			p.rgb = RANDOM.nextInt(4) == 0 ? 0xffffff : 0xffc878;
		}
	}

	private static void flame(Vec3 at, Vec3 velocity, float size, float life) {
		Particle p = add(at, velocity, 0.35f, FLAME[RANDOM.nextInt(4)], size * (0.7f + RANDOM.nextFloat() * 0.6f), life);
		p.rot = spread(0.35f);
		p.vy += 1.1f;
		p.grow = size * 0.5f;
		p.drag = 0.8f;
		p.glowing = true;
		p.light = FULL_BRIGHT;
		p.alpha = 0.85f;
		p.fadeIn = 0.1f;
	}

	/** Glass crumbs from a pane that has just given way. */
	static void shatter(ClientCar car, int pane) {
		Mesh m = car.meshes.body.mesh;
		Vec3 v = car.velocity();
		List<Integer> quads = new ArrayList<>();

		for (int q = 0; q < m.quadCount; q++) {
			if (car.pane[q] == pane) {
				quads.add(q);
			}
		}

		if (quads.isEmpty() || !Config.client().effects) {
			return;
		}

		for (int i = 0; i < 70; i++) {
			int q = quads.get(RANDOM.nextInt(quads.size()));
			Vec3 at = car.vertex(m.quads[q * 4 + RANDOM.nextInt(4)]).lerp(car.vertex(m.quads[q * 4 + RANDOM.nextInt(4)]), RANDOM.nextFloat());

			if (Double.isNaN(at.x)) {
				continue;
			}

			Particle p = add(at, v.scale(0.8), 2.4f, SHARD[RANDOM.nextInt(2)], 0.012f + RANDOM.nextFloat() * 0.022f, 2.6f);
			p.gravity = 9.8f;
			p.drag = 0.2f;
			p.solid = true;
			p.turn = spread(24);
			p.rgb = 0xcfe6e4;
			p.alpha = 0.8f;
		}
	}

	// ---- What cars give off ---------------------------------------------------------------------------------------

	/** Reacts to something the server says happened. */
	static void show(ClientCar car, CarEvent e) {
		if (!Config.client().effects || Minecraft.getInstance().level == null) {
			return;
		}

		Vec3 at = new Vec3(e.x(), e.y(), e.z());
		Vec3 v = car.velocity();
		Surface surface = Surface.byId(e.surface());
		int hard = surface.kind == 0 && surface != Surface.SOFT && surface != Surface.WOOD ? 1 : 0;

		switch (e.kind()) {
			case IMPACT -> {
				float s = Math.min(1, e.strength() / 9000);

				if (s < 0.02f) {
					return;
				}

				sparks(at, v.scale(0.35), (int) (s * 46 * hard), 2 + s * 6);

				if (s > 0.08f) {
					for (int i = 0; i < 2 + s * 9; i++) {
						puff(at, v.scale(0.15), 1.1f, 0.16f + s * 0.3f, 0.7f, 0.9f, 0xb4aca2, 0.32f);
					}

					for (int i = 0; i < s * 26; i++) {
						Particle p = add(at, v.scale(0.4), 2 + s * 4, SHARD[RANDOM.nextInt(2)], 0.012f + RANDOM.nextFloat() * 0.03f, 3);
						p.vy += 1.5f * RANDOM.nextFloat();
						p.gravity = 9.8f;
						p.solid = true;
						p.turn = spread(20);
						p.rgb = RANDOM.nextInt(3) == 0 ? 0x2a2a2c : car.entity.paint();
					}

					kickUp(at, v, (int) (s * 16));
				}
			}
			case SCRAPE -> {
				float s = Math.min(1, e.strength() / 1600);
				sparks(at, v.scale(0.55), (int) (s * 14 * hard) + (hard > 0 && RANDOM.nextFloat() < s * 3 ? 1 : 0), 1.2f + s * 2.6f);

				if (surface.kind > 0 && RANDOM.nextFloat() < s) {
					puff(at, v.scale(0.2), 0.6f, 0.2f, 0.8f, 1.1f, dust(at), 0.35f);
				}
			}
			case BURST -> {
				for (int i = 0; i < 9; i++) {
					puff(at, v.scale(0.4), 2, 0.12f, 1.1f, 0.6f, 0xd8d8d8, 0.5f);
				}
			}
			case TEAR -> sparks(at, v.scale(0.5), Math.min(24, (int) e.strength() * 2), 4);
			case EXPLOSION -> explode(at, v);
		}
	}

	private static void explode(Vec3 at, Vec3 v) {
		for (int i = 0; i < 46; i++) {
			flame(at.add(spread(1.4f), spread(0.8f) + 0.4, spread(1.8f)), v.scale(0.5).add(spread(5), RANDOM.nextFloat() * 5, spread(5)), 1.3f, 0.75f);
		}

		for (int i = 0; i < 40; i++) {
			Particle p = puff(at.add(spread(1.4f), 0.4 + spread(0.8f), spread(1.8f)), v.scale(0.4).add(0, 2.5, 0), 4.5f, 1.0f, 1.5f, 4.2f, 0x1c1a19, 0.85f);
			p.gravity = -1.4f;
		}

		sparks(at, v.add(0, 4, 0), 120, 12);
		Particle flash = add(at.add(0, 0.6, 0), v, 0, GLOW, 7, 0.22f);
		flash.glowing = true;
		flash.rgb = 0xffd890;
		flash.light = FULL_BRIGHT;
	}

	/** Bits of whatever the ground there is made of. */
	private static void kickUp(Vec3 at, Vec3 v, int count) {
		ClientLevel level = Minecraft.getInstance().level;
		BlockState state = level.getBlockState(BlockPos.containing(at.x, at.y - 0.25, at.z));

		if (state.isAir() || !state.getFluidState().isEmpty()) {
			return;
		}

		for (int i = 0; i < count; i++) {
			level.addParticle(new BlockParticleOption(ParticleTypes.BLOCK, state), at.x + spread(0.3f), at.y + 0.1, at.z + spread(0.3f), v.x * 0.03 + spread(0.2f), 0.15 + RANDOM.nextFloat() * 0.2,
					v.z * 0.03 + spread(0.2f));
		}
	}

	/** Colour of the dust the ground gives off. */
	private static int dust(Vec3 at) {
		ClientLevel level = Minecraft.getInstance().level;
		BlockPos pos = BlockPos.containing(at.x, at.y - 0.3, at.z);
		int c = level.getBlockState(pos).getMapColor(level, pos).col;
		// Towards a dry, pale brown; nothing kicks up bright green dust.
		int r = (int) ((c >> 16 & 255) * 0.45 + 0x9a * 0.55);
		int g = (int) ((c >> 8 & 255) * 0.40 + 0x84 * 0.60);
		int b = (int) ((c & 255) * 0.45 + 0x68 * 0.55);
		return r << 16 | g << 8 | b;
	}

	/** Continuous effects of a car, once per client tick. */
	static void tick(ClientCar car) {
		slow = car.timeScale;

		if (car.shown == null || Minecraft.getInstance().level == null) {
			return;
		}

		Minecraft mc = Minecraft.getInstance();
		Vec3 cam = mc.gameRenderer.getMainCamera().position();

		if (cam.distanceToSqr(car.shown.x, car.shown.y, car.shown.z) > 110 * 110) {
			return;
		}

		CarStatus s = car.status;
		Vec3 v = car.velocity();
		float step = car.timeScale;

		for (int i = 0; i < 4; i++) {
			tyre(car, i, v, step);
		}

		if (!Config.client().effects) {
			return;
		}

		engine(car, s, v, step);
		water(car, s, v, step);
	}

	private static int due(ClientCar car, int channel, float amount) {
		car.emission[channel] = Math.min(12, car.emission[channel] + amount);
		int n = (int) car.emission[channel];
		car.emission[channel] -= n;
		return n;
	}

	private static void tyre(ClientCar car, int i, Vec3 v, float step) {
		CarStatus s = car.status;
		float drop = s.drop[i];

		if (drop <= 0.02f || s.detached[i]) {
			car.lastContact[i] = null;
			return;
		}

		Vec3 at = new Vec3(car.shown.x + car.hub[i][0], car.shown.y + car.hub[i][1] - drop, car.shown.z + car.hub[i][2]);
		Surface surface = s.surface(i);
		float slip = s.slip[i];
		float load = Math.min(1, s.load[i] * 3.2f);
		double speed = Math.sqrt(v.x * v.x + v.z * v.z);
		boolean loose = surface.kind == 1 || surface.kind == 2;
		float mark = loose ? Math.min(0.75f, 0.32f + slip * 0.5f) * load : surface.kind == 0 ? Mth.clamp((slip - 0.32f) * 1.7f, 0, 0.85f) * load : 0;

		if (surface == Surface.METAL || surface == Surface.SOFT) {
			mark = 0;
		}

		if (Config.client().skidMarks) {
			leaveMark(car, i, at, mark, loose);
		}

		if (!Config.client().effects) {
			return;
		}

		float spinSpeed = (float) Math.max(speed, Math.abs(s.omega[i]) * car.model.wheels[i].radius);

		if (surface.kind == 0 && !s.flat[i]) {
			float burn = Mth.clamp((slip - 0.42f) * 1.9f, 0, 1) * load * Mth.clamp(spinSpeed / 7, 0, 1);
			boolean wet = Minecraft.getInstance().level.isRainingAt(BlockPos.containing(at).above());

			for (int n = due(car, i, burn * 2.6f * step); n > 0; n--) {
				if (wet) {
					puff(at.add(0, 0.1, 0), v.scale(0.4), 0.9f, 0.2f, 1.0f, 0.7f, 0xcfd8de, 0.30f);
				} else {
					puff(at.add(spread(0.12f), 0.08, spread(0.12f)), v.scale(0.32), 0.7f, 0.24f, 1.15f, 2.4f, 0xe6e6e8, 0.18f + burn * 0.34f);
				}
			}
		} else if (loose) {
			float thrown = Mth.clamp(spinSpeed / 16, 0, 1) * (0.25f + slip) * load;

			for (int n = due(car, i, thrown * 1.8f * step); n > 0; n--) {
				int rgb = surface.kind == 2 ? 0xf2f6fa : dust(at);
				puff(at.add(0, 0.08, 0), v.scale(0.25), 0.8f, 0.24f, 1.1f, surface.kind == 2 ? 1.1f : 2.1f, rgb, 0.14f + slip * 0.30f);
			}

			if (slip > 0.35f && RANDOM.nextFloat() < slip * load * step) {
				Vec3 back = new Vec3(-car.shown.axes[6], 0.35, -car.shown.axes[8]).scale(Math.signum(s.omega[i]) * Math.min(8, spinSpeed * 0.5));
				kickUp(at, v.scale(0.3).add(back.scale(6)), 2);
			}
		}

		if (s.flat[i] && surface.kind == 0 && speed > 3) {
			// Down to the rim.
			sparks(at, v.scale(0.4), due(car, i, (float) Math.min(4, speed * 0.2) * step), 1.6f);
		}
	}

	private static void leaveMark(ClientCar car, int i, Vec3 at, float alpha, boolean loose) {
		Vec3 before = car.lastContact[i];
		float alphaBefore = car.lastMark[i];

		if (before == null || before.distanceToSqr(at) > 9) {
			car.lastContact[i] = at;
			car.lastMark[i] = 0;
			car.lastEdge[i] = null;
			return;
		}

		double dx = at.x - before.x;
		double dz = at.z - before.z;
		double l = Math.sqrt(dx * dx + dz * dz);

		if (l < 0.22) {
			return;
		}

		car.lastContact[i] = at;
		car.lastMark[i] = alpha;

		if (alpha < 0.04f && alphaBefore < 0.04f) {
			car.lastEdge[i] = null;
			return;
		}

		double half = car.model.wheels[i].width * 0.46;
		// A tyre going sideways leaves a mark as wide as its footprint is long.
		float[] a = car.axle[i];
		double across = Math.abs(a[0] * dz - a[2] * dx) / l;
		half = half * across + 0.09 * (1 - across);
		double nx = dz / l * half;
		double nz = -dx / l * half;
		ClientLevel level = Minecraft.getInstance().level;
		Mark m = new Mark();
		m.x = at.x;
		m.y = at.y;
		m.z = at.z;
		float[] edge = {(float) nx, 0, (float) nz, (float) -nx, 0, (float) -nz};

		for (int k = 0; k < 6; k += 3) {
			double top = Ground.below(level, at.x + edge[k], at.y + 0.2, at.z + edge[k + 2], 1);
			edge[k + 1] = (float) (Math.abs(top - at.y) < 0.2 ? top - at.y + 0.006 : 0.006);
		}

		Vec3 lastAt = car.lastEdgeAt[i];
		float[] lastEdge = car.lastEdge[i];
		car.lastEdge[i] = edge;
		car.lastEdgeAt[i] = at;

		if (lastEdge == null) {
			lastEdge = new float[] {(float) nx, 0.006f, (float) nz, (float) -nx, 0.006f, (float) -nz};
			lastAt = before;
		}

		float ox = (float) (lastAt.x - at.x);
		float oy = (float) (lastAt.y - at.y);
		float oz = (float) (lastAt.z - at.z);
		float[] c = m.c;
		c[0] = lastEdge[0] + ox;
		c[1] = lastEdge[1] + oy;
		c[2] = lastEdge[2] + oz;
		c[3] = lastEdge[3] + ox;
		c[4] = lastEdge[4] + oy;
		c[5] = lastEdge[5] + oz;
		c[6] = edge[3];
		c[7] = edge[4];
		c[8] = edge[5];
		c[9] = edge[0];
		c[10] = edge[1];
		c[11] = edge[2];

		// Marks do not drape over kerbs.
		if (Math.abs(c[1] - c[10]) > 0.3f) {
			return;
		}

		m.alphaA = alphaBefore;
		m.alphaB = alpha;
		m.born = clock;
		m.rut = loose;
		m.light = light(at.x, at.y + 0.1, at.z);
		TRAIL[nextMark] = m;
		nextMark = (nextMark + 1) % MARKS;
	}

	private static void engine(ClientCar car, CarStatus s, Vec3 v, float step) {
		double engineZ = car.model.spec.midEngine ? car.model.spec.back() + 1.1 : car.model.spec.front() - 0.75;
		Vec3 bay = car.point(spread(0.35f), 0.92, engineZ + spread(0.35f));
		Vec3 left = car.point(car.meshes.exhaust[0], car.meshes.exhaust[1], car.meshes.exhaust[2]);
		Vec3 right = car.point(-car.meshes.exhaust[0], car.meshes.exhaust[1], car.meshes.exhaust[2]);
		Vec3 back = new Vec3(-car.shown.axes[6], -car.shown.axes[7], -car.shown.axes[8]);

		if (s.is(CarStatus.RUNNING)) {
			float slowly = Mth.clamp(1 - Math.abs(s.speed) / 9, 0, 1);

			for (int n = due(car, 4, (0.10f + s.throttle * 0.5f) * slowly * step); n > 0; n--) {
				puff(RANDOM.nextBoolean() ? left : right, v.add(back.scale(0.8 + s.throttle * 1.4)), 0.15f, 0.06f, 0.45f, 1.0f, s.health < 0.6f ? 0x5a5a5e : 0xc6c8cc, 0.13f + s.throttle * 0.05f);
			}

			// Unburnt fuel popping in the pipe when a big engine is let off at speed.
			if (car.lastThrottle > 0.7f && s.throttle < 0.2f && s.rpm > car.model.spec.redline * 0.62 && car.model.spec.cylinders >= 8) {
				car.pops = 2 + RANDOM.nextInt(4);
			}

			if (car.pops > 0 && RANDOM.nextFloat() < 0.5f * step) {
				car.pops--;
				car.sounds.pop();

				for (Vec3 pipe : new Vec3[] {left, right}) {
					for (int k = 0; k < 3; k++) {
						Particle p = add(pipe.add(back.scale(0.08 * k)), v.add(back.scale(3)), 0.3f, GLOW, 0.17f - k * 0.03f, 0.09f);
						p.glowing = true;
						p.light = FULL_BRIGHT;
						p.rgb = k == 0 ? 0x9fc4ff : 0xff9c3c;
					}
				}
			}
		}

		car.lastThrottle = s.throttle;

		if (s.temperature > 112 && s.coolant < 0.97f) {
			for (int n = due(car, 5, Math.min(2.2f, (s.temperature - 108) * 0.06f) * step); n > 0; n--) {
				Particle p = puff(bay, v.scale(0.5).add(0, 1.4, 0), 0.5f, 0.2f, 0.9f, 1.7f, 0xf4f6f8, 0.30f);
				p.gravity = -0.6f;
			}
		}

		if (s.health < 0.45f && s.fire == 0 && (s.is(CarStatus.RUNNING) || s.temperature > 60)) {
			for (int n = due(car, 6, (0.5f - s.health) * 1.6f * step); n > 0; n--) {
				Particle p = puff(bay, v.scale(0.5).add(0, 0.9, 0), 0.4f, 0.24f, 0.8f, 2.4f, 0x3c3a3a, 0.42f);
				p.gravity = -0.5f;
			}
		}

		if (s.fire > 0.01f) {
			boolean wreck = s.is(CarStatus.BURNT);
			double lo = wreck ? car.model.spec.back() + 0.5 : engineZ - 0.4 - s.fire * 1.1;
			double hi = wreck ? car.model.spec.front() - 0.5 : engineZ + 0.4;

			for (int n = due(car, 7, (0.5f + s.fire * 4.5f) * step); n > 0; n--) {
				Vec3 at = car.point(spread(0.7f), 0.65 + RANDOM.nextFloat() * 0.5, Mth.lerp(RANDOM.nextFloat(), lo, hi));
				flame(at, v.scale(0.6), 0.24f + s.fire * 0.55f, 0.55f);
			}

			for (int n = due(car, 8, (0.4f + s.fire * 1.9f) * step); n > 0; n--) {
				Vec3 at = car.point(spread(0.5f), 1.2, Mth.lerp(RANDOM.nextFloat(), lo, hi));
				Particle p = puff(at, v.scale(0.4).add(0, 1.6, 0), 0.5f, 0.45f + s.fire * 0.4f, 1.0f, 4.5f, 0x191716, 0.62f);
				p.gravity = -0.9f;
			}
		}
	}

	private static void water(ClientCar car, CarStatus s, Vec3 v, float step) {
		ClientLevel level = Minecraft.getInstance().level;
		double speed = v.length();

		for (int i = 0; i < 4; i++) {
			Vec3 at = new Vec3(car.shown.x + car.hub[i][0], car.shown.y + car.hub[i][1], car.shown.z + car.hub[i][2]);
			BlockPos pos = BlockPos.containing(at);
			var fluid = level.getFluidState(pos);

			if (!fluid.is(FluidTags.WATER)) {
				car.wasWet[i] = false;
				continue;
			}

			double top = pos.getY() + fluid.getHeight(level, pos);

			while (level.getFluidState(pos.above()).is(FluidTags.WATER)) {
				pos = pos.above();
				top = pos.getY() + 0.9;
			}

			if (top - at.y > 1.6) {
				if (RANDOM.nextInt(3) == 0) {
					level.addParticle(ParticleTypes.BUBBLE, at.x + spread(0.5f), at.y + 0.3, at.z + spread(0.5f), 0, 0.2, 0);
				}

				car.wasWet[i] = true;
				continue;
			}

			boolean plunge = !car.wasWet[i] && speed > 3;
			car.wasWet[i] = true;
			float amount = plunge ? (float) Math.min(26, speed * 2) : (float) Math.min(5, speed * 0.35) * step;

			for (int n = plunge ? (int) amount : due(car, 9 + i, amount); n > 0; n--) {
				Vec3 from = new Vec3(at.x + spread(0.4f), top, at.z + spread(0.4f));

				if (RANDOM.nextInt(3) == 0) {
					puff(from, v.scale(0.35).add(0, speed * 0.12, 0), 0.8f + (float) speed * 0.05f, 0.22f, 1.0f, 0.8f, 0xe6f0f4, 0.38f);
				} else {
					Particle p = add(from, v.scale(0.4).add(0, 1 + speed * 0.22, 0), 0.8f + (float) speed * 0.13f, DROP, 0.02f + RANDOM.nextFloat() * 0.035f, 1.1f);
					p.gravity = 9.8f;
					p.rgb = 0xd6e8f0;
					p.alpha = 0.7f;
				}
			}
		}
	}

	// ---- Every frame ----------------------------------------------------------------------------------------------

	private static void advance() {
		long now = System.nanoTime();
		Minecraft mc = Minecraft.getInstance();
		float dt = lastFrame == 0 || mc.isPaused() ? 0 : Math.min(0.1f, (now - lastFrame) / 1e9f) * slow;
		lastFrame = now;
		clock += dt;
		ClientLevel level = mc.level;
		BlockPos.MutableBlockPos pos = new BlockPos.MutableBlockPos();

		for (int i = PARTICLES.size() - 1; i >= 0; i--) {
			Particle p = PARTICLES.get(i);
			p.age += dt;

			if (p.age >= p.life) {
				PARTICLES.set(i, PARTICLES.getLast());
				PARTICLES.removeLast();
				continue;
			}

			float drag = 1 / (1 + p.drag * dt);
			p.vx *= drag;
			p.vy = p.vy * drag - p.gravity * dt;
			p.vz *= drag;

			if (p.smoke) {
				p.vy += 0.28f * dt;
				p.vx += Mth.sin(clock * 0.31f + (float) p.z * 0.2f) * 0.25f * dt;
				p.vz += Mth.cos(clock * 0.27f + (float) p.x * 0.2f) * 0.25f * dt;
			}

			double x = p.x + p.vx * dt;
			double y = p.y + p.vy * dt;
			double z = p.z + p.vz * dt;

			if ((p.solid || p.smoke) && p.vy < 0) {
				BlockState state = level.getBlockState(pos.set(Mth.floor(x), Mth.floor(y), Mth.floor(z)));

				if (!state.isAir() && state.isCollisionShapeFullBlock(level, pos)) {
					y = Math.min(p.y, Mth.floor(y) + 1.005);
					p.vy *= p.smoke ? 0 : -0.35f;
					p.vx *= p.smoke ? 1 : 0.6f;
					p.vz *= p.smoke ? 1 : 0.6f;
					p.turn *= 0.5f;

					if (Math.abs(p.vy) < 0.3f) {
						p.turn = 0;
					}
				}
			}

			p.x = x;
			p.y = y;
			p.z = z;
			p.size += p.grow * dt * (p.smoke ? 1 / (1 + p.age) : 1);
			p.rot += p.turn * dt;
		}
	}

	/** Tyre marks go down before anything see-through is drawn. */
	static void marks(PoseStack stack, SubmitNodeCollector collector) {
		if (nextMark == 0 && TRAIL[0] == null || Minecraft.getInstance().level == null) {
			return;
		}

		for (int i = 0; i < 40; i++) {
			relit = (relit + 1) % MARKS;
			Mark m = TRAIL[relit];

			if (m != null) {
				m.light = light(m.x, m.y + 0.1, m.z);

				// Gone along with the ground it was on.
				if (Ground.below(Minecraft.getInstance().level, m.x, m.y + 0.2, m.z, 1) < m.y - 0.3) {
					TRAIL[relit] = null;
				}
			}
		}

		Vec3 cam = Minecraft.getInstance().gameRenderer.getMainCamera().position();
		collector.order(1).submitCustomGeometry(stack, CarPipelines.DECAL, (pose, out) -> {
			for (int i = 0; i < MARKS; i++) {
				Mark m = TRAIL[i];

				if (m == null) {
					continue;
				}

				float age = clock - m.born;

				if (age > MARK_LIFE) {
					TRAIL[i] = null;
					continue;
				}

				float x = (float) (m.x - cam.x);
				float y = (float) (m.y - cam.y);
				float z = (float) (m.z - cam.z);

				if (x * x + z * z > 120 * 120) {
					continue;
				}

				float fade = Mth.clamp((MARK_LIFE - age) / 25, 0, 1);
				float[] cell = m.rut ? RUT : RUBBER;
				float[] c = m.c;
				int a = (int) (m.alphaA * fade * 255) << 24 | 0xffffff;
				int b = (int) (m.alphaB * fade * 255) << 24 | 0xffffff;
				float v0 = (i % 8) / 8f;
				float v1 = v0 + 1 / 8f;
				point(out, x + c[0], y + c[1], z + c[2], cell, 0, v0, a, m.light);
				point(out, x + c[3], y + c[4], z + c[5], cell, 1, v0, a, m.light);
				point(out, x + c[6], y + c[7], z + c[8], cell, 1, v1, b, m.light);
				point(out, x + c[9], y + c[10], z + c[11], cell, 0, v1, b, m.light);
			}
		});
	}

	/** Draws everything airborne, last of all in the world. */
	static void draw(MultiBufferSource.BufferSource buffers) {
		if (Minecraft.getInstance().level == null) {
			return;
		}

		advance();

		if (PARTICLES.isEmpty()) {
			return;
		}

		Camera camera = Minecraft.getInstance().gameRenderer.getMainCamera();
		Vec3 cam = camera.position();
		List<Particle> soft = new ArrayList<>();

		for (Particle p : PARTICLES) {
			if (!p.glowing) {
				p.distance = cam.distanceToSqr(p.x, p.y, p.z);
				soft.add(p);
			}
		}

		if (!soft.isEmpty()) {
			soft.sort((p, q) -> Double.compare(q.distance, p.distance));
			VertexConsumer out = buffers.getBuffer(CarPipelines.SMOKE);

			for (Particle p : soft) {
				draw(out, p, cam);
			}

			buffers.endBatch(CarPipelines.SMOKE);
		}

		if (soft.size() < PARTICLES.size()) {
			VertexConsumer out = buffers.getBuffer(CarPipelines.GLOW);

			for (Particle p : PARTICLES) {
				if (p.glowing) {
					draw(out, p, cam);
				}
			}

			buffers.endBatch(CarPipelines.GLOW);
		}
	}

	private static void draw(VertexConsumer out, Particle p, Vec3 cam) {
		float x = (float) (p.x - cam.x);
		float y = (float) (p.y - cam.y);
		float z = (float) (p.z - cam.z);
		float t = p.age / p.life;
		float alpha = p.alpha * (p.fadeIn > 0 ? Math.min(1, p.age / p.fadeIn) : 1) * (p.smoke ? (1 - t) * (1 - t) : Math.min(1, (1 - t) * 3));

		if (p.smoke) {
			// Thin out what would otherwise fill the whole screen.
			alpha *= Mth.clamp((Mth.sqrt(x * x + y * y + z * z) - 0.3f) / (p.size * 1.6f + 0.4f), 0, 1);
		}

		int colour = (int) (Mth.clamp(alpha, 0, 1) * 255) << 24 | p.rgb;

		if (!p.streak) {
			billboard(out, x, y, z, p.size, p.rot, p.cell, colour, p.light);
			return;
		}

		// Stretch along the motion, turning the flat side towards the camera.
		float speed = Mth.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz) + 1e-4f;
		float len = Mth.clamp(speed * 0.028f, 0.02f, 0.4f);
		float dx = p.vx / speed;
		float dy = p.vy / speed;
		float dz = p.vz / speed;
		float sx = dy * z - dz * y;
		float sy = dz * x - dx * z;
		float sz = dx * y - dy * x;
		float s = p.size / (Mth.sqrt(sx * sx + sy * sy + sz * sz) + 1e-5f);
		sx *= s;
		sy *= s;
		sz *= s;
		float bx = x - dx * len;
		float by = y - dy * len;
		float bz = z - dz * len;
		point(out, bx - sx, by - sy, bz - sz, p.cell, 0, 0, colour, p.light);
		point(out, bx + sx, by + sy, bz + sz, p.cell, 0, 1, colour, p.light);
		point(out, x + sx, y + sy, z + sz, p.cell, 1, 1, colour, p.light);
		point(out, x - sx, y - sy, z - sz, p.cell, 1, 0, colour, p.light);
	}

	// ---- Vertices -------------------------------------------------------------------------------------------------

	static void point(VertexConsumer out, float x, float y, float z, float[] cell, float u, float v, int argb, int light) {
		out.addVertex(x, y, z).setUv(Mth.lerp(Mth.clamp(u, 0, 1), cell[0], cell[2]), Mth.lerp(Mth.clamp(v, 0, 1), cell[1], cell[3])).setColor(argb).setLight(light);
	}

	/** A square facing the camera, at a position relative to it. */
	static void billboard(VertexConsumer out, float x, float y, float z, float half, float rot, float[] cell, int argb, int light) {
		Camera camera = Minecraft.getInstance().gameRenderer.getMainCamera();
		var left = camera.leftVector();
		var up = camera.upVector();
		float c = Mth.cos(rot) * half;
		float s = Mth.sin(rot) * half;
		float ax = -left.x() * c + up.x() * s;
		float ay = -left.y() * c + up.y() * s;
		float az = -left.z() * c + up.z() * s;
		float bx = up.x() * c + left.x() * s;
		float by = up.y() * c + left.y() * s;
		float bz = up.z() * c + left.z() * s;
		point(out, x - ax - bx, y - ay - by, z - az - bz, cell, 0, 1, argb, light);
		point(out, x + ax - bx, y + ay - by, z + az - bz, cell, 1, 1, argb, light);
		point(out, x + ax + bx, y + ay + by, z + az + bz, cell, 1, 0, argb, light);
		point(out, x - ax + bx, y - ay + by, z - az + bz, cell, 0, 0, argb, light);
	}
}
