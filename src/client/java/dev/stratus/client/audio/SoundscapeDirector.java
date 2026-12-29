package dev.stratus.client.audio;

import dev.stratus.Stratus;
import dev.stratus.client.config.StratusConfig;
import dev.stratus.client.sim.Signal;
import dev.stratus.client.sim.WeatherSnapshot;
import dev.stratus.client.sim.WindSimulator;
import dev.stratus.client.surface.SurfaceKind;
import dev.stratus.client.surface.SurfaceMap;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.client.sounds.SoundManager;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

import java.util.EnumMap;
import java.util.Map;

/**
 * Mixes the weather soundscape from a few looping layers.
 *
 * <p>Twice a second the surroundings of the listener are sampled from the {@link SurfaceMap}. The mix of materials that
 * the rain hits, the amount of foliage and how sheltered the listener is decide which layers can be heard.
 */
public final class SoundscapeDirector {
	/** Blocks that sound travels per tick (343 m/s). */
	private static final double SOUND_SPEED = 17.15;
	private static final int MAX_THUNDER_DELAY = 100;
	private static final int SAMPLE_INTERVAL = 10;
	private static final int SAMPLE_RADIUS = 9;
	private static final int SAMPLE_STEP = 3;

	private final Map<Layer, AmbientLoop> loops = new EnumMap<>(Layer.class);
	private final RandomSource random = RandomSource.create();
	private int tickCount;
	private int dripCooldown;
	private boolean raining;

	// Listener surroundings, smoothed.
	private float shelter;
	private float foliage;
	private float hard;
	private float smooth;
	private float water;
	private float soft = 1.0F;
	private SurfaceKind roof = SurfaceKind.STONE;

	public void reset() {
		SoundManager sounds = Minecraft.getInstance().getSoundManager();
		this.loops.values().forEach(sounds::stop);
		this.loops.clear();
		this.shelter = 0.0F;
	}

	public void fadeOut() {
		this.loops.values().forEach(loop -> loop.setTarget(0.0F, 1.0F));
	}

	public void tick(ClientLevel level, Vec3 listener, WeatherSnapshot weather, WindSimulator wind, SurfaceMap map) {
		if (this.dripCooldown > 0) {
			this.dripCooldown--;
		}

		if (this.tickCount++ % SAMPLE_INTERVAL == 0) {
			this.sampleSurroundings(listener, map);
		}

		float master = StratusConfig.get().soundscapeVolume;
		boolean submerged = Minecraft.getInstance().gameRenderer.getMainCamera().getFluidInCamera() != net.minecraft.world.level.material.FogType.NONE;
		if (submerged) {
			master *= 0.15F;
		}

		float depth = Mth.clamp((map.groundHeight(Mth.floor(listener.x), Mth.floor(listener.z)) - (float) listener.y - 8.0F) / 14.0F, 0.0F, 1.0F);
		master *= 1.0F - depth;
		this.mixRain(weather, master);
		this.mixWind(listener, weather, wind, master);
	}

	private void mixRain(WeatherSnapshot weather, float master) {
		float rain = weather.get(Signal.PRECIPITATION) * weather.get(Signal.RAIN_SHARE);
		this.raining = rain > 0.05F;
		float loudness = (float) Math.pow(rain, 0.75) * master;
		float outside = 1.0F - 0.82F * this.shelter;
		// Heavier rain means bigger drops, which sound deeper.
		float pitch = 1.08F - 0.14F * rain;
		this.play(Layer.RAIN_GROUND, loudness * outside * (0.30F + 0.45F * this.soft), pitch);
		this.play(Layer.RAIN_LEAVES, loudness * outside * 0.85F * this.foliage, pitch);
		this.play(Layer.RAIN_STONE, loudness * outside * 0.65F * this.hard, pitch);
		this.play(Layer.RAIN_WATER, loudness * outside * 0.65F * this.water, pitch);
		boolean glassRoof = this.roof == SurfaceKind.SMOOTH;
		float overhead = this.shelter * loudness;
		this.play(Layer.RAIN_GLASS, Math.max(loudness * outside * 0.55F * this.smooth, glassRoof ? overhead * 0.6F : 0.0F), pitch);
		this.play(Layer.RAIN_ROOF, glassRoof ? 0.0F : overhead * (this.roof == SurfaceKind.FOLIAGE ? 0.2F : 0.6F), pitch);
	}

	private void mixWind(Vec3 listener, WeatherSnapshot weather, WindSimulator wind, float master) {
		float speed = wind.speedAt(listener.x, listener.z);
		float outside = 1.0F - 0.78F * this.shelter;
		float strength = Mth.clamp(speed / 16.0F, 0.0F, 1.2F);
		this.play(Layer.WIND_SOFT, master * outside * Mth.clamp(strength * 0.75F, 0.0F, 0.42F), 0.9F + 0.2F * strength);
		float howl = Mth.clamp((speed - 7.0F) / 13.0F, 0.0F, 1.0F);
		this.play(Layer.WIND_STRONG, master * (0.35F + 0.65F * outside) * howl * 0.6F, 0.85F + 0.3F * howl);
		float rustle = Mth.clamp((speed - 1.5F) / 11.0F, 0.0F, 1.0F) * this.foliage;
		this.play(Layer.WIND_LEAVES, master * outside * rustle * (1.0F - 0.35F * weather.get(Signal.WETNESS)) * 0.6F, 0.92F + 0.16F * strength);
	}

