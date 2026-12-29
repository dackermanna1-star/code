package dev.terraphonic.sound;

import dev.terraphonic.Terraphonic;
import net.minecraft.client.Minecraft;
import net.minecraft.client.sounds.SoundManager;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.phys.Vec3;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;

/**
 * The only door between this mod's systems and Minecraft's sound manager. Culls what could not be
 * heard anyway, keeps the number of simultaneous one-shots in check and handles delays.
 */
public final class Mixer {
	/** How much a sound deserves a channel when the scene gets crowded. */
	public enum Priority {
		TEXTURE(0.5f), NORMAL(0.8f), IMPORTANT(1);

		final float share;

		Priority(float share) {
			this.share = share;
		}
	}

	private static final int MAX_SHOTS = 48;
	private static final int MAX_STARTS_PER_TICK = 10;

	private final List<Shot> shots = new ArrayList<>();
	private final List<LoopVoice> loops = new ArrayList<>();
	private Vec3 ear = Vec3.ZERO;
	private int startedThisTick;
	private long tick;

	public void tick(Vec3 ear) {
		this.ear = ear;
		startedThisTick = 0;
		if (++tick % 5 == 0) {
			SoundManager manager = manager();
			shots.removeIf(shot -> !manager.isActive(shot));
			loops.removeIf(loop -> !manager.isActive(loop));
		}
	}

	public void clear() {
		shots.clear();
		loops.clear();
	}

	public Vec3 ear() {
		return ear;
	}

	public int activeShots() {
		return shots.size();
	}

	/** Continuous layers playing or fading out. */
	public int activeLoops() {
		return loops.size();
	}

	/** Starts a loop; the caller keeps the returned voice and steers it. */
	public LoopVoice loop(SoundFamily family, double x, double y, double z) {
		LoopVoice voice = family.bed ? new BedVoice(family) : new LoopVoice(family, x, y, z);
		manager().play(voice);
		loops.add(voice);
		return voice;
	}

	public boolean isPlaying(LoopVoice voice) {
		return manager().isActive(voice);
	}

	/** Plays on the family's own category with a little natural variation in pitch and level. */
	public boolean shot(SoundFamily family, double x, double y, double z, float gain) {
		return shot(family, family.category.source, x, y, z, gain, spread(0.06f), 0, Priority.NORMAL);
	}

	/**
	 * @param delay ticks before it starts, e.g. for the time sound takes to arrive
	 * @return false when the sound was culled
	 */
	public boolean shot(SoundFamily family, SoundSource source, double x, double y, double z, float gain, float pitch, int delay, Priority priority) {
		return shot(family, source, x, y, z, gain, pitch, delay, priority, null);
	}

	/** @param caption subtitle to show instead of the family's usual one, or null */
	public boolean shot(SoundFamily family, SoundSource source, double x, double y, double z, float gain, float pitch, int delay, Priority priority, String caption) {
		float volume = Math.min(1, gain * family.category.volume(Terraphonic.config()));
		double dx = x - ear.x;
		double dy = y - ear.y;
		double dz = z - ear.z;
		double distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
		if (volume * (1 - distance / family.range) < 0.004) {
			return false;
		}
		if (shots.size() >= MAX_SHOTS * priority.share || startedThisTick >= MAX_STARTS_PER_TICK * priority.share) {
			return false;
		}
		Shot shot = new Shot(family, source, x, y, z, volume, Math.clamp(pitch, 0.5f, 2), caption);
		startedThisTick++;
		if (delay > 0) {
			manager().playDelayed(shot, delay);
		} else {
			shots.add(shot);
			manager().play(shot);
		}
		return true;
	}

	/** Ticks for sound to cover a distance, including the user's dramatic stretch. */
	public static int travelTicks(double distance) {
		return (int) Math.round(distance / 343 * 20 * Terraphonic.config().soundDelay);
	}

	public static float spread(float amount) {
		ThreadLocalRandom random = ThreadLocalRandom.current();
		return 1 + (random.nextFloat() - random.nextFloat()) * amount;
	}

	private static SoundManager manager() {
		return Minecraft.getInstance().getSoundManager();
	}
}
