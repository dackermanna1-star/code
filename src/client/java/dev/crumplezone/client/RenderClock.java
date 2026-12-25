package dev.crumplezone.client;

import net.minecraft.client.Minecraft;

/**
 * Keeps smooth time in server ticks. Cars are drawn a fixed moment behind it, so that there is always a later shape to
 * blend towards however unevenly packets arrive.
 */
final class RenderClock {
	private static long last;
	private static double clock;
	private static double frame;
	private static long heard = Long.MIN_VALUE;

	private RenderClock() {
	}

	private static void advance() {
		long now = System.nanoTime();
		Minecraft mc = Minecraft.getInstance();

		if (last != 0 && !mc.isPaused()) {
			double tick = mc.level == null ? 50 : mc.level.tickRateManager().millisecondsPerTick();
			clock += Math.min(1000, (now - last) / 1e6) / tick;
		}

		last = now;
	}

	/** Notes that the server has just finished a tick. */
	static void heard(long tick) {
		if (tick == heard) {
			return;
		}

		heard = tick;
		advance();
		double error = tick - clock;
		clock = Math.abs(error) > 5 ? tick : clock + error * 0.06;
	}

	static void reset() {
		heard = Long.MIN_VALUE;
		clock = 0;
	}

	/** Settles on one moment for everything drawn in the coming frame. */
	static void beginFrame() {
		frame = shown();
	}

	/** Server time that this frame shows. */
	static double frame() {
		return frame;
	}

	/** Server time to draw at. */
	static double shown() {
		advance();
		return clock - (Minecraft.getInstance().hasSingleplayerServer() ? 1.15 : 1.7);
	}
}
