package dev.stratus.client.sim;

import dev.stratus.client.config.StratusConfig;
import dev.stratus.client.mixin.LevelWeatherAccessor;
import dev.stratus.network.WeatherForecastPayload;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.core.BlockPos;
import net.minecraft.util.ARGB;
import net.minecraft.util.Mth;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.phys.Vec3;

/**
 * Turns the game's binary weather (raining / thundering) into a continuously evolving atmosphere.
 *
 * <p>The server stays authoritative about <em>whether</em> it rains. This class decides what that looks like: clouds
 * thicken before the front arrives, precipitation follows the storm cells that drift overhead, the ground soaks and
 * dries at its own pace and moisture returns as mist. It is a set of coupled first-order models tuned for looks, not a
 * meteorological simulation.
 */
public final class WeatherSimulator {
	private static final float TICK = 0.05F;
	/** A storm announces itself this many ticks ahead if the server shares its forecast. */
	private static final int APPROACH_TICKS = 2400;

	private final WindSimulator wind = new WindSimulator();
	private final WeatherSnapshot previous = new WeatherSnapshot();
	private final WeatherSnapshot current = new WeatherSnapshot();
	private final WeatherSnapshot frame = new WeatherSnapshot();
	private WeatherPreview preview = WeatherPreview.AUTO;

	private boolean initialized;
	private long lastDayTime;
	private long ticks;
	private int ticksToRainChange = WeatherForecastPayload.UNKNOWN;

	// Slowly varying surroundings
	private float temperature = 0.8F;
	private float humidity = 0.4F;
	private float hasPrecipitation = 1.0F;
	private float rainShare = 1.0F;

	// Reservoirs
	private float build;
	private float front;
	private float storm;
	private float wetness;
	private float puddles;
	private float mud;
	private float snowCover;

	public void reset() {
		this.initialized = false;
		this.ticksToRainChange = WeatherForecastPayload.UNKNOWN;
	}

	public void acceptForecast(WeatherForecastPayload payload) {
		this.ticksToRainChange = payload.ticksToRainChange();
	}

	public void setPreview(WeatherPreview preview) {
		this.preview = preview;
		this.initialized = false;
	}

	public WeatherPreview preview() {
		return this.preview;
	}

	public void tick(ClientLevel level, Vec3 camera) {
		StratusConfig config = StratusConfig.get();
		BlockPos pos = BlockPos.containing(camera);
		boolean snap = !this.initialized;
		if (snap) {
			this.wind.reset(level.getGameTime());
			this.lastDayTime = level.getDayTime();
		}

		this.ticks++;
		this.updateClimate(level, pos, snap);

		LevelWeatherAccessor raw = (LevelWeatherAccessor) level;
		float rainTarget = raw.stratus$rainLevel();
		float stormTarget = raw.stratus$thunderLevel() * rainTarget;
		float fogOverride = 0.0F;
		if (this.preview != WeatherPreview.AUTO) {
			rainTarget = this.preview.front;
			stormTarget = this.preview.storm;
			fogOverride = this.preview.fog;
		}

		this.advanceFront(config, rainTarget, stormTarget, snap);
		this.wind.tick(level.getGameTime(), this.build, this.front, this.storm, camera.y);

		float falling = (float) Mth.smoothstep(Mth.clamp((this.front - 0.12F) / 0.88F, 0.0F, 1.0F)) * this.hasPrecipitation;
		float cell = config.localizedWeather ? this.stormCell(camera.x, camera.z, this.front) : 1.0F;
		float precipitation = falling * cell;

		float sun = daylight(level.getDayTime());
		this.updateSurfaces(level, precipitation, sun, snap);
		this.previous.copyFrom(this.current);
		this.publish(level, falling, precipitation, sun, fogOverride);
		if (snap) {
			this.previous.copyFrom(this.current);
			this.initialized = true;
		}

		if (this.ticksToRainChange > 0) {
			this.ticksToRainChange--;
		}
	}

