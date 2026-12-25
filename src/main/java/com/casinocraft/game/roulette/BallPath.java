package com.casinocraft.game.roulette;

import java.util.SplittableRandom;

/**
 * The motion of the ball during one spin.
 *
 * <p>The ball is launched against the rotor, slows down on the ball track, drops off it, strikes a deflector and then
 * hops from pocket to pocket until it settles. The curve is built backwards from the winning pocket, so the animation
 * always ends exactly on the number the server drew. All angles are relative to the rotor, which keeps the settled ball
 * glued to its pocket while the wheel keeps turning.
 */
public final class BallPath {
	/** Length of the whole animation in ticks. */
	public static final int DURATION = 170;
	/** Tick at which the ball leaves the track; no more bets can influence anything long before this. */
	public static final int DROP_TICK = 104;

	/** Normalised radii: 1 is the ball track, {@link #POCKET_RADIUS} the centre of the pocket ring. */
	public static final double TRACK_RADIUS = 1.0;
	public static final double POCKET_RADIUS = 0.62;
	private static final double RIM_RADIUS = 0.76;

	private static final int FALL_TICKS = 18;
	private static final int[] HOP_TICKS = {15, 12, 9, 6, 4};
	private static final double[] HOP_HEIGHTS = {0.115, 0.075, 0.042, 0.02, 0.008};
	private static final double TRACK_REVOLUTIONS = 9;

	private final double pocketAngle;
	private final int[] hopPockets = new int[HOP_TICKS.length];
	private final double landingOffset;
	private final double fallSweep;
	private final double dropSpeed;

	/** Sample of the ball position. {@code height} is measured in blocks above the resting surface. */
	public record Sample(double angle, double radius, double height) {
	}

	public BallPath(int number, long seed) {
		SplittableRandom random = new SplittableRandom(seed);
		this.pocketAngle = RouletteWheel.pocketOf(number) * RouletteWheel.POCKET_ANGLE;
		this.hopPockets[0] = random.nextInt(4, 9);
		this.hopPockets[1] = random.nextInt(2, 6);
		this.hopPockets[2] = random.nextInt(1, 4) * (random.nextInt(4) == 0 ? -1 : 1);
		this.hopPockets[3] = random.nextInt(0, 3) * (random.nextBoolean() ? -1 : 1);
		this.hopPockets[4] = 0;
		int total = 0;
		for (int hop : this.hopPockets) {
			total += hop;
		}
		this.landingOffset = total * RouletteWheel.POCKET_ANGLE;
		// The fall keeps the speed the ball had when it left the track, then bleeds a third of it.
		this.dropSpeed = 0.105 + random.nextDouble() * 0.02;
		this.fallSweep = this.dropSpeed * FALL_TICKS * 0.83;
	}

	public Sample sample(double tick) {
		if (tick < DROP_TICK) {
			return this.sampleTrack(Math.max(tick, 0));
		}
		if (tick < DROP_TICK + FALL_TICKS) {
			return this.sampleFall((tick - DROP_TICK) / FALL_TICKS);
		}
		return this.sampleHops(tick - DROP_TICK - FALL_TICKS);
	}

	private Sample sampleTrack(double tick) {
		// Quadratic slow-down that reaches dropSpeed exactly at the drop.
		double remaining = DROP_TICK - tick;
		double sweep = TRACK_REVOLUTIONS * 2 * Math.PI;
		double acceleration = (sweep - this.dropSpeed * DROP_TICK) / ((double) DROP_TICK * DROP_TICK);
		double offset = this.dropSpeed * remaining + acceleration * remaining * remaining;
		double chatter = 0.0015 * Math.abs(Math.sin(tick * 1.7)) * remaining / DROP_TICK;
		return new Sample(this.pocketAngle + this.landingOffset + this.fallSweep + offset, TRACK_RADIUS, chatter);
	}

	private Sample sampleFall(double t) {
		double eased = t * (1 - 0.17 * t) / 0.83;
		double angle = this.pocketAngle + this.landingOffset + this.fallSweep * (1 - eased);
		double radius = TRACK_RADIUS + (RIM_RADIUS - TRACK_RADIUS) * t * t;
		// The ball clips a deflector half way down the bowl.
		double height = t > 0.45 ? 0.05 * Math.sin((t - 0.45) / 0.55 * Math.PI) : 0;
		return new Sample(angle, radius, height);
	}

	private Sample sampleHops(double tick) {
		double offset = this.landingOffset;
		for (int hop = 0; hop < HOP_TICKS.length; hop++) {
			double sweep = this.hopPockets[hop] * RouletteWheel.POCKET_ANGLE;
			if (tick < HOP_TICKS[hop]) {
				double t = tick / HOP_TICKS[hop];
				double radius = hop == 0 ? RIM_RADIUS + (POCKET_RADIUS - RIM_RADIUS) * smooth(t) : POCKET_RADIUS;
				double height = HOP_HEIGHTS[hop] * 4 * t * (1 - t);
				return new Sample(this.pocketAngle + offset - sweep * t, radius, height);
			}
			tick -= HOP_TICKS[hop];
			offset -= sweep;
		}
		return new Sample(this.pocketAngle, POCKET_RADIUS, 0);
	}

	private static double smooth(double t) {
		return t * t * (3 - 2 * t);
	}

	/** Loudness of a pocket strike in {@code (previousTick, tick]}, or zero when the ball did not touch anything. */
	public static float impact(double previousTick, double tick) {
		double contact = DROP_TICK + FALL_TICKS * 0.45;
		if (previousTick < contact && tick >= contact) {
			return 0.9F;
		}
		contact = DROP_TICK + FALL_TICKS;
		float volume = 1;
		for (int duration : HOP_TICKS) {
			if (previousTick < contact && tick >= contact) {
				return volume;
			}
			contact += duration;
			volume *= 0.72F;
		}
		return previousTick < contact && tick >= contact ? volume : 0;
	}
}
