package dev.crumplezone.client.sound;

import dev.crumplezone.Sounds;
import dev.crumplezone.client.ClientCar;
import dev.crumplezone.net.CarStatus;
import dev.crumplezone.vehicle.VehicleSpec;
import net.minecraft.client.Minecraft;
import net.minecraft.client.resources.sounds.AbstractTickableSoundInstance;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;

/** Continuous noises of one vehicle, mixed from loops. */
public final class CarSounds {
	/** Fraction of the red line at which each engine loop was made. */
	private static final float[] AT = {0.13f, 0.32f, 0.62f, 1.0f};
	private static final double EARSHOT = 90;

	private final ClientCar car;
	private Loop[] engine;
	private Loop skid;
	private Loop roll;
	private Loop gravel;
	private Loop wind;
	private Loop scrape;
	private Loop horn;
	private float scraping;
	private float rpm;
	private float load;
	private Vec3 lastEar;

	public CarSounds(ClientCar car) {
		this.car = car;
	}

	public void scrape(float amount) {
		scraping = Math.max(scraping, amount);
	}

	/** Brings a loop to a volume and pitch, starting and stopping it as needed. */
	private Loop set(Loop l, SoundEvent sound, Vec3 at, float volume, float pitch) {
		if (l == null || l.isStopped()) {
			if (volume < 0.012f) {
				return null;
			}
			l = new Loop(sound);
			l.place(at, 0.001f, pitch);
			Minecraft.getInstance().getSoundManager().play(l);
		}
		l.place(at, volume, pitch);
		return l;
	}

	public void tick() {
		CarStatus s = car.status();
		VehicleSpec spec = car.model.spec();
		Vec3 ear = Minecraft.getInstance().gameRenderer.getMainCamera().position();
		Vec3 at = car.entity.toWorld(0, 0.6, spec.engineZ);
		if (ear.distanceTo(at) > EARSHOT || !car.visible()) {
			stop();
			return;
		}
		// Doppler: by how much the gap between car and listener is closing.
		Vec3 earV = lastEar == null || lastEar.distanceToSqr(ear) > 25 ? Vec3.ZERO : ear.subtract(lastEar).scale(20);
		lastEar = ear;
		boolean inside = Minecraft.getInstance().player != null && Minecraft.getInstance().player.getVehicle() == car.entity;
		Vec3 to = ear.subtract(at);
		double closing = inside || to.lengthSqr() < 4 ? 0 : car.velocity.subtract(earV).dot(to.normalize());
		float doppler = (float) (340 / (340 - Mth.clamp(closing, -120, 120)));
		float slow = doppler * (0.55f + 0.45f * s.pace);

		float want = s.running ? s.rpm : 0;
		rpm += (want - rpm) * (s.running ? 0.75f : 0.18f);
		load += ((s.running ? s.load : 0) - load) * 0.5f;
		boolean cabin = !car.debris();
		float f = (float) (rpm / spec.redline);
		if (engine == null) {
			engine = new Loop[AT.length];
		}
		float loud = cabin && rpm > spec.idleRpm * 0.35 ? (0.42f + 0.58f * load) * (0.75f + 0.25f * Math.min(1, f)) : 0;
		for (int i = 0; i < AT.length; i++) {
			float w;
			if (i > 0 && f < AT[i - 1] || i + 1 < AT.length && f > AT[i + 1]) {
				w = 0;
			} else if (f <= AT[i]) {
				w = i == 0 ? 1 : (f - AT[i - 1]) / (AT[i] - AT[i - 1]);
			} else {
				w = i + 1 == AT.length ? 1 : 1 - (f - AT[i]) / (AT[i + 1] - AT[i]);
			}
			engine[i] = set(engine[i], Sounds.ENGINE[Math.floorMod(spec.engineVoice, Sounds.ENGINE.length)][i], at, loud * Mth.sqrt(Math.max(0, w)), f / AT[i] * slow);
		}

		float slide = 0;
		float dig = 0;
		float hum = 0;
		float speed = (float) car.velocity.length();
		for (int w = 0; w < CarStatus.WHEELS; w++) {
			if (!s.wheel(w, CarStatus.PRESENT) || !s.wheel(w, CarStatus.GROUNDED)) {
				continue;
			}
			float hard = Mth.clamp(s.press[w] / 4000, 0, 1.3f);
			int surface = s.surface[w];
			if (surface >= 2 && surface <= 6) {
				dig = Math.max(dig, hard * Mth.clamp(s.slide[w] / 7 + speed / 30, 0, 1));
			} else if (surface != 7 && surface != 9) {
				slide = Math.max(slide, hard * Mth.clamp((s.slide[w] - 1.8f) / 6, 0, 1));
				hum = Math.max(hum, hard * Mth.clamp(speed / 45, 0, 1));
			}
		}
		Vec3 low = car.entity.toWorld(0, 0.1, 0);
		boolean wet = car.entity.level().isRaining();
		skid = set(skid, Sounds.SKID, low, slide * (wet ? 0.25f : 0.9f), (0.86f + 0.22f * slide + speed * 0.003f) * slow);
		gravel = set(gravel, Sounds.GRAVEL, low, dig * 0.8f, (0.7f + Math.min(0.7f, speed / 40)) * slow);
		roll = set(roll, Sounds.ROLL, low, hum * 0.55f, (0.6f + Math.min(0.9f, speed / 45)) * slow);
		wind = set(wind, Sounds.WIND, at, inside ? Mth.clamp((speed - 14) / 55, 0, 1) * 0.7f : 0, (0.7f + Math.min(0.8f, speed / 80)) * slow);
		scrape = set(scrape, Sounds.SCRAPE, low, scraping * 0.8f, (0.8f + 0.3f * Math.min(1, speed / 25)) * slow);
		scraping = scraping < 0.02f ? 0 : scraping * 0.72f;
		horn = set(horn, Sounds.HORN, at, s.horn && cabin ? 1 : 0, (spec.mass > 2200 ? 0.72f : spec.mass < 1000 ? 1.25f : 1) * slow);
	}

	public void stop() {
		if (engine != null) {
			for (Loop l : engine) {
				end(l);
			}
			engine = null;
		}
		end(skid);
		end(roll);
		end(gravel);
		end(wind);
		end(scrape);
		end(horn);
		skid = roll = gravel = wind = scrape = horn = null;
	}

	private static void end(Loop l) {
		if (l != null) {
			l.end();
		}
	}

	private static final class Loop extends AbstractTickableSoundInstance {
		private float target;
		private int quiet;

		Loop(SoundEvent e) {
			super(e, SoundSource.NEUTRAL, SoundInstance.createUnseededRandom());
			looping = true;
			delay = 0;
			volume = 0.001f;
		}

		void place(Vec3 at, float v, float p) {
			x = at.x;
			y = at.y;
			z = at.z;
			target = v;
			pitch = p;
		}

		void end() {
			stop();
		}

		@Override
		public void tick() {
			volume += (target - volume) * 0.6f;
			quiet = target < 0.012f ? quiet + 1 : 0;
			if (quiet > 30) {
				stop();
			}
		}

		@Override
		public boolean canStartSilent() {
			return true;
		}
	}
}