	private void updateClimate(ClientLevel level, BlockPos pos, boolean snap) {
		Biome biome = level.getBiome(pos).value();
		Biome.Precipitation type = biome.getPrecipitationAt(pos, level.getSeaLevel());
		// Crossing a biome border should feel like walking into different air, not like a switch.
		float rate = snap ? 1.0F : 0.015F;
		this.temperature = Mth.lerp(rate, this.temperature, biome.getBaseTemperature() - Math.max(pos.getY() - 80, 0) * 0.00125F);
		this.humidity = Mth.lerp(rate, this.humidity, Mth.clamp(biome.climateSettings.downfall(), 0.0F, 1.0F));
		this.hasPrecipitation = Mth.lerp(rate, this.hasPrecipitation, type == Biome.Precipitation.NONE ? 0.0F : 1.0F);
		if (type != Biome.Precipitation.NONE) {
			this.rainShare = Mth.lerp(rate, this.rainShare, type == Biome.Precipitation.RAIN ? 1.0F : 0.0F);
		}
	}

	private void advanceFront(StratusConfig config, float rainTarget, float stormTarget, boolean snap) {
		boolean raining = rainTarget > 0.0F;
		float buildTarget = raining ? 1.0F : 0.0F;
		if (this.preview == WeatherPreview.AUTO && this.ticksToRainChange >= 0) {
			float approach = 1.0F - Mth.clamp(this.ticksToRainChange / (float) APPROACH_TICKS, 0.0F, 1.0F);
			if (raining) {
				// The deck starts to break up shortly before the rain is due to end.
				buildTarget = 1.0F - 0.25F * Mth.clamp(approach * 4.0F - 3.0F, 0.0F, 1.0F);
			} else {
				buildTarget = approach * 0.8F;
			}
		}

		if (snap) {
			this.build = buildTarget;
			this.front = rainTarget;
			this.storm = stormTarget;
			return;
		}

		float step = TICK / config.transitionSeconds;
		this.build = Mth.clamp(buildTarget, this.build - step * 0.6F, this.build + step * 2.2F);
		// Rain waits for its clouds.
		float frontTarget = this.build > 0.4F ? rainTarget : 0.0F;
		this.front = Mth.clamp(frontTarget, this.front - step * 1.2F, this.front + step);
		this.storm = Mth.clamp(this.front > 0.5F ? stormTarget : 0.0F, this.storm - step, this.storm + step);
	}

	/**
	 * Relative precipitation intensity of the storm cell above a column. Mirrors {@code stratus_storm_cell()} in
	 * {@code env.glsl}, which draws the distant rain curtains.
	 */
	public float stormCell(double x, double z, float severity) {
		double u = x - this.wind.cloudOffsetX();
		double v = z - this.wind.cloudOffsetZ();
		float field = 0.65F * NoiseField.broad(u / 4096.0, v / 4096.0) + 0.35F * NoiseField.broad(u / 1024.0, v / 1024.0);
		float threshold = 0.85F - severity;
		float cell = Mth.clamp((field - threshold) / 0.45F, 0.0F, 1.0F);
		return Mth.lerp(cell * cell * (3.0F - 2.0F * cell), 0.3F, 1.0F);
	}

