package dev.crumplezone.client;

import dev.crumplezone.config.Config;
import dev.crumplezone.net.CarEvent;
import dev.crumplezone.net.CarStatus;
import dev.crumplezone.physics.Surface;
import dev.crumplezone.registry.ModSounds;
import net.minecraft.client.Minecraft;
import net.minecraft.client.resources.sounds.AbstractTickableSoundInstance;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.world.phys.Vec3;

/** Everything one car can be heard doing. */
final class CarSounds {
	/** Engine speeds that the three engine recordings were made at. */
	private static final float[] RECORDED = {1100, 2400, 5200};
	private static final RandomSource RANDOM = RandomSource.create();

	private final ClientCar car;
	private final Loop[] load = new Loop[3];
	private final Loop[] coast = new Loop[3];
	private Loop turbo, skid, roll, gravel, wind, scrape, horn, fire;
	private float scraping;
	private boolean wasRunning, wasBlinking;
	private float lastBoost;
	private int hush;

	/** A sound that runs for as long as it is loud enough to matter. */
	private final class Loop extends AbstractTickableSoundInstance {
		private float wantVolume, wantPitch = 1;
		private int silent;

		Loop(SoundEvent event) {
			super(event, SoundSource.PLAYERS, RandomSource.create());
			this.looping = true;
			this.delay = 0;
			this.volume = 0.001f;
			this.follow();
		}

		void set(float volume, float pitch) {
			this.wantVolume = volume;
			this.wantPitch = pitch;
		}

		private void follow() {
			Vec3 at = CarSounds.this.at();
			this.x = at.x;
			this.y = at.y;
			this.z = at.z;
		}

		@Override
		public boolean canStartSilent() {
			return true;
		}

		@Override
		public void tick() {
			this.follow();
			this.volume += (this.wantVolume - this.volume) * 0.45f;
			this.pitch = Mth.clamp(this.wantPitch, 0.5f, 2);
			this.silent = this.volume < 0.004f ? this.silent + 1 : 0;

			if (this.silent > 20 || CarSounds.this.car.entity.isRemoved()) {
				this.stop();
			}
		}

		boolean over() {
			return this.isStopped();
		}
	}

	CarSounds(ClientCar car) {
		this.car = car;
	}

	private Vec3 at() {
		return this.car.shown == null ? this.car.entity.position() : new Vec3(this.car.shown.x, this.car.shown.y, this.car.shown.z);
	}

	/** Starts, adjusts or leaves alone a loop, as its volume calls for. */
	private Loop run(Loop loop, SoundEvent event, float volume, float pitch) {
		volume *= Config.client().volume;

		if (loop == null || loop.over()) {
			if (volume < 0.01f) {
				return null;
			}

			loop = new Loop(event);
			loop.set(volume, pitch);
			Minecraft.getInstance().getSoundManager().play(loop);
			return loop;
		}

		loop.set(volume, pitch);
		return loop;
	}

	private void once(SoundEvent event, Vec3 at, float volume, float pitch) {
		Minecraft.getInstance().getSoundManager().play(new SimpleSoundInstance(event.location(), SoundSource.PLAYERS, volume * Config.client().volume, Mth.clamp(pitch, 0.5f, 2), RANDOM, false,
				0, SoundInstance.Attenuation.LINEAR, at.x, at.y, at.z, false));
	}

	/** Slow motion drags every recording down with it, as far as the sound engine allows. */
	private float slowed() {
		return this.car.timeScale >= 1 ? 1 : Mth.clamp((float) Math.pow(this.car.timeScale, 0.45), 0.5f, 1);
	}

