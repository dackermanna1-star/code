package dev.crumplezone.client;

import dev.crumplezone.Sounds;
import dev.crumplezone.client.render.Bits;
import dev.crumplezone.client.render.SkidMarks;
import dev.crumplezone.net.CarEvent;
import dev.crumplezone.net.CarStatus;
import dev.crumplezone.physics.Lattice;
import dev.crumplezone.vehicle.Fragile;
import dev.crumplezone.vehicle.VehicleSpec;
import dev.crumplezone.world.BlockPhysics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.BlockParticleOption;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.block.RenderShape;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;

/** Smoke, sparks, dust, rubber and noise. */
public final class CarEffects {
	private static final int RUBBER = 0x141414;
	private final ClientCar car;
	private final RandomSource random = RandomSource.create();
	private final Vec3[] lastPatch = new Vec3[CarStatus.WHEELS];
	private final Vec3[] lastAcross = new Vec3[CarStatus.WHEELS];
	private final float[] lastAlpha = new float[CarStatus.WHEELS];
	private float drip;

	CarEffects(ClientCar car) {
		this.car = car;
	}

	private float r() {
		return random.nextFloat() * 2 - 1;
	}

	private ClientLevel level() {
		return (ClientLevel) car.entity.level();
	}

	private Vec3 jitter(double k) {
		return new Vec3(r() * k, r() * k, r() * k);
	}

	private void play(SoundEvent s, CarEvent e, float volume, float pitch) {
		play(s, new Vec3(e.x(), e.y(), e.z()), volume, pitch);
	}

	private void play(SoundEvent s, Vec3 at, float volume, float pitch) {
		if (volume < 0.02f) {
			return;
		}
		float slow = 0.5f + 0.5f * car.status().pace;
		level().playLocalSound(at.x, at.y, at.z, s, SoundSource.NEUTRAL, volume, pitch * slow * (0.94f + 0.12f * random.nextFloat()), false);
	}

	private boolean inside() {
		LocalPlayer me = Minecraft.getInstance().player;
		return me != null && me.getVehicle() == car.entity;
	}

