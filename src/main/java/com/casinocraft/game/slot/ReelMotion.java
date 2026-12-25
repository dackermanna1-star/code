package com.casinocraft.game.slot;

/** Timing of a spin. Shared by the server, which pays when the last reel stops, and the client, which animates it. */
public final class ReelMotion {
	/** Reel speed in symbols per tick. */
	private static final double SPEED = 0.62;
	private static final int FIRST_STOP = 24;
	private static final int STOP_INTERVAL = 9;
	/** Extra time for every remaining reel once two crowns are in view. */
	private static final int TENSION = 20;
	private static final int RAMP_UP = 6;
	private static final int BOUNCE = 7;

	private ReelMotion() {
	}

	/** Tick at which a reel locks into place. */
	public static int stopTick(int reel, int[] stops) {
		int tick = FIRST_STOP;
		int crowns = 0;
		for (int i = 0; i < reel; i++) {
			tick += STOP_INTERVAL;
			for (int row = 0; row < SlotReels.ROWS; row++) {
				if (SlotReels.visible(i, stops[i], row) == SlotSymbol.CROWN) {
					crowns++;
				}
			}
			if (crowns >= 2) {
				tick += TENSION;
			}
		}
		return tick;
	}

	/** Whether the reel is slowed down for suspense because a jackpot is still possible. */
	public static boolean hasTension(int reel, int[] stops) {
		return reel > 0 && stopTick(reel, stops) - stopTick(reel - 1, stops) > STOP_INTERVAL;
	}

	/** Length of the whole spin in ticks. */
	public static int duration(int[] stops) {
		return stopTick(SlotReels.REELS - 1, stops) + 6;
	}

	/**
	 * Strip position at the centre row. The strip runs downwards, so the position decreases over time.
	 *
	 * @param from stop the reel started at
	 * @param to   stop the reel ends at
	 * @param tick time since the start of the spin
	 */
	public static double position(int from, int to, int stopTick, double tick) {
		if (tick <= 0) {
			return from;
		}
		if (tick >= stopTick) {
			double settle = (tick - stopTick) / BOUNCE;
			return settle >= 1 ? to : to - 0.24 * Math.sin(settle * Math.PI) * (1 - settle);
		}
		int remainder = Math.floorMod(from - to, SlotReels.STOPS);
		double wanted = SPEED * (stopTick - RAMP_UP / 2.0);
		double turns = Math.max(Math.round((wanted - remainder) / SlotReels.STOPS), remainder == 0 ? 1 : 0);
		double distance = remainder + turns * SlotReels.STOPS;
		double travelled = tick < RAMP_UP ? tick * tick / (2 * RAMP_UP) : tick - RAMP_UP / 2.0;
		return from - distance * travelled / (stopTick - RAMP_UP / 2.0);
	}
}
