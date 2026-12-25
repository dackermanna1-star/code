package dev.arcadecraft.sim;

import java.util.ArrayList;
import java.util.List;

/**
 * Basketball lane with rigid-ball physics. Coordinates are model pixels in machine space: the lane is
 * 16 wide (x), 48 tall (y) and 48 deep, with the player standing beyond z = 48.
 */
public final class HoopsSim extends ArcadeSim {
	public static final int BALLS = 5;
	public static final float BALL_RADIUS = 1.8F;
	public static final float HOOP_Y = 34;
	public static final float HOOP_Z = 8.6F;
	public static final float BOARD_FRONT = 4.2F;
	public static final float BOARD_BACK = 3.0F;
	public static final float BOARD_HALF_WIDTH = 5.6F;
	public static final float BOARD_BOTTOM = 32.5F;
	public static final float BOARD_TOP = 42.5F;
	public static final float RIM_TUBE = 0.35F;

	public static final int COUNTDOWN_FRAMES = 3 * 60;
	public static final int PLAY_FRAMES = 60 * 60;
	private static final int OUTRO_FRAMES = 100;
	private static final int STAGE_FRAMES = 15 * 60;
	private static final int BONUS_FRAMES = 15 * 60;

	private static final float WALL_MIN_X = 1.5F + BALL_RADIUS;
	private static final float WALL_MAX_X = 14.5F - BALL_RADIUS;
	private static final float WALL_MIN_Z = 2.0F + BALL_RADIUS;
	private static final float WALL_MAX_Z = 46.0F - BALL_RADIUS;
	/** The return ramp rises from the ball tray to the back wall. */
	private static final float RAMP_FRONT_Y = 11;
	private static final float RAMP_BACK_Y = 17;
	private static final float RAMP_SLOPE = (RAMP_BACK_Y - RAMP_FRONT_Y) / 44F;

	private static final float GRAVITY = 0.0361F;
	private static final int SUBSTEPS = 2;
	private static final float HAND_Y = 18;
	private static final float HAND_Z = 43.5F;
	private static final int CHARGE_FRAMES = 60;
	private static final float MIN_THROW = 1.15F;
	private static final float MAX_THROW = 1.63F;
	private static final float MAX_YAW = 0.16F;
	private static final float[] SWAY = {0, 1.7F, 2.2F, 2.6F};
	private static final float[] SWAY_SPEED = {0, 0.022F, 0.031F, 0.042F};

	private final Difficulty difficulty;
	private final List<Ball> balls = new ArrayList<>();
	private float aimX = 0.5F;
	private float aimY = 0.5F;
	private Ball held;
	private int charge;
	private boolean reaching;
	private float hoopX = 8;
	private float swayPhase;
	private float swayAmount;
	private int streak;
	private int baskets;
	private int shotsTaken;
	private int netShake;

	public HoopsSim(Difficulty difficulty) {
		this.difficulty = difficulty;
		for (int i = 0; i < BALLS; i++) {
			// Two rows waiting in the tray; the pyramid settles during the countdown.
			float x = i < 3 ? 3.7F + i * 4.3F : 5.9F + (i - 3) * 4.3F;
			float z = i < 3 ? WALL_MAX_Z : WALL_MAX_Z - 3.9F;
			balls.add(new Ball(x, rampY(z) + BALL_RADIUS, z));
		}
	}

	private static float rampY(float z) {
		return RAMP_FRONT_Y + (46 - z) * RAMP_SLOPE;
	}

	@Override
	protected void update(int input, int pressed) {
		aimX = SimInput.axisX(input);
		aimY = SimInput.axisY(input);
		int frame = frame();
		if (netShake > 0) {
			netShake--;
		}
		if (frame < COUNTDOWN_FRAMES) {
			if (frame % 60 == 0) {
				emit(Cue.COUNTDOWN, 0, 0, 0, 3 - frame / 60);
			}
			simulateBalls();
			return;
		}
		int elapsed = frame - COUNTDOWN_FRAMES;
		if (elapsed == 0) {
			emit(Cue.COUNTDOWN, 0, 0, 0, 0);
		}
		if (elapsed == PLAY_FRAMES) {
			emit(Cue.TIME_UP);
			if (held != null) {
				held.vz = 0.1F;
				held = null;
			}
		}
		if (elapsed >= PLAY_FRAMES + OUTRO_FRAMES) {
			finish();
			return;
		}
		moveHoop(elapsed < PLAY_FRAMES);
		if (elapsed < PLAY_FRAMES) {
			handleThrow(input, pressed);
		}
		simulateBalls();
	}