	public void event(CarEvent e) {
		Vec3 at = new Vec3(e.x(), e.y(), e.z());
		Vec3 v = car.velocity;
		float s = e.strength();
		switch (e.kind()) {
			case IMPACT -> {
				float big = Mth.clamp(s / 60, 0, 1);
				if (s > 25) {
					play(Sounds.CRASH_BIG, e, 0.5f + 0.5f * big, 1.12f - 0.25f * Mth.clamp(s / 250, 0, 1));
				}
				if (s > 4) {
					play(Sounds.CRASH_MEDIUM, e, Mth.clamp(s / 30, 0.2f, 1), 1.1f - 0.2f * big);
				} else {
					play(Sounds.CRASH_SMALL, e, Mth.clamp(s / 3, 0.05f, 0.8f), 1.1f);
				}
				int n = (int) Math.min(46, s * 0.9f);
				for (int i = 0; i < n; i++) {
					Bits.spark(at.add(jitter(0.15)), v.scale(random.nextFloat() * 0.5).add(jitter(2.5 + 4.5 * big)).add(0, 2 + 2 * big, 0));
				}
				int chips = (int) Math.min(26, s * 0.4f);
				for (int i = 0; i < chips; i++) {
					Bits.shard(at.add(jitter(0.25)), v.scale(random.nextFloat() * 0.6).add(jitter(2.2 + 2 * big)).add(0, 1.8, 0), random.nextInt(3) == 0 ? 0x30302F : car.entity.color, 0.035f + 0.03f * random.nextFloat());
				}
				for (int i = 0; i < Math.min(9, s * 0.12f); i++) {
					Bits.puff(at.add(jitter(0.3)), v.scale(0.25).add(jitter(1.4)), 0xA8A49C, 0.25f, 1.1f + big, 0.30f, 26 + random.nextInt(20), 0.4f);
				}
			}
			case SCRAPE -> {
				car.sounds.scrape(Mth.clamp(s / 60, 0.08f, 1));
				int n = Math.min(10, 1 + (int) (s * 0.16f));
				for (int i = 0; i < n; i++) {
					Bits.spark(at.add(jitter(0.06)), v.scale(0.35 + 0.6 * random.nextFloat()).add(jitter(1.3)).add(0, 0.8 + random.nextFloat() * 1.6, 0));
				}
			}
			case GLASS -> {
				int state = e.arg() & 3;
				boolean lamp = e.arg() >> 2 >= Fragile.HEAD_LEFT;
				if (state == 0) {
					return;
				}
				play(Sounds.GLASS, e, state == 2 ? lamp ? 0.6f : 1 : 0.3f, lamp ? 1.3f : state == 2 ? 1 : 1.35f);
				int n = state == 2 ? lamp ? 14 : 70 : 6;
				for (int i = 0; i < n; i++) {
					double spread = lamp ? 0.12 : 0.45;
					Bits.shard(at.add(r() * spread, r() * 0.25, r() * spread), v.scale(0.7 + 0.35 * random.nextFloat()).add(jitter(1.8)).add(0, 0.8, 0), lamp && random.nextBoolean() && e.arg() >> 2 >= Fragile.TAIL_LEFT ? 0xD02018 : 0xD4ECEA, 0.018f + 0.022f * random.nextFloat());
				}
			}
			case BURST -> {
				play(Sounds.BURST, e, 1, 1);
				for (int i = 0; i < 12; i++) {
					Bits.puff(at.add(jitter(0.1)), jitter(2.5), 0x8C8880, 0.15f, 0.8f, 0.4f, 16 + random.nextInt(12), 0.3f);
				}
				for (int i = 0; i < 12; i++) {
					Bits.shard(at, v.scale(0.4).add(jitter(3.5)).add(0, 2, 0), RUBBER, 0.05f);
				}
			}
			case TEAR -> {
				play(Sounds.TEAR, e, Mth.clamp(0.5f + s, 0, 1), 1);
				for (int i = 0; i < 12; i++) {
					Bits.spark(at.add(jitter(0.3)), v.scale(0.5).add(jitter(3)).add(0, 1.5, 0));
				}
			}
			case BACKFIRE -> {
				play(Sounds.BACKFIRE, e, 0.8f, 1);
				Vec3 back = car.entity.toWorld(0, 0, -1).subtract(car.entity.toWorld(0, 0, 0));
				for (int i = 0; i < 4; i++) {
					Bits.flame(at, v.add(back.scale(2.5 + 2 * random.nextFloat())).add(jitter(0.4)), 0.13f, 4 + random.nextInt(4));
				}
			}
			case EXPLODE -> {
				play(SoundEvents.GENERIC_EXPLODE.value(), e, 1, 0.8f);
				play(Sounds.CRASH_BIG, e, 1, 0.7f);
				for (int i = 0; i < 70; i++) {
					Bits.flame(at.add(jitter(0.8)), v.scale(0.4).add(jitter(6)).add(0, 4 * random.nextFloat() + 1, 0), 0.9f + 0.7f * random.nextFloat(), 14 + random.nextInt(22));
				}
				for (int i = 0; i < 40; i++) {
					Bits.puff(at.add(jitter(1)), v.scale(0.3).add(jitter(4)).add(0, 3 + 3 * random.nextFloat(), 0), 0x181614, 0.9f, 3.6f, 0.8f, 70 + random.nextInt(60), 1.0f);
				}
				for (int i = 0; i < 80; i++) {
					Bits.spark(at, jitter(12).add(0, 7, 0));
				}
				LocalPlayer me = Minecraft.getInstance().player;
				if (me != null) {
					CarCamera.shake((float) Mth.clamp(1.4 - me.position().distanceTo(at) / 25, 0, 1));
				}
			}
			case SPLASH -> {
				play(SoundEvents.PLAYER_SPLASH_HIGH_SPEED, e, Mth.clamp(s, 0.2f, 1), 0.8f);
				for (int i = 0; i < 40 * Math.min(1, s); i++) {
					Vec3 d = v.scale(0.3).add(jitter(3)).add(0, 3 + 3 * s, 0).scale(0.05);
					level().addParticle(ParticleTypes.SPLASH, at.x + r(), at.y + 0.2, at.z + r(), d.x, d.y, d.z);
				}
			}
			case LATCH -> play((e.arg() & 1) != 0 ? Sounds.DOOR_OPEN : Sounds.DOOR_CLOSE, e, 0.8f, 1);
			case START -> play(Sounds.STARTER, e, 0.8f, s > 0 ? 1 : 0.8f);
			case STOP -> play(Sounds.SHUTDOWN, e, 0.6f, 1);
			case SHIFT -> play(Sounds.SHIFT, e, 0.25f, 1);
			case REPAIR -> {
				play(Sounds.RATCHET, e, 0.9f, 1);
				for (int i = 0; i < 16; i++) {
					Bits.spark(at.add(jitter(0.8)), jitter(2).add(0, 2, 0));
				}
				car.dirt = 0;
			}
			case SPRAY -> {
				play(Sounds.SPRAY, e, 0.8f, 1);
				for (int i = 0; i < 22; i++) {
					Bits.puff(at.add(jitter(0.5)), jitter(0.8), e.arg(), 0.1f, 0.7f, 0.55f, 14 + random.nextInt(14), 0.1f);
				}
				car.dirt = 0;
			}
			case THUMP -> play(Sounds.THUMP, e, Mth.clamp(s, 0.1f, 1), 1);
		}
	}

