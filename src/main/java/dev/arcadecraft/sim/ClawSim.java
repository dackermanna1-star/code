package dev.arcadecraft.sim;

import java.util.ArrayList;
import java.util.List;

/**
 * One claw machine turn: steer the gantry, lower the claw, close it by hand (or let it close on
 * contact), then watch it carry the prize to the chute.
 *
 * <p>Whether a grab holds is decided by the server alone. The simulation {@linkplain #stalled()
 * stalls} at the end of the closing animation until {@link #resolveGrip(int)} delivers the verdict,
 * so a modified client cannot look ahead.
 */
public final class ClawSim extends ArcadeSim {
	public static final float HOME_X = 4.1F;
	public static final float HOME_Z = 11.9F;
	public static final float RANGE_MIN = 3.4F;
	public static final float RANGE_MAX = 12.6F;
	public static final float TOP_Y = 27;
	/** Distance from the claw hub down to the centre of a gripped prize. */
	public static final float GRIP_DROP = 3.0F;
	private static final float BOTTOM_Y = PrizePit.FLOOR + PrizePit.RADIUS + GRIP_DROP - 0.4F;

	private static final float MOVE_SPEED = 0.085F;
	private static final float MOVE_ACCELERATION = 0.006F;
	private static final float LOWER_SPEED = 0.13F;
	private static final float LIFT_SPEED = 0.10F;
	private static final float GRAB_RADIUS = 2.3F;
	private static final int CLOSE_FRAMES = 34;
	private static final int RELEASE_FRAMES = 30;
	private static final int MAX_SETTLE_FRAMES = 240;
	private static final int MIN_LOWER_FRAMES = 8;
	/** Upper bound of a slip frame; roughly the length of the longest carry. */
	public static final int CARRY_FRAMES = 170;
	public static final int NO_SLIP = -1;

	public enum Phase {
		AIM, LOWER, CLOSE, LIFT, CARRY, RELEASE, SETTLE
	}

	private final PrizePit pit;
	private final int aimFrames;
	private Phase phase = Phase.AIM;
	private int phaseFrames;
	private float x = HOME_X;
	private float z = HOME_Z;
	private float y = TOP_Y;
	private float speedX;
	private float speedZ;
	private float swingX;
	private float swingZ;
	private float swingSpeedX;
	private float swingSpeedZ;
	private float grip;
	private PrizePit.Prize held;
	private float quality;
	private boolean awaitingVerdict;
	private int slipFrame = NO_SLIP;
	private int carriedFrames;
	private final List<Integer> wonSlots = new ArrayList<>();
	/** Prize that just left the claw, watched until it lands. */
	private PrizePit.Prize falling;
	private float fallSpeed;

	public ClawSim(PrizePit pit, Difficulty difficulty) {
		this.pit = pit;
		this.aimFrames = switch (difficulty) {
			case EASY -> 30 * 60;
			case NORMAL -> 22 * 60;
			case HARD -> 16 * 60;
			case EXPERT -> 11 * 60;
		};
	}

	@Override
	protected void update(int input, int pressed) {
		phaseFrames++;
		float targetX = 0;
		float targetZ = 0;
		switch (phase) {
			case AIM -> {
				targetX = axis(input, SimInput.LEFT, SimInput.RIGHT);
				targetZ = axis(input, SimInput.UP, SimInput.DOWN);
				if ((pressed & SimInput.A) != 0 || phaseFrames >= aimFrames) {
					enter(Phase.LOWER);
					emit(Cue.CLAW_DROP, x, y, z, 0);
				} else if (secondsLeft() <= 5 && (aimFrames - phaseFrames) % 60 == 0) {
					emit(Cue.COUNTDOWN, x, y, z, secondsLeft());
				}
			}
			case LOWER -> {
				y -= LOWER_SPEED;
				boolean manual = (pressed & SimInput.A) != 0 && phaseFrames > MIN_LOWER_FRAMES;
				if (manual || y <= BOTTOM_Y || touchesPrize()) {
					y = Math.max(y, BOTTOM_Y);
					enter(Phase.CLOSE);
					emit(Cue.CLAW_GRAB, clawX(), y, clawZ(), 0);
				}
			}
			case CLOSE -> closeClaw();
			case LIFT -> {
				y = Math.min(TOP_Y, y + LIFT_SPEED);
				carry();
				if (y >= TOP_Y) {
					enter(Phase.CARRY);
					emit(Cue.CLAW_MOVE, x, y, z, 0);
				}
			}
			case CARRY -> {
				targetX = homing(HOME_X - x);
				targetZ = homing(HOME_Z - z);
				carry();
				if (Math.abs(HOME_X - x) < 0.12F && Math.abs(HOME_Z - z) < 0.12F && Math.abs(speedX) + Math.abs(speedZ) < 0.03F) {
					enter(Phase.RELEASE);
					emit(Cue.CLAW_RELEASE, x, y, z, held != null ? 1 : 0);
					dropHeld();
				}
			}
			case RELEASE -> {
				grip = Math.max(0, 1 - phaseFrames / 14F);
				if (phaseFrames >= RELEASE_FRAMES) {
					enter(Phase.SETTLE);
				}
			}
			case SETTLE -> {
				if (pit.isAsleep() || phaseFrames >= MAX_SETTLE_FRAMES) {
					finish();
				}
			}
		}
		moveGantry(targetX, targetZ);
		if (held != null) {
			held.x = clawX();
			held.y = y - GRIP_DROP;
			held.z = clawZ();
		}
		List<Integer> fallen = pit.step(held);
		if (falling != null && falling.vy > fallSpeed + 0.08F) {
			emit(Cue.PRIZE_THUD, falling.x, falling.y, falling.z, 0);
			falling = null;
		}
		fallSpeed = falling == null ? 0 : falling.vy;
		for (int slot : fallen) {
			wonSlots.add(slot);
			addScore(1);
			emit(Cue.PRIZE_WON, HOME_X, PrizePit.FLOOR, HOME_Z, slot);
		}
	}