	/** Lane stage 0-3: the hoop starts to sway and speeds up every 15 seconds. */
	public int stage() {
		int stage = Math.clamp((frame() - COUNTDOWN_FRAMES) / STAGE_FRAMES, 0, 3);
		return difficulty.ordinal() >= Difficulty.HARD.ordinal() ? Math.max(1, stage) : stage;
	}

	private void moveHoop(boolean playing) {
		float target = playing ? SWAY[stage()] * (difficulty == Difficulty.EASY ? 0.7F : 1) : 0;
		swayAmount += Math.clamp(target - swayAmount, -0.02F, 0.02F);
		swayPhase += SWAY_SPEED[stage()] * difficulty.speed();
		hoopX = 8 + (float) StrictMath.sin(swayPhase) * swayAmount;
	}

	private void handleThrow(int input, int pressed) {
		if (held == null) {
			// Pressing while every ball is still rolling back takes the next one that arrives.
			reaching = SimInput.held(input, SimInput.A) && (reaching || (pressed & SimInput.A) != 0);
			if (reaching) {
				held = nearestBall();
				if (held != null) {
					reaching = false;
					charge = 0;
					emit(Cue.BALL_PICKUP, held.x, held.y, held.z, 0);
				}
			}
			return;
		}
		if (SimInput.held(input, SimInput.B)) {
			held.reset();
			held = null;
			return;
		}
		if (SimInput.held(input, SimInput.A)) {
			charge++;
			return;
		}
		if (charge < 4) {
			charge++;
			return;
		}
		launch();
	}

	private Ball nearestBall() {
		Ball best = null;
		for (Ball ball : balls) {
			if (ball.z > 34 && ball.y < rampY(ball.z) + BALL_RADIUS + 3 && (best == null || ball.z > best.z)) {
				best = ball;
			}
		}
		return best;
	}

	private void launch() {
		float loft = loft();
		float power = MIN_THROW + (MAX_THROW - MIN_THROW) * chargeLevel();
		float ideal = idealSpeed(loft);
		float assist = switch (difficulty) {
			case EASY -> 0.6F;
			case NORMAL -> 0.35F;
			case HARD -> 0.15F;
			case EXPERT -> 0;
		};
		if (Math.abs(ideal - power) < 0.12F) {
			power += (ideal - power) * assist;
		}
		float yaw = (aimX - 0.5F) * 2 * MAX_YAW;
		float horizontal = (float) StrictMath.cos(loft) * power;
		held.x = 8;
		held.y = HAND_Y;
		held.z = HAND_Z;
		held.vx = (float) StrictMath.sin(yaw) * horizontal;
		held.vy = (float) StrictMath.sin(loft) * power;
		held.vz = -(float) StrictMath.cos(yaw) * horizontal;
		// Backspin looks right and fades on the first bounce.
		held.wx = 0.16F;
		held.wy = 0;
		held.wz = 0;
		held.live = true;
		held.clean = true;
		held.scored = false;
		shotsTaken++;
		emit(Cue.BALL_THROW, held.x, held.y, held.z, 0);
		held = null;
		charge = 0;
	}

	private float loft() {
		return 1.10F + (aimY - 0.5F) * 0.22F;
	}

	/**
	 * Point on the arc of a well-timed throw with the current aim, for the on-screen guide.
	 *
	 * @param time flight time in frames
	 * @return x, y and z in lane coordinates
	 */
	public float[] aimPoint(float time) {
		float loft = loft();
		float speed = idealSpeed(loft);
		float yaw = (aimX - 0.5F) * 2 * MAX_YAW;
		float horizontal = (float) StrictMath.cos(loft) * speed;
		return new float[] {
				8 + (float) StrictMath.sin(yaw) * horizontal * time,
				HAND_Y + (float) StrictMath.sin(loft) * speed * time - GRAVITY * time * time / 2,
				HAND_Z - (float) StrictMath.cos(yaw) * horizontal * time};
	}