	public void tick() {
		CarStatus s = car.status();
		VehicleSpec spec = car.model.spec();
		if (inside()) {
			Bits.pace = s.pace;
			if (s.g > 6) {
				CarCamera.shake(Mth.clamp((s.g - 6) / 70, 0, 0.8f));
			}
		}
		double near = Minecraft.getInstance().gameRenderer.getMainCamera().position().distanceTo(car.entity.position());
		if (near > 96) {
			return;
		}
		if (!car.debris()) {
			engine(s, spec);
		} else if (s.burnt > 0.3f && s.fire > 0.05f && random.nextInt(3) == 0) {
			Bits.puff(car.entity.position().add(jitter(0.3)), new Vec3(0, 0.6, 0), 0x222222, 0.2f, 0.9f, 0.4f, 40, 0.6f);
		}
		tyres(s);
		if (level().isRainingAt(car.entity.blockPosition().above(2)) || car.entity.isInWater()) {
			car.dirt = Math.max(0, car.dirt - 0.004f);
		}
	}

	private void engine(CarStatus s, VehicleSpec spec) {
		double ez = spec.engineZ;
		double hy = spec.belt.at(ez) - 0.05;
		Vec3 v = car.velocity;
		if (s.running && s.pace > 0.3f) {
			// Cold air shows the exhaust; so does a heavy right foot.
			float amount = 0.10f + 0.5f * s.load;
			if (random.nextFloat() < amount && car.velocity.length() < 12) {
				Vec3 at = car.entity.toWorld(spec.halfWidth * 0.55, 0.3, spec.zRear - 0.08);
				Vec3 back = car.entity.toWorld(spec.halfWidth * 0.55, 0.3, spec.zRear - 1.3).subtract(at);
				boolean diesel = spec.engineVoice >= 4;
				Bits.puff(at, v.scale(0.4).add(back).add(jitter(0.15)), diesel && s.load > 0.6f ? 0x2A2826 : 0x9A9A9C, 0.06f, 0.45f, diesel && s.load > 0.6f ? 0.5f : 0.13f, 18 + random.nextInt(14), 0.35f);
			}
		}
		if ((s.temperature > 116 || s.coolant < 0.6f && s.temperature > 85) && s.fire < 0.4f) {
			float amount = Mth.clamp((s.temperature - 80) / 45, 0.2f, 1);
			if (random.nextFloat() < amount) {
				Bits.puff(car.entity.toWorld(r() * spec.halfWidth * 0.5, hy, ez + 0.4 * r()), v.scale(0.35).add(jitter(0.3)).add(0, 1.1, 0), 0xEDEFF0, 0.18f, 1.2f, 0.34f * amount, 34 + random.nextInt(24), 0.8f);
			}
		}
		if (s.health < 0.45f && (s.running || s.health < 0.12f && s.temperature > 60) && s.fire < 0.4f && random.nextFloat() < 0.85f - s.health) {
			Bits.puff(car.entity.toWorld(r() * spec.halfWidth * 0.5, hy, ez + 0.4 * r()), v.scale(0.35).add(jitter(0.25)).add(0, 1.0, 0), 0x4A4744, 0.18f, 1.3f, 0.42f, 40 + random.nextInt(26), 0.8f);
		}
		if (s.fire > 0.02f) {
			int n = 1 + (int) (s.fire * 5);
			for (int i = 0; i < n; i++) {
				boolean cabin = s.fire > 0.7f && random.nextBoolean();
				Vec3 at = cabin ? car.entity.toWorld(r() * spec.halfWidth * 0.7, 0.8 + 0.4 * random.nextFloat(), r() * 1.6) : car.entity.toWorld(r() * spec.halfWidth * 0.6, hy, ez + 0.5 * r());
				Bits.flame(at, v.scale(0.3).add(jitter(0.4)).add(0, 1.2, 0), 0.20f + 0.35f * s.fire, 9 + random.nextInt(10));
			}
			if (random.nextFloat() < 0.35f + 0.6f * s.fire) {
				Bits.puff(car.entity.toWorld(r() * spec.halfWidth * 0.5, hy + 0.5, ez + 0.4 * r()), v.scale(0.3).add(jitter(0.3)).add(0, 2.2, 0), 0x1C1A19, 0.35f, 2.2f, 0.55f, 60 + random.nextInt(50), 1.2f);
			}
			if (random.nextInt(18) == 0) {
				play(SoundEvents.FIRE_AMBIENT, car.entity.position(), 0.7f, 0.9f);
			}
		} else if (s.burnt > 0.5f && random.nextInt(3) == 0) {
			Bits.puff(car.entity.toWorld(r() * spec.halfWidth * 0.6, 0.9, r() * 1.8), new Vec3(0, 0.9, 0), 0x2B2A29, 0.25f, 1.6f, 0.30f, 70 + random.nextInt(40), 0.9f);
		}
		if (s.fuelLeak > 0.05f && s.burnt < 0.5f) {
			drip += s.fuelLeak * 0.8f;
			while (drip > 1) {
				drip--;
				Bits.shard(car.entity.toWorld(r() * 0.3, 0.3, spec.rearAxle * 0.7), v.scale(0.8), 0x4A3B18, 0.02f);
			}
		}
	}