	private void sampleSurroundings(Vec3 listener, SurfaceMap map) {
		int centerX = Mth.floor(listener.x);
		int centerZ = Mth.floor(listener.z);
		float total = 0.0F;
		float leaves = 0.0F;
		float stone = 0.0F;
		float glass = 0.0F;
		float fluid = 0.0F;
		float ground = 0.0F;
		for (int dz = -SAMPLE_RADIUS; dz <= SAMPLE_RADIUS; dz += SAMPLE_STEP) {
			for (int dx = -SAMPLE_RADIUS; dx <= SAMPLE_RADIUS; dx += SAMPLE_STEP) {
				float weight = 1.0F / (4.0F + dx * dx + dz * dz);
				total += weight;
				switch (map.surfaceKind(centerX + dx, centerZ + dz)) {
					case FOLIAGE -> leaves += weight;
					case STONE -> stone += weight;
					case SMOOTH -> glass += weight;
					case WATER -> fluid += weight;
					default -> ground += weight;
				}
			}
		}

		float rate = 0.35F;
		this.foliage = Mth.lerp(rate, this.foliage, leaves / total);
		this.hard = Mth.lerp(rate, this.hard, stone / total);
		this.smooth = Mth.lerp(rate, this.smooth, glass / total);
		this.water = Mth.lerp(rate, this.water, fluid / total);
		this.soft = Mth.lerp(rate, this.soft, ground / total);
		this.shelter = Mth.lerp(rate, this.shelter, map.shelter(listener.x, listener.y, listener.z, 2));
		if (map.topHeight(centerX, centerZ) > listener.y + 0.5) {
			this.roof = map.surfaceKind(centerX, centerZ);
		}
	}

	private void play(Layer layer, float volume, float pitch) {
		@Nullable AmbientLoop loop = this.loops.get(layer);
		SoundManager sounds = Minecraft.getInstance().getSoundManager();
		if (volume > 0.01F && (loop == null || !sounds.isActive(loop))) {
			loop = new AmbientLoop(layer.sound, layer.source);
			this.loops.put(layer, loop);
			sounds.play(loop);
		}

		if (loop != null) {
			loop.setTarget(volume, pitch);
		}
	}

	/**
	 * Thunder arrives after the flash, delayed by the distance the sound travels, and loses its sharp crack with
	 * distance. The delay is capped at five seconds so that it can still be related to its flash.
	 */
	public void thunder(Vec3 position, Vec3 listener, float loudness) {
		double distance = position.distanceTo(listener);
		String sound = distance < 110.0 ? "weather.thunder.near" : distance < 320.0 ? "weather.thunder.mid" : "weather.thunder.far";
		float falloff = (float) (1.0 / (1.0 + Mth.square(distance / 520.0)));
		float volume = StratusConfig.get().soundscapeVolume * loudness * falloff * (1.0F - 0.35F * this.shelter);
		if (volume < 0.02F) {
			return;
		}

		int delay = StratusConfig.get().delayedThunder ? Math.min((int) (distance / SOUND_SPEED), MAX_THUNDER_DELAY) : 0;
		// Placed a few blocks away in the right direction: panning works, attenuation is handled above.
		Vec3 direction = position.subtract(listener).normalize().scale(12.0);
		SoundInstance instance = new SimpleSoundInstance(Stratus.id(sound), SoundSource.WEATHER, volume, 0.88F + 0.22F * this.random.nextFloat(), this.random, false, 0,
				SoundInstance.Attenuation.NONE, listener.x + direction.x, listener.y + direction.y, listener.z + direction.z, false);
		SoundManager sounds = Minecraft.getInstance().getSoundManager();
		if (delay == 0) {
			sounds.play(instance);
		} else {
			sounds.playDelayed(instance, delay);
		}
	}

	/** A single drop hitting the ground. Masked while it is raining, so only played once it gets quiet. */
	public void drip(double x, double y, double z) {
		if (this.raining && this.shelter < 0.4F || this.dripCooldown > 0) {
			return;
		}

		this.dripCooldown = 5 + this.random.nextInt(14);
		float volume = 0.35F * StratusConfig.get().soundscapeVolume;
		if (volume > 0.0F) {
			Minecraft.getInstance().getSoundManager().play(new SimpleSoundInstance(Stratus.id("ambient.drip"), SoundSource.AMBIENT, volume, 0.85F + 0.4F * this.random.nextFloat(),
					this.random, false, 0, SoundInstance.Attenuation.LINEAR, x, y, z, false));
		}
	}

	private enum Layer {
		RAIN_GROUND("weather.rain.ground", SoundSource.WEATHER),
		RAIN_LEAVES("weather.rain.leaves", SoundSource.WEATHER),
		RAIN_STONE("weather.rain.stone", SoundSource.WEATHER),
		RAIN_GLASS("weather.rain.glass", SoundSource.WEATHER),
		RAIN_WATER("weather.rain.water", SoundSource.WEATHER),
		RAIN_ROOF("weather.rain.roof", SoundSource.WEATHER),
		WIND_SOFT("ambient.wind.soft", SoundSource.AMBIENT),
		WIND_STRONG("ambient.wind.strong", SoundSource.AMBIENT),
		WIND_LEAVES("ambient.wind.leaves", SoundSource.AMBIENT);

		private final String sound;
		private final SoundSource source;

		Layer(String sound, SoundSource source) {
			this.sound = sound;
			this.source = source;
		}
	}
}
