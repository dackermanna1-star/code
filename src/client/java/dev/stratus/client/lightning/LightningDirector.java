package dev.stratus.client.lightning;

import dev.stratus.client.audio.SoundscapeDirector;
import dev.stratus.client.config.StratusConfig;
import dev.stratus.client.sim.Signal;
import dev.stratus.client.sim.WeatherSnapshot;
import net.minecraft.client.Minecraft;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

import java.util.ArrayList;
import java.util.List;

/**
 * Keeps track of lightning on the client: strikes reported by the server, plus purely cosmetic flashes inside distant
 * clouds while a thunderstorm is overhead. Cosmetic flashes never touch the world.
 */
public final class LightningDirector {
	private static final int LIFETIME_TICKS = 26;
	/** Average ticks between cosmetic flashes at full storm severity. */
	private static final float AMBIENT_INTERVAL = 130.0F;

	private final List<Strike> strikes = new ArrayList<>();
	private final RandomSource random = RandomSource.create();
	private long clock;

	public void reset() {
		this.strikes.clear();
	}

	/** Called for every lightning entity instead of the vanilla flash and thunder. */
	public void onServerStrike(Vec3 position, long seed, SoundscapeDirector audio, Vec3 listener, float cloudBase) {
		RandomSource shape = RandomSource.create(seed);
		float height = (float) Math.max(cloudBase + 8.0F - position.y, 60.0);
		this.strikes.add(new Strike(position, this.clock, 1.0F, strokes(shape), BoltGeometry.create(shape, height, height * 0.35F)));
		audio.thunder(position, listener, 1.0F);
	}

	public void tick(WeatherSnapshot weather, Vec3 camera, SoundscapeDirector audio) {
		this.clock++;
		this.strikes.removeIf(strike -> this.clock - strike.start > LIFETIME_TICKS);
		float storm = weather.get(Signal.STORM) * weather.get(Signal.FRONT);
		if (storm < 0.25F || this.random.nextFloat() > storm / AMBIENT_INTERVAL) {
			return;
		}

		float distance = 180.0F + 640.0F * this.random.nextFloat();
		float angle = this.random.nextFloat() * Mth.TWO_PI;
		float cloudBase = weather.get(Signal.CLOUD_BASE);
		boolean visibleChannel = distance > 260.0F && this.random.nextFloat() < 0.35F;
		double x = camera.x + Mth.cos(angle) * distance;
		double z = camera.z + Mth.sin(angle) * distance;
		BoltGeometry geometry = null;
		double y = cloudBase + 14.0;
		if (visibleChannel) {
			y = 62.0;
			geometry = BoltGeometry.create(this.random, (float) (cloudBase + 8.0 - y), 60.0F);
		}

		Vec3 position = new Vec3(x, y, z);
		this.strikes.add(new Strike(position, this.clock, 0.55F + 0.35F * this.random.nextFloat(), strokes(this.random), geometry));
		audio.thunder(position, camera, 0.6F);
	}

	/** Real flashes consist of several return strokes a few dozen milliseconds apart; that is what makes them flicker. */
	private static float[] strokes(RandomSource random) {
		int count = 2 + random.nextInt(3);
		float[] strokes = new float[count * 2];
		float time = 0.0F;
		for (int i = 0; i < count; i++) {
			strokes[i * 2] = time;
			strokes[i * 2 + 1] = i == 0 ? 1.0F : 0.35F + 0.6F * random.nextFloat();
			time += 1.2F + random.nextFloat() * 3.2F;
		}

		return strokes;
	}

	public Illumination illumination(Vec3 camera, float partialTick) {
		float setting = flashSetting();
		if (this.strikes.isEmpty() || setting <= 0.0F) {
			return Illumination.NONE;
		}

		// One light source is enough: overlapping flashes are rare and the strongest dominates.
		Strike dominant = null;
		float best = 0.0F;
		for (Strike strike : this.strikes) {
			float brightness = strike.brightness(this.clock + partialTick);
			float weight = brightness / (1.0F + (float) strike.position.distanceTo(camera) / 200.0F);
			if (weight > best) {
				best = weight;
				dominant = strike;
			}
		}

		if (dominant == null) {
			return Illumination.NONE;
		}

		Vec3 relative = dominant.position.subtract(camera);
		// The channel lights the land from well above the strike point.
		double y = relative.y + (dominant.geometry != null ? 45.0 : 0.0);
		return new Illumination((float) relative.x, (float) y, (float) relative.z, dominant.brightness(this.clock + partialTick) * setting);
	}

	/** Extra skylight for everything that is lit through the vanilla light map, such as mobs and held items. */
	public float skyFlash(Vec3 camera, float partialTick) {
		Illumination light = this.illumination(camera, partialTick);
		float distance = Mth.sqrt(light.x * light.x + light.y * light.y + light.z * light.z);
		return Math.min(light.power * 0.75F / (1.0F + Mth.square(distance / 260.0F)), 1.0F);
	}

	private static float flashSetting() {
		return Minecraft.getInstance().options.hideLightningFlash().get() ? 0.0F : StratusConfig.get().lightningFlash;
	}

	public List<Strike> strikes() {
		return this.strikes;
	}

	public long clock() {
		return this.clock;
	}

	/** @param power 0 when dark, about 1 at the peak of a close strike */
	public record Illumination(float x, float y, float z, float power) {
		public static final Illumination NONE = new Illumination(0.0F, 0.0F, 0.0F, 0.0F);
	}

	public record Strike(Vec3 position, long start, float strength, float[] strokes, @Nullable BoltGeometry geometry) {
		public float brightness(float now) {
			float age = now - this.start;
			float sum = 0.0F;
			for (int i = 0; i < this.strokes.length; i += 2) {
				float since = age - this.strokes[i];
				if (since >= 0.0F) {
					sum += this.strokes[i + 1] * (float) Math.exp(-since / 1.7F);
				}
			}

			return Math.min(sum, 1.2F) * this.strength;
		}
	}
}