	private void tyres(CarStatus s) {
		Lattice l = car.lattice;
		double[] p = car.pose();
		boolean raining = level().isRaining();
		for (int w = 0; w < l.wheels.length; w++) {
			if (!s.wheel(w, CarStatus.PRESENT) || !s.wheel(w, CarStatus.GROUNDED) || !car.nodeOn[l.wheels[w].hub]) {
				lastPatch[w] = null;
				continue;
			}
			Vec3 hub = car.node(l.wheels[w].hub);
			double r = l.wheels[w].radius;
			Vec3 patch = hub.subtract(0, r - 0.012, 0);
			int surface = s.surface[w];
			boolean paved = surface <= 1 || surface == 8 || surface == 10;
			boolean loose = surface >= 2 && surface <= 6;
			float slide = s.slide[w];
			float press = s.press[w];
			float hard = Mth.clamp(press / 3500, 0, 1.4f);
			boolean flat = s.wheel(w, CarStatus.FLAT);
			double rolling = Math.abs(car.wheels[w * 6 + 4]) * r;
			// --- marks ---
			float alpha = paved ? Mth.clamp((slide - 2.2f) / 6, 0, 1) * hard * (raining ? 0.25f : 0.75f) : loose ? Mth.clamp((slide - 1) / 5, 0, 1) * 0.45f + (surface == 6 || surface == 4 ? 0.30f : 0) : 0;
			if (flat && paved && rolling > 1) {
				alpha = Math.max(alpha, 0.25f);
			}
			Vec3 last = lastPatch[w];
			Vec3 step = last == null ? Vec3.ZERO : patch.subtract(last);
			if (step.lengthSqr() > 0.02) {
				Vec3 across = new Vec3(step.z, 0, -step.x).normalize().scale(l.wheels[w].width * 0.42);
				if ((alpha > 0.03f || lastAlpha[w] > 0.03f) && step.lengthSqr() < 25 && Math.abs(step.y) < 0.6) {
					float slope = (float) (step.y / Math.sqrt(step.lengthSqr()));
					double y = ground(patch);
					double y0 = ground(last);
					if (!Double.isNaN(y) && !Double.isNaN(y0) && Math.abs(slope) < 0.6f) {
						SkidMarks.add(new Vec3(last.x, y0, last.z), new Vec3(patch.x, y, patch.z), lastAcross[w] == null ? across : lastAcross[w], across, lastAlpha[w], alpha,
								paved ? RUBBER : surface == 6 ? 0x8E98A6 : 0x2A2018, level().getGameTime());
					}
				}
				lastPatch[w] = patch;
				lastAcross[w] = across;
				lastAlpha[w] = alpha;
			} else if (last == null) {
				lastPatch[w] = patch;
				lastAcross[w] = null;
				lastAlpha[w] = 0;
			}
			// --- airborne ---
			if (paved && slide > 3.5f && !raining) {
				float amount = Mth.clamp((slide - 3.5f) / 9, 0, 1) * hard;
				if (random.nextFloat() < amount * 1.4f) {
					Bits.puff(patch.add(r() * 0.12, 0.2, r() * 0.12), car.velocity.scale(0.18).add(jitter(0.5)).add(0, 0.5, 0), 0xD6D8DA, 0.22f, 0.9f + 0.7f * amount, 0.16f + 0.26f * amount, 26 + random.nextInt(28), 0.45f);
				}
			} else if (loose) {
				float amount = Mth.clamp(slide / 7 + (float) car.velocity.length() / 55, 0, 1) * hard;
				BlockState b = level().getBlockState(BlockPos.containing(patch.x, patch.y - 0.2, patch.z));
				if (random.nextFloat() < amount && b.getRenderShape() != RenderShape.INVISIBLE) {
					double fling = Math.min(9, rolling * 0.32 + slide * 0.3) * 0.05;
					Vec3 back = new Vec3(-p[9], 0, -p[11]).scale(Math.signum(car.wheels[w * 6 + 4]));
					level().addParticle(new BlockParticleOption(ParticleTypes.BLOCK, b), patch.x + r() * 0.1, patch.y + 0.08, patch.z + r() * 0.1, back.x * fling * 14, 1.5 + random.nextFloat() * 2, back.z * fling * 14);
				}
				if (!raining && surface != 6 && random.nextFloat() < amount * 0.8f) {
					int rgb = surface == 4 ? 0xCDBE92 : surface == 5 ? 0x8E8781 : b.getMapColor(level(), BlockPos.containing(patch)).col == 0 ? 0x8A7355 : 0x8F7A5C;
					Bits.puff(patch.add(r() * 0.15, 0.2, r() * 0.15), car.velocity.scale(0.22).add(jitter(0.5)).add(0, 0.4, 0), rgb, 0.25f, 1.0f + 0.8f * amount, 0.26f * amount + 0.05f, 30 + random.nextInt(26), 0.25f);
				}
				car.dirt = Math.min(1, car.dirt + 0.00035f * (float) Math.min(20, rolling) * hard * (raining ? 2.2f : 1));
			}
			if (flat && paved && rolling > 3 && random.nextInt(3) == 0) {
				Bits.spark(patch, car.velocity.scale(0.4).add(jitter(0.8)).add(0, 0.8, 0));
			}
			if (raining && rolling > 6 && level().isRainingAt(BlockPos.containing(patch).above()) && random.nextFloat() < rolling / 40) {
				Bits.puff(patch.add(0, 0.1, 0), car.velocity.scale(0.45).add(jitter(0.6)).add(0, 1.2, 0), 0xB9C4CC, 0.12f, 0.8f, 0.16f, 12 + random.nextInt(10), -0.1f);
			}
		}
	}

	/** Height of the road under a contact patch, a hair above it so that marks do not fight with it. */
	private double ground(Vec3 at) {
		for (int k = 0; k < 2; k++) {
			BlockPos p = BlockPos.containing(at.x, at.y + 0.1 - k, at.z);
			var shape = level().getBlockState(p).getCollisionShape(level(), p);
			if (!shape.isEmpty()) {
				double y = p.getY() + shape.max(net.minecraft.core.Direction.Axis.Y);
				// On ramps the wheel rides above the steps; follow the wheel there.
				return Math.abs(y - at.y) < 0.13 ? y + 0.006 : at.y + 0.01;
			}
		}
		return Double.NaN;
	}

	/** Index into the shared surface table, for the sounds. */
	static String surfaceName(int i) {
		return BlockPhysics.SURFACES[Mth.clamp(i, 0, BlockPhysics.SURFACES.length - 1)].name;
	}
}