	/** Launch speed that sends a ball from the hand through the middle of the hoop at a given loft. */
	private static float idealSpeed(float loft) {
		// Aim a touch past centre: a steep ball clears the front of the rim that way.
		float distance = HAND_Z - HOOP_Z + 0.25F;
		float rise = HOOP_Y - HAND_Y;
		float cos = (float) StrictMath.cos(loft);
		float tan = (float) StrictMath.tan(loft);
		return (float) Math.sqrt(GRAVITY * distance * distance / (2 * cos * cos * (distance * tan - rise)));
	}

	private void simulateBalls() {
		for (int step = 0; step < SUBSTEPS; step++) {
			for (Ball ball : balls) {
				if (ball != held) {
					moveBall(ball, 1F / SUBSTEPS);
				}
			}
			for (int i = 0; i < balls.size(); i++) {
				for (int j = i + 1; j < balls.size(); j++) {
					collide(balls.get(i), balls.get(j));
				}
			}
		}
		for (Ball ball : balls) {
			ball.spin();
		}
	}

	private void moveBall(Ball ball, float dt) {
		float previousY = ball.y;
		ball.vy -= GRAVITY * dt;
		ball.x += ball.vx * dt;
		ball.y += ball.vy * dt;
		ball.z += ball.vz * dt;

		if (ball.x < WALL_MIN_X) {
			ball.x = WALL_MIN_X;
			ball.vx = Math.abs(ball.vx) * 0.5F;
		} else if (ball.x > WALL_MAX_X) {
			ball.x = WALL_MAX_X;
			ball.vx = -Math.abs(ball.vx) * 0.5F;
		}
		if (ball.z < WALL_MIN_Z) {
			ball.z = WALL_MIN_Z;
			ball.vz = Math.abs(ball.vz) * 0.5F;
		} else if (ball.z > WALL_MAX_Z) {
			ball.z = WALL_MAX_Z;
			ball.vz = -Math.abs(ball.vz) * 0.25F;
		}
		collideBoard(ball);
		collideRim(ball);
		checkBasket(ball, previousY);
		collideRamp(ball);
	}

	private void collideBoard(Ball ball) {
		float cx = Math.clamp(ball.x, hoopX - BOARD_HALF_WIDTH, hoopX + BOARD_HALF_WIDTH);
		float cy = Math.clamp(ball.y, BOARD_BOTTOM, BOARD_TOP);
		float cz = Math.clamp(ball.z, BOARD_BACK, BOARD_FRONT);
		if (bounce(ball, cx, cy, cz, BALL_RADIUS, 0.62F) > 0.12F) {
			ball.clean = false;
			emit(Cue.BALL_BOARD, cx, cy, cz, 0);
		}
	}

	private void collideRim(Ball ball) {
		float dx = ball.x - hoopX;
		float dz = ball.z - HOOP_Z;
		float horizontal = (float) Math.sqrt(dx * dx + dz * dz);
		if (horizontal < 0.001F) {
			return;
		}
		float radius = rimRadius();
		float px = hoopX + dx / horizontal * radius;
		float pz = HOOP_Z + dz / horizontal * radius;
		float impact = bounce(ball, px, HOOP_Y, pz, BALL_RADIUS + RIM_TUBE, 0.55F);
		if (impact > 0.02F) {
			ball.clean = false;
			if (impact > 0.12F) {
				netShake = Math.max(netShake, 12);
				emit(Cue.BALL_RIM, px, HOOP_Y, pz, 0);
			}
		}
	}

	private void checkBasket(Ball ball, float previousY) {
		float dx = ball.x - hoopX;
		float dz = ball.z - HOOP_Z;
		float distance = dx * dx + dz * dz;
		float radius = rimRadius() - 0.5F;
		if (ball.live && !ball.scored && previousY >= HOOP_Y && ball.y < HOOP_Y && ball.vy < 0 && distance < radius * radius) {
			ball.scored = true;
			scoreBasket(ball);
		}
		if (ball.scored && ball.y < HOOP_Y && ball.y > HOOP_Y - 6 && distance < 16) {
			// The net kills sideways speed and funnels the ball down.
			ball.vx = ball.vx * 0.86F - dx * 0.01F;
			ball.vz = ball.vz * 0.86F - dz * 0.01F;
			ball.vy = Math.max(ball.vy, -0.7F);
		}
	}