	private void updateSurfaces(ClientLevel level, float precipitation, float sun, boolean snap) {
		float rain = precipitation * this.rainShare;
		float snow = precipitation * (1.0F - this.rainShare);
		float warmth = Mth.clamp(this.temperature, 0.0F, 1.5F);
		float drying = (0.45F + 0.5F * warmth) * (0.5F + 0.9F * sun) * (0.6F + this.wind.speed() / 12.0F) * (1.0F - Math.min(precipitation * 4.0F, 1.0F));

		if (snap) {
			boolean previewing = this.preview != WeatherPreview.AUTO;
			// Joining in the middle of a shower: assume it has been raining for a while.
			this.wetness = previewing ? this.preview.wetness : Mth.clamp(rain * 1.6F, 0.0F, 1.0F);
			this.puddles = previewing ? this.preview.puddles : rain * 0.6F;
			this.mud = this.puddles * 0.8F;
			this.snowCover = Mth.clamp(snow * 1.2F, 0.0F, 1.0F);
			this.lastDayTime = level.getDayTime();
			return;
		}

		if (this.preview == WeatherPreview.AFTER_RAIN) {
			return;
		}

		// Sleeping skips the clock ahead: let the ground dry for as long as the night took.
		long dayTime = level.getDayTime();
		long skipped = Mth.clamp(dayTime - this.lastDayTime - 1L, 0L, 24000L);
		this.lastDayTime = dayTime;
		float dt = TICK * (skipped > 20L ? Math.min(skipped, 12000L) : 1L);

		this.wetness = Mth.clamp(this.wetness + dt * (rain * (1.05F - this.wetness) / 28.0F - drying / 260.0F), 0.0F, 1.0F);
		float runoff = Mth.clamp((this.wetness - 0.45F) * 3.0F, 0.0F, 1.0F);
		this.puddles = Mth.clamp(this.puddles + dt * (runoff * rain * rain / 130.0F - drying / 420.0F), 0.0F, 1.0F);
		this.mud = Mth.clamp(this.mud + dt * (runoff * rain / 180.0F - drying / 600.0F), 0.0F, 1.0F);
		float melting = Mth.clamp((this.temperature - 0.1F) * 2.0F, 0.0F, 1.0F) + sun * 0.15F * (1.0F - precipitation) + rain;
		this.snowCover = Mth.clamp(this.snowCover + dt * (snow / 110.0F - melting / 300.0F), 0.0F, 1.0F);
	}

	private void publish(ClientLevel level, float falling, float precipitation, float sun, float fogOverride) {
		StratusConfig config = StratusConfig.get();
		long day = level.getDayTime() / 24000L;
		float mood = NoiseField.fine(day * 0.173 + 0.31, 0.44);
		float drift = NoiseField.broad(level.getGameTime() / 72000.0, 0.274);
		float dispersal = 1.0F - Mth.clamp((this.wind.speed() - 3.5F) / 6.5F, 0.0F, 1.0F);
		float dampness = this.wetness * (1.0F - Math.min(precipitation * 3.0F, 1.0F));

		float mist = dawn(level.getDayTime()) * (0.25F + 0.75F * this.humidity) * Mth.clamp(mood * 1.5F - 0.2F, 0.0F, 1.0F);
		mist = Math.max(mist, (1.0F - sun) * this.humidity * 0.35F * mood);
		mist = Math.max(mist, dampness * (0.35F + 0.3F * this.humidity));
		mist *= 0.15F + 0.85F * dispersal;
		// Some humid mornings turn into proper fog.
		float fogBank = dawn(level.getDayTime()) * this.humidity * Mth.clamp((mood - 0.72F) * 5.0F, 0.0F, 1.0F) * dispersal;
		fogBank = Math.max(fogBank, fogOverride);
		mist = Math.max(mist, fogBank);

		float haze = 0.0003F + 0.0005F * this.humidity + 0.0010F * this.build + 0.0015F * this.storm * this.front + 0.030F * fogBank;
		// Snowflakes scatter far more light than the same amount of water falling as rain.
		float curtain = falling * (0.0040F + 0.0016F * this.storm + 0.0120F * (1.0F - this.rainShare));
		float arid = 1.0F - this.hasPrecipitation;
		float dust = arid * (0.25F + 0.75F * Mth.clamp(this.wind.speed() / 12.0F, 0.0F, 1.0F)) * (1.0F - this.wetness);
		haze += 0.0060F * arid * Math.max(this.build * 0.5F, this.front) * Mth.clamp(this.wind.speed() / 9.0F, 0.0F, 1.0F);

		WeatherSnapshot out = this.current;
		out.set(Signal.BUILD, this.build);
		out.set(Signal.FRONT, this.front);
		out.set(Signal.STORM, this.storm);
		out.set(Signal.PRECIPITATION, precipitation);
		out.set(Signal.RAIN_SHARE, this.rainShare);
		out.set(Signal.WETNESS, this.wetness);
		out.set(Signal.PUDDLES, this.puddles);
		out.set(Signal.MUD, this.mud);
		out.set(Signal.SNOW_COVER, this.snowCover);
		out.set(Signal.HAZE, haze * config.fogDensity);
		out.set(Signal.CURTAIN, curtain * config.fogDensity);
		out.set(Signal.GROUND_FOG, 0.055F * mist * config.fogDensity);
		out.set(Signal.GROUND_FOG_HEIGHT, 3.0F + 5.0F * mist + 9.0F * fogBank);
		float fairCover = 0.18F + 0.34F * drift;
		out.set(Signal.CLOUD_COVER, Mth.lerp((float) Mth.smoothstep(this.build), Math.max(fairCover, fogBank * 0.6F), 1.0F));
		out.set(Signal.CLOUD_DARKNESS, Mth.clamp(0.35F * this.build + 0.25F * this.front + 0.4F * this.storm, 0.0F, 1.0F));
		out.set(Signal.CLOUD_STRATIFORM, Mth.clamp(0.1F + 0.75F * this.build - 0.35F * this.storm, 0.0F, 1.0F));
		out.set(Signal.CLOUD_BASE, 206.0F - 14.0F * this.build - 10.0F * this.storm);
		out.set(Signal.CLOUD_THICKNESS, 42.0F + 20.0F * this.build + 50.0F * this.storm);
		out.set(Signal.WIND_SPEED, this.wind.speed());
		out.set(Signal.GUSTINESS, this.wind.gustiness());
		out.set(Signal.WIND_X, this.wind.dirX());
		out.set(Signal.WIND_Z, this.wind.dirZ());
		out.set(Signal.DUST, dust);
	}