	void tick() {
		Minecraft mc = Minecraft.getInstance();
		Vec3 ear = mc.gameRenderer.getMainCamera().position();
		Vec3 at = this.at();
		double distance = ear.distanceTo(at);

		if (distance > 110 || mc.level == null) {
			this.quiet();
			return;
		}

		CarStatus s = this.car.status;
		boolean inside = mc.player != null && mc.player.getVehicle() == this.car.entity && mc.options.getCameraType().isFirstPerson();
		float slowed = this.slowed();
		// Pitch rises on the way in and drops on the way out.
		Vec3 v = this.car.velocity();
		double closing = distance < 1 || mc.player != null && mc.player.getVehicle() == this.car.entity ? 0 : v.dot(ear.subtract(at)) / distance;
		float doppler = (float) (343 / (343 - Mth.clamp(closing, -80, 80)));
		float pitch = slowed * doppler;
		this.engine(s, inside, pitch);
		this.tyres(s, inside, pitch, (float) v.length());
		this.horn = this.run(this.horn, ModSounds.HORN, s.is(CarStatus.HORN) ? 1.5f : 0, doppler * slowed);
		this.fire = this.run(this.fire, ModSounds.FIRE, Math.min(1, s.fire * 1.6f), 1);
		this.scraping *= 0.72f;
		this.scrape = this.run(this.scrape, ModSounds.SCRAPE, Math.min(1.1f, this.scraping), (0.75f + Math.min(0.6f, Math.abs(s.speed) * 0.02f)) * pitch);
		boolean blinking = (s.is(CarStatus.LEFT) || s.is(CarStatus.RIGHT)) && this.car.blinkOn();

		if (blinking != this.wasBlinking && inside) {
			this.once(ModSounds.INDICATOR, at, 0.35f, blinking ? 1 : 0.86f);
		}

		this.wasBlinking = blinking;
		this.hush = Math.max(0, this.hush - 1);
	}

	private void engine(CarStatus s, boolean inside, float pitch) {
		boolean running = s.is(CarStatus.RUNNING);
		Vec3 at = this.at();

		if (running && !this.wasRunning && this.car.age > 5) {
			this.once(ModSounds.STARTER, at, 0.8f, 1);
		}

		this.wasRunning = running;
		SoundEvent[] on;
		SoundEvent[] off;
		int cylinders = this.car.model.spec.cylinders;

		if (cylinders >= 10) {
			on = ModSounds.V10;
			off = ModSounds.V10_OFF;
		} else if (cylinders >= 6) {
			on = ModSounds.V8;
			off = ModSounds.V8_OFF;
		} else {
			on = ModSounds.I4;
			off = ModSounds.I4_OFF;
		}

		float rpm = Math.max(300, this.car.status.rpm);
		float work = running ? 0.18f + 0.82f * Mth.clamp(s.throttle, 0, 1) : 0;
		float loud = (running ? 0.42f + 0.58f * Mth.clamp(rpm / (float) this.car.model.spec.redline, 0, 1) : 0) * (inside ? 0.75f : 1);
		float[] mix = {1 - smooth(1350, 1950, rpm), smooth(1350, 1950, rpm) * (1 - smooth(3100, 4200, rpm)), smooth(3100, 4200, rpm)};

		for (int i = 0; i < 3; i++) {
			// Equal power, so the cross-fades do not dip.
			float m = Mth.sqrt(mix[i]) * loud;
			this.load[i] = this.run(this.load[i], on[i], m * Mth.sqrt(work), rpm / RECORDED[i] * pitch);
			this.coast[i] = this.run(this.coast[i], off[i], m * Mth.sqrt(1 - work) * 0.7f, rpm / RECORDED[i] * pitch);
		}

		if (this.car.model.spec.turboBoost > 0) {
			this.turbo = this.run(this.turbo, ModSounds.TURBO, running ? s.boost * 0.22f : 0, (0.7f + s.boost * 0.8f) * pitch);

			if (this.lastBoost > 0.55f && s.throttle < 0.2f) {
				this.once(ModSounds.BLOW_OFF, at, 0.4f, 1);
				this.lastBoost = 0;
			} else {
				this.lastBoost = s.throttle > 0.4f ? s.boost : this.lastBoost * 0.8f;
			}
		}
	}