	private void scoreBasket(Ball ball) {
		baskets++;
		streak++;
		netShake = 30;
		int points = 2;
		if (ball.clean) {
			points++;
		}
		if (onFire()) {
			points++;
		}
		if (bonusTime()) {
			points *= 2;
		}
		addScore(points);
		emit(ball.clean ? Cue.HOOP_SWISH : Cue.HOOP_SCORE, hoopX, HOOP_Y, HOOP_Z, points);
		if (streak == 3) {
			emit(Cue.HOOP_STREAK, hoopX, HOOP_Y + 6, HOOP_Z, 0);
		}
	}

	private void collideRamp(Ball ball) {
		float floor = rampY(ball.z) + BALL_RADIUS;
		if (ball.y >= floor) {
			return;
		}
		ball.y = floor;
		// Unit normal of the ramp plane y = front + (46 - z) * slope.
		float length = (float) Math.sqrt(1 + RAMP_SLOPE * RAMP_SLOPE);
		float ny = 1 / length;
		float nz = RAMP_SLOPE / length;
		float into = ball.vy * ny + ball.vz * nz;
		if (into < 0) {
			float restitution = into < -0.12F ? 0.52F : 0;
			if (into < -0.2F) {
				emit(Cue.BALL_BOUNCE, ball.x, ball.y, ball.z, 0);
			}
			ball.vy -= (1 + restitution) * into * ny;
			ball.vz -= (1 + restitution) * into * nz;
			ball.vx *= 0.985F;
		}
		ball.vz *= 0.999F;
		ball.vx *= 0.99F;
		ball.wx = ball.vz / BALL_RADIUS;
		ball.wz = -ball.vx / BALL_RADIUS;
		if (ball.live) {
			ball.live = false;
			if (!ball.scored) {
				streak = 0;
			}
		}
	}

	/** Resolves a ball against a point obstacle and returns the approach speed (0 when not touching). */
	private static float bounce(Ball ball, float px, float py, float pz, float reach, float restitution) {
		float nx = ball.x - px;
		float ny = ball.y - py;
		float nz = ball.z - pz;
		float distance = nx * nx + ny * ny + nz * nz;
		if (distance >= reach * reach || distance < 1.0E-6F) {
			return 0;
		}
		distance = (float) Math.sqrt(distance);
		nx /= distance;
		ny /= distance;
		nz /= distance;
		ball.x = px + nx * reach;
		ball.y = py + ny * reach;
		ball.z = pz + nz * reach;
		float into = ball.vx * nx + ball.vy * ny + ball.vz * nz;
		if (into >= 0) {
			return 0;
		}
		ball.vx -= (1 + restitution) * into * nx;
		ball.vy -= (1 + restitution) * into * ny;
		ball.vz -= (1 + restitution) * into * nz;
		return -into;
	}

	private void collide(Ball a, Ball b) {
		if (a == held || b == held) {
			return;
		}
		float nx = b.x - a.x;
		float ny = b.y - a.y;
		float nz = b.z - a.z;
		float distance = nx * nx + ny * ny + nz * nz;
		float reach = BALL_RADIUS * 2;
		if (distance >= reach * reach || distance < 1.0E-6F) {
			return;
		}
		distance = (float) Math.sqrt(distance);
		nx /= distance;
		ny /= distance;
		nz /= distance;
		float push = (reach - distance) / 2;
		a.x -= nx * push;
		a.y -= ny * push;
		a.z -= nz * push;
		b.x += nx * push;
		b.y += ny * push;
		b.z += nz * push;
		float closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny + (a.vz - b.vz) * nz;
		if (closing > 0) {
			float impulse = closing * 0.75F;
			a.vx -= nx * impulse;
			a.vy -= ny * impulse;
			a.vz -= nz * impulse;
			b.vx += nx * impulse;
			b.vy += ny * impulse;
			b.vz += nz * impulse;
		}
	}