	private static float axis(int input, int negative, int positive) {
		return (SimInput.held(input, positive) ? MOVE_SPEED : 0) - (SimInput.held(input, negative) ? MOVE_SPEED : 0);
	}

	private static float homing(float distance) {
		return Math.clamp(distance * 0.12F, -MOVE_SPEED, MOVE_SPEED);
	}

	private void enter(Phase next) {
		phase = next;
		phaseFrames = 0;
	}

	private void moveGantry(float targetX, float targetZ) {
		float oldX = speedX;
		float oldZ = speedZ;
		speedX += Math.clamp(targetX - speedX, -MOVE_ACCELERATION, MOVE_ACCELERATION);
		speedZ += Math.clamp(targetZ - speedZ, -MOVE_ACCELERATION, MOVE_ACCELERATION);
		x += speedX;
		z += speedZ;
		if (x < RANGE_MIN || x > RANGE_MAX) {
			x = Math.clamp(x, RANGE_MIN, RANGE_MAX);
			speedX = 0;
		}
		if (z < RANGE_MIN || z > RANGE_MAX) {
			z = Math.clamp(z, RANGE_MIN, RANGE_MAX);
			speedZ = 0;
		}
		// The claw hangs from a cable: gantry acceleration feeds a damped pendulum.
		float length = 1 + (TOP_Y - y) * 0.06F;
		swingSpeedX += -swingX * 0.0085F / length - swingSpeedX * 0.022F - (speedX - oldX) * 0.9F;
		swingSpeedZ += -swingZ * 0.0085F / length - swingSpeedZ * 0.022F - (speedZ - oldZ) * 0.9F;
		swingX += swingSpeedX;
		swingZ += swingSpeedZ;
	}

	private boolean touchesPrize() {
		for (PrizePit.Prize prize : pit.prizes()) {
			float dx = prize.x - clawX();
			float dz = prize.z - clawZ();
			// The palm stops when it presses onto a prize directly below.
			if (dx * dx + dz * dz < 3.2F && y - GRIP_DROP <= prize.y - 0.25F) {
				return true;
			}
		}
		return false;
	}

	private void closeClaw() {
		grip = Math.min(1, phaseFrames / (float) CLOSE_FRAMES);
		if (phaseFrames != CLOSE_FRAMES) {
			return;
		}
		PrizePit.Prize best = null;
		float bestDistance = GRAB_RADIUS;
		for (PrizePit.Prize prize : pit.prizes()) {
			float dx = prize.x - clawX();
			float dy = (prize.y - (y - GRIP_DROP)) * 0.8F;
			float dz = prize.z - clawZ();
			float distance = (float) Math.sqrt(dx * dx + dy * dy + dz * dz);
			if (distance < bestDistance) {
				bestDistance = distance;
				best = prize;
			}
		}
		if (best == null) {
			emit(Cue.CLAW_CLOSE_EMPTY, clawX(), y, clawZ(), 0);
			enter(Phase.LIFT);
			return;
		}
		held = best;
		quality = 1 - bestDistance / GRAB_RADIUS;
		awaitingVerdict = true;
	}

	/** True once a prize is between the fingers and the server must decide whether the grip lasts. */
	@Override
	public boolean stalled() {
		return awaitingVerdict;
	}

	/** Delivers the server's verdict: {@link #NO_SLIP}, or how many frames into the carry the prize slips. */
	public void resolveGrip(int slipFrame) {
		if (!awaitingVerdict) {
			return;
		}
		this.slipFrame = slipFrame;
		awaitingVerdict = false;
		carriedFrames = 0;
		pit.wake();
		enter(Phase.LIFT);
	}

	private void carry() {
		if (held == null) {
			return;
		}
		carriedFrames++;
		if (slipFrame != NO_SLIP && carriedFrames >= slipFrame) {
			emit(Cue.CLAW_SLIP, held.x, held.y, held.z, 0);
			dropHeld();
			grip = 0.75F;
		}
	}

	private void dropHeld() {
		if (held != null) {
			held.vx = speedX;
			held.vy = 0;
			held.vz = speedZ;
			falling = held;
			fallSpeed = 0;
			held = null;
			pit.wake();
		}
	}

	public PrizePit pit() {
		return pit;
	}

	public Phase phase() {
		return phase;
	}

	/** How centred the grab was, 0 to 1. */
	public float quality() {
		return quality;
	}

	public PrizePit.Prize held() {
		return held;
	}

	/** Stock slots of the prizes that fell down the chute this turn. */
	public List<Integer> wonSlots() {
		return wonSlots;
	}

	public int secondsLeft() {
		return phase == Phase.AIM ? Math.max(0, (aimFrames - phaseFrames + 59) / 60) : 0;
	}

	public float gantryX() {
		return x;
	}

	public float gantryZ() {
		return z;
	}

	public float clawX() {
		return x + swingX;
	}

	public float clawZ() {
		return z + swingZ;
	}

	public float clawY() {
		return y;
	}

	/** Finger closure, 0 open to 1 closed. */
	public float grip() {
		return grip;
	}

	public boolean moving() {
		return Math.abs(speedX) + Math.abs(speedZ) > 0.02F || phase == Phase.LOWER || phase == Phase.LIFT;
	}

	public List<PrizePit.Prize> prizes() {
		return pit.prizes();
	}
}
