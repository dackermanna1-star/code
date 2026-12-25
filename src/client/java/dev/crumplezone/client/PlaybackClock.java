package dev.crumplezone.client;

import net.minecraft.client.Minecraft;
import net.minecraft.util.Mth;

/**
 * Decides which moment of the server's simulation is on screen. Vehicles are replayed slightly behind the newest packet
 * so that there is always a next frame to blend towards; how far behind adapts to how evenly packets arrive.
 */
public final class PlaybackClock {
	public static final PlaybackClock INSTANCE = new PlaybackClock();

	/** Server ticks. */
	private double now;
	/** Client ticks begun since the game started. */
	private static long ticks;
	private static boolean ticking;
	private double last;
	private boolean running;
	private int newest = Integer.MIN_VALUE;
	private double newestAt;
	/** Distance to keep behind the arrival of a packet, in ticks. */
	private double margin = 0.35;
	private double clock;

	private PlaybackClock() {
	}

	public void reset() {
		running = false;
		newest = Integer.MIN_VALUE;
		margin = 0.35;
	}

	static void beginTick() {
		ticks++;
		ticking = true;
	}

	static void endTick() {
		ticking = false;
	}

	/** Client time in ticks, running smoothly from frame to frame. */
	public static double time() {
		return ticking ? ticks : ticks + Mth.clamp(Minecraft.getInstance().getDeltaTracker().getGameTimeDeltaPartialTick(true), 0, 1);
	}

	/** Called for every packet of motion. */
	public void heard(int tick) {
		advance();
		if (!running || Math.abs(tick - now) > 12) {
			now = tick - margin;
			running = true;
		}
		if (tick > newest || newest - tick > 100) {
			newest = tick;
			newestAt = clock;
		}
	}

	/** Moves time forward. Harmless to call often. */
	public double advance() {
		double t = time();
		double ticks = Mth.clamp(t - last, 0, 5);
		last = Math.max(t, last);
		if (Minecraft.getInstance().level == null) {
			running = false;
			return now;
		}
		if (!running) {
			return now;
		}
		clock += ticks;
		// Where the playhead should be if packets kept arriving on the beat.
		double want = newest + Math.min(1.2, clock - newestAt) - margin;
		double error = want - now;
		now += ticks * (1 + Mth.clamp(error * 0.25, -0.35, 0.35));
		if (now > newest + 1 && clock - newestAt < 3) {
			// Ran dry: hold the last frame and leave a little more room next time.
			now = newest + 1;
			margin = Math.min(2.0, margin + 0.04);
		} else {
			margin = Math.max(0.25, margin - 0.0002 * ticks);
		}
		return now;
	}

	public double now() {
		return now;
	}
}