	/** Interpolates to the given partial tick. The returned object is reused every frame. */
	public WeatherSnapshot frame(float partialTick) {
		this.frame.interpolate(this.previous, this.current, partialTick);
		return this.frame;
	}

	public WeatherSnapshot current() {
		return this.current;
	}

	public WindSimulator wind() {
		return this.wind;
	}

	public boolean isInitialized() {
		return this.initialized;
	}

	/** Seconds of simulated time for shader animation. Wraps once per hour to preserve float precision. */
	public float seconds(float partialTick) {
		return (this.ticks % 72000L + partialTick) * TICK;
	}

	/** Replacement for the vanilla rain level wherever it only drives visuals (sky colour, skylight, celestial fade). */
	public float visualRain() {
		return Mth.clamp(this.build * (0.45F + 0.55F * this.front), 0.0F, 1.0F);
	}

	/** Kept below the vanilla value: at noon a thunderstorm is gloomy, not night. */
	public float visualThunder() {
		return Math.min(this.storm, this.visualRain()) * 0.5F;
	}

	/** Light under a closed cloud deck has lost most of the blue that vanilla keeps in its rain colours. */
	public int overcastTone(int color) {
		float amount = 0.75F * this.visualRain();
		if (amount <= 0.0F) {
			return color;
		}

		float grey = 1.12F * (0.2126F * ARGB.redFloat(color) + 0.7152F * ARGB.greenFloat(color) + 0.0722F * ARGB.blueFloat(color));
		return ARGB.colorFromFloat(ARGB.alphaFloat(color), Mth.lerp(amount, ARGB.redFloat(color), Math.min(grey * 0.97F, 1.0F)),
				Mth.lerp(amount, ARGB.greenFloat(color), Math.min(grey, 1.0F)), Mth.lerp(amount, ARGB.blueFloat(color), Math.min(grey * 1.07F, 1.0F)));
	}

	/** Bell around sunrise: mist forms before dawn and burns off during the morning. */
	private static float dawn(long dayTime) {
		float shifted = Math.floorMod(dayTime + 12000L, 24000L);
		return ramp(shifted, 9000.0F, 11200.0F) * (1.0F - ramp(shifted, 12600.0F, 15000.0F));
	}

	private static float daylight(long dayTime) {
		return Mth.clamp(Mth.sin((float) (Math.floorMod(dayTime, 24000L) / 24000.0 * Math.PI * 2.0)) * 2.0F + 0.3F, 0.0F, 1.0F);
	}

	private static float ramp(float value, float start, float end) {
		float t = Mth.clamp((value - start) / (end - start), 0.0F, 1.0F);
		return t * t * (3.0F - 2.0F * t);
	}
}