	public float rimRadius() {
		return switch (difficulty) {
			case EASY -> 3.8F;
			case NORMAL -> 3.45F;
			case HARD -> 3.2F;
			case EXPERT -> 3.0F;
		};
	}

	public float hoopX() {
		return hoopX;
	}

	public List<Ball> balls() {
		return balls;
	}

	public boolean isHolding() {
		return held != null;
	}

	public boolean isHeld(Ball ball) {
		return ball == held;
	}

	/** Power meter position in {@code [0, 1]}; it bounces back and forth while the button is held. */
	public float chargeLevel() {
		int cycle = charge % (CHARGE_FRAMES * 2);
		return (cycle <= CHARGE_FRAMES ? cycle : CHARGE_FRAMES * 2 - cycle) / (float) CHARGE_FRAMES;
	}

	/** Where on the meter a perfect shot sits for the current loft. */
	public float idealCharge() {
		return Math.clamp((idealSpeed(loft()) - MIN_THROW) / (MAX_THROW - MIN_THROW), 0F, 1F);
	}

	/** Hard and expert lanes hide the perfect-shot marker. */
	public boolean showsIdealCharge() {
		return difficulty.ordinal() <= Difficulty.NORMAL.ordinal();
	}

	public float handX() {
		return 8 + (aimX - 0.5F) * 3;
	}

	public float handY() {
		return HAND_Y - 1.2F * chargeLevel();
	}

	public float handZ() {
		return HAND_Z + 1.5F * chargeLevel();
	}

	public float netShake() {
		return netShake / 30F;
	}

	public int streak() {
		return streak;
	}

	public boolean onFire() {
		return streak >= 3;
	}

	public boolean bonusTime() {
		int left = COUNTDOWN_FRAMES + PLAY_FRAMES - frame();
		return left <= BONUS_FRAMES && left > -120;
	}

	public int baskets() {
		return baskets;
	}

	public int shotsTaken() {
		return shotsTaken;
	}

	public int secondsLeft() {
		int left = COUNTDOWN_FRAMES + PLAY_FRAMES - Math.max(frame(), COUNTDOWN_FRAMES);
		return Math.max(0, (left + 59) / 60);
	}

	public boolean countingDown() {
		return frame() < COUNTDOWN_FRAMES;
	}

	/** A basketball. Orientation is kept as a quaternion purely for rendering. */
	public static final class Ball {
		private final float homeX;
		private final float homeY;
		private final float homeZ;
		private float x;
		private float y;
		private float z;
		private float vx;
		private float vy;
		private float vz;
		private float wx;
		private float wy;
		private float wz;
		private float qx;
		private float qy;
		private float qz;
		private float qw = 1;
		private boolean live;
		private boolean clean;
		private boolean scored;

		private Ball(float x, float y, float z) {
			this.homeX = x;
			this.homeY = y;
			this.homeZ = z;
			reset();
		}

		private void reset() {
			x = homeX;
			y = homeY + 1;
			z = homeZ;
			vx = vy = vz = 0;
			live = false;
		}

		private void spin() {
			// First-order quaternion integration, renormalised every frame.
			float nx = qx + 0.5F * (wx * qw + wy * qz - wz * qy);
			float ny = qy + 0.5F * (wy * qw + wz * qx - wx * qz);
			float nz = qz + 0.5F * (wz * qw + wx * qy - wy * qx);
			float nw = qw - 0.5F * (wx * qx + wy * qy + wz * qz);
			float length = (float) Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw);
			qx = nx / length;
			qy = ny / length;
			qz = nz / length;
			qw = nw / length;
		}

		public float x() {
			return x;
		}

		public float y() {
			return y;
		}

		public float z() {
			return z;
		}

		public float vx() {
			return vx;
		}

		public float vy() {
			return vy;
		}

		public float vz() {
			return vz;
		}

		public float qx() {
			return qx;
		}

		public float qy() {
			return qy;
		}

		public float qz() {
			return qz;
		}

		public float qw() {
			return qw;
		}
	}
}