	private void tyres(CarStatus s, boolean inside, float pitch, float speed) {
		float squeal = 0;
		float loose = 0;
		float contact = 0;

		for (int i = 0; i < 4; i++) {
			if (s.drop[i] <= 0) {
				continue;
			}

			Surface surface = s.surface(i);
			float load = Math.min(1, s.load[i] * 3.2f);
			contact += load / 4;

			if (surface.kind == 0 && surface != Surface.SOFT) {
				squeal = Math.max(squeal, Mth.clamp((s.slip[i] - 0.38f) * 2.2f, 0, 1) * load);
			} else {
				loose += (0.35f + s.slip[i]) * load / 3;
			}
		}

		float moving = Mth.clamp(speed / 4, 0, 1);
		float wheelspin = Math.max(moving, Mth.clamp(Math.max(Math.abs(s.omega[0]), Math.abs(s.omega[2])) / 20, 0, 1));
		this.skid = this.run(this.skid, ModSounds.SKID, squeal * 0.85f * wheelspin, (0.86f + squeal * 0.2f) * pitch);
		this.gravel = this.run(this.gravel, ModSounds.GRAVEL, Math.min(1, loose) * Mth.clamp(speed / 14, 0, 1) * 0.8f, (0.75f + Math.min(0.5f, speed / 60)) * pitch);
		this.roll = this.run(this.roll, ModSounds.ROLL, contact * Mth.clamp(speed / 34, 0, 1) * (inside ? 0.8f : 0.5f), (0.6f + Math.min(0.9f, speed / 45)) * pitch);
		this.wind = this.run(this.wind, ModSounds.WIND, Mth.clamp((speed - 9) / 45, 0, 1) * (inside ? 0.75f : 0.35f), (0.65f + Math.min(0.8f, speed / 70)) * pitch);
	}

	private void quiet() {
		for (int i = 0; i < 3; i++) {
			this.load[i] = this.run(this.load[i], ModSounds.I4[0], 0, 1);
			this.coast[i] = this.run(this.coast[i], ModSounds.I4[0], 0, 1);
		}

		for (Loop l : new Loop[] {this.turbo, this.skid, this.roll, this.gravel, this.wind, this.scrape, this.horn, this.fire}) {
			if (l != null) {
				l.set(0, 1);
			}
		}
	}

	private static float smooth(float lo, float hi, float v) {
		float t = Mth.clamp((v - lo) / (hi - lo), 0, 1);
		return t * t * (3 - 2 * t);
	}

	/** Reacts to something the server says happened. */
	void hear(CarEvent e) {
		Vec3 at = new Vec3(e.x(), e.y(), e.z());
		float slowed = this.slowed();

		switch (e.kind()) {
			case IMPACT -> {
				if (e.strength() < 220 || this.hush > 0 && e.strength() < 2500) {
					return;
				}

				float s = e.strength();
				float pitch = (0.92f + RANDOM.nextFloat() * 0.2f) * slowed;
				this.hush = 3;

				if (s < 1300) {
					this.once(ModSounds.CRASH_LIGHT, at, 0.35f + s / 2200, pitch);
				} else if (s < 5200) {
					this.once(ModSounds.CRASH_MEDIUM, at, 0.7f + s / 9000, pitch);
				} else {
					this.once(ModSounds.CRASH_HEAVY, at, 1.4f + Math.min(1.6f, s / 14000), pitch);
				}
			}
			case SCRAPE -> this.scraping = Math.max(this.scraping, Math.min(1.1f, e.strength() / 1500));
			case BURST -> this.once(ModSounds.BURST, at, 1.6f, slowed);
			case TEAR -> this.once(ModSounds.TEAR, at, 0.5f + Math.min(0.7f, e.strength() * 0.06f), (0.85f + RANDOM.nextFloat() * 0.3f) * slowed);
			case EXPLOSION -> {
			}
		}
	}

	void glass(int pane, ClientCar car) {
		this.once(ModSounds.GLASS, this.at(), 0.9f, (0.9f + RANDOM.nextFloat() * 0.25f) * this.slowed());
	}

	void pop() {
		this.once(ModSounds.BACKFIRE, this.at(), 0.7f, 0.85f + RANDOM.nextFloat() * 0.35f);
	}
}
