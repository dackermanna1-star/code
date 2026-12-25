package dev.arcadecraft.sim.cabinet;

import dev.arcadecraft.sim.Cue;
import dev.arcadecraft.sim.Difficulty;
import dev.arcadecraft.sim.PixelCanvas;
import dev.arcadecraft.sim.SimInput;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;

/** Brick breaker with ore bricks, chain-reacting TNT, combos and falling power-ups. */
final class BrickBlaster extends MiniGame {
	private static final int COLUMNS = 10;
	private static final int ROWS = 7;
	private static final int BRICK_W = 16;
	private static final int BRICK_H = 7;
	private static final int TOP = 17;
	private static final int PADDLE_Y = 110;
	private static final int BALL = 4;
	private static final int MAX_BALLS = 6;

	private static final int EMPTY = 0;
	private static final int CLAY = 1;
	private static final int STONE = 2;
	private static final int CRACKED = 3;
	private static final int GOLD = 4;
	private static final int TNT = 5;
	private static final int OBSIDIAN = 6;

	private static final int[] CLAY_COLORS = {
			0xFFE04848, 0xFFE88838, 0xFFE8D040, 0xFF58C850, 0xFF40B8D8, 0xFF5070E0, 0xFFA858D8
	};

	private final int[] bricks = new int[COLUMNS * ROWS];
	private final List<Ball> balls = new ArrayList<>();
	private final List<Capsule> capsules = new ArrayList<>();
	private float paddleX = WIDTH / 2F;
	private float paddleWidth = 26;
	private int wideFrames;
	private int fireFrames;
	private int slowFrames;
	private int combo;
	private int remaining;
	private int intermission;
	private int serveFrames;
	private int stallFrames;

	BrickBlaster(long seed, GameMode mode, Difficulty difficulty) {
		super(seed, mode, difficulty);
		buildLevel();
		serve();
	}

	private void buildLevel() {
		remaining = 0;
		int pattern = (level - 1) % 6;
		int rows = Math.min(ROWS, 4 + level / 2);
		for (int row = 0; row < ROWS; row++) {
			for (int column = 0; column < COLUMNS; column++) {
				boolean filled = row < rows && switch (pattern) {
					case 1 -> (row + column) % 2 == 0;
					case 2 -> Math.abs(column * 2 - 9) <= 3 + row * 2;
					case 3 -> column % 5 != 2 || row == 0;
					case 4 -> column == 0 || column == 9 || row == 0 || row == rows - 1 || (column > 2 && column < 7 && row > 1);
					case 5 -> (column + row) % 4 != 3;
					default -> true;
				};
				int type = EMPTY;
				if (filled) {
					float roll = random.nextFloat();
					type = CLAY;
					if (roll < 0.05F) {
						type = GOLD;
					} else if (roll < 0.12F) {
						type = TNT;
					} else if (roll < 0.12F + Math.min(0.4F, 0.06F * level)) {
						type = STONE;
					}
				} else if (level > 3 && row == 2 && column % 3 == 1) {
					type = OBSIDIAN;
				}
				bricks[row * COLUMNS + column] = type;
				if (type != EMPTY && type != OBSIDIAN) {
					remaining++;
				}
			}
		}
		showBanner("LEVEL " + level, 70);
	}

	private void serve() {
		balls.clear();
		capsules.clear();
		Ball ball = new Ball(paddleX, PADDLE_Y - 3, 0, 0);
		ball.held = true;
		balls.add(ball);
		combo = 0;
		serveFrames = 0;
		stallFrames = 0;
	}

	private float ballSpeed() {
		float speed = 1.45F * (0.7F + 0.3F * pace) * (1 + 0.06F * Math.min(level - 1, 10));
		return Math.min(3.2F, slowFrames > 0 ? speed * 0.65F : speed);
	}

	@Override
	protected void tick(int input, int pressed) {
		if (wideFrames > 0) {
			wideFrames--;
		}
		if (fireFrames > 0) {
			fireFrames--;
		}
		if (slowFrames > 0) {
			slowFrames--;
		}
		float targetWidth = wideFrames > 0 ? 40 : 26;
		paddleWidth += Math.clamp(targetWidth - paddleWidth, -0.8F, 0.8F);
		if (SimInput.held(input, SimInput.LEFT)) {
			paddleX -= 2.5F;
		}
		if (SimInput.held(input, SimInput.RIGHT)) {
			paddleX += 2.5F;
		}
		paddleX = Math.clamp(paddleX, paddleWidth / 2 + 1, WIDTH - paddleWidth / 2 - 1);

		if (intermission > 0) {
			if (--intermission == 0) {
				level++;
				buildLevel();
				serve();
			}
			return;
		}
		serveFrames++;
		for (Ball ball : balls) {
			if (ball.held) {
				ball.x = paddleX;
				ball.y = PADDLE_Y - 3;
				if ((pressed & (SimInput.A | SimInput.UP)) != 0 || serveFrames > 420) {
					ball.held = false;
					launch(ball, random.range(-0.5F, 0.5F));
					emit(Cue.SHOOT);
				}
			}
		}
		moveBalls();
		updateCapsules();
		if (remaining == 0 && !isEnding()) {
			score(250 + 50 * level);
			emit(Cue.LEVEL_UP);
			showBanner("CLEARED!", 80);
			intermission = 90;
		}
	}

	private void launch(Ball ball, float angle) {
		ball.vx = (float) StrictMath.sin(angle) * ballSpeed();
		ball.vy = -(float) StrictMath.cos(angle) * ballSpeed();
	}

	private void moveBalls() {
		stallFrames++;
		float speed = ballSpeed();
		for (Iterator<Ball> it = balls.iterator(); it.hasNext(); ) {
			Ball ball = it.next();
			if (ball.held) {
				continue;
			}
			float length = (float) Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
			ball.vx *= speed / length;
			ball.vy *= speed / length;
			// Two sub-steps keep the ball from tunnelling through 7px bricks at top speed.
			for (int i = 0; i < 2; i++) {
				moveAxis(ball, true);
				moveAxis(ball, false);
			}
			if (ball.y > HEIGHT + 4) {
				it.remove();
			}
		}
		if (stallFrames > 1500) {
			// Nudge balls caught in an endless loop between unbreakable bricks.
			for (Ball ball : balls) {
				ball.vx += random.range(-0.4F, 0.4F);
			}
			stallFrames = 1200;
		}
		if (balls.isEmpty()) {
			loseLife();
			if (!isEnding()) {
				serve();
			}
		}
	}

	private void moveAxis(Ball ball, boolean horizontal) {
		float half = BALL / 2F;
		if (horizontal) {
			ball.x += ball.vx / 2;
			if (ball.x < half) {
				ball.x = half;
				ball.vx = Math.abs(ball.vx);
				emit(Cue.BOUNCE);
			} else if (ball.x > WIDTH - half) {
				ball.x = WIDTH - half;
				ball.vx = -Math.abs(ball.vx);
				emit(Cue.BOUNCE);
			}
		} else {
			ball.y += ball.vy / 2;
			if (ball.y < HUD_HEIGHT + half) {
				ball.y = HUD_HEIGHT + half;
				ball.vy = Math.abs(ball.vy);
				emit(Cue.BOUNCE);
			}
			if (ball.vy > 0 && ball.y + half >= PADDLE_Y && ball.y < PADDLE_Y + 4
					&& Math.abs(ball.x - paddleX) < paddleWidth / 2 + half) {
				float offset = Math.clamp((ball.x - paddleX) / (paddleWidth / 2), -1F, 1F);
				launch(ball, offset * 1.05F);
				ball.y = PADDLE_Y - half;
				combo = 0;
				emit(Cue.BOUNCE);
			}
		}
		int column = Math.floorDiv((int) StrictMath.floor(ball.x + Math.signum(ball.vx) * (horizontal ? half : 0)), BRICK_W);
		int row = Math.floorDiv((int) StrictMath.floor(ball.y + Math.signum(ball.vy) * (horizontal ? 0 : half)) - TOP, BRICK_H);
		if (column < 0 || row < 0 || column >= COLUMNS || row >= ROWS || bricks[row * COLUMNS + column] == EMPTY) {
			return;
		}
		int type = bricks[row * COLUMNS + column];
		strike(column, row);
		if (fireFrames == 0 || type == OBSIDIAN) {
			if (horizontal) {
				ball.x -= ball.vx / 2;
				ball.vx = -ball.vx;
			} else {
				ball.y -= ball.vy / 2;
				ball.vy = -ball.vy;
			}
		}
	}

	private void strike(int column, int row) {
		int index = row * COLUMNS + column;
		int type = bricks[index];
		if (type == OBSIDIAN) {
			emit(Cue.BOUNCE);
			return;
		}
		stallFrames = 0;
		if (type == STONE && fireFrames == 0) {
			bricks[index] = CRACKED;
			score(5);
			emit(Cue.BRICK, 0, 0, 0, 0);
			return;
		}
		destroy(column, row, type);
	}

	private void destroy(int column, int row, int type) {
		bricks[row * COLUMNS + column] = EMPTY;
		remaining--;
		combo++;
		float x = column * BRICK_W + BRICK_W / 2F;
		float y = TOP + row * BRICK_H + BRICK_H / 2F;
		int points = (type == GOLD ? 100 : type == CRACKED || type == STONE ? 25 : 10) + Math.min(combo - 1, 20) * 2;
		score(points);
		if (type == GOLD || combo % 5 == 0) {
			popup(x, y, "+" + points, 0xFFFFE04A);
		}
		burst(x, y, brickColor(type, row), 8, 1.0F);
		emit(Cue.BRICK, 0, 0, 0, Math.min(combo, 12));
		if (type == TNT) {
			emit(Cue.EXPLODE);
			burst(x, y, 0xFFFFE04A, 24, 2.0F);
			for (int dy = -1; dy <= 1; dy++) {
				for (int dx = -1; dx <= 1; dx++) {
					int nc = column + dx;
					int nr = row + dy;
					if (nc >= 0 && nr >= 0 && nc < COLUMNS && nr < ROWS) {
						int neighbour = bricks[nr * COLUMNS + nc];
						if (neighbour != EMPTY && neighbour != OBSIDIAN) {
							destroy(nc, nr, neighbour);
						}
					}
				}
			}
		} else if (random.chance(type == GOLD ? 0.6F : 0.12F) && capsules.size() < 4) {
			int roll = random.nextInt(20);
			char kind = roll < 6 ? 'W' : roll < 11 ? 'M' : roll < 15 ? 'S' : roll < 19 ? 'F' : 'L';
			capsules.add(new Capsule(x, y, kind));
		}
	}

	private void updateCapsules() {
		for (Iterator<Capsule> it = capsules.iterator(); it.hasNext(); ) {
			Capsule capsule = it.next();
			capsule.y += 0.6F;
			if (capsule.y > PADDLE_Y - 3 && capsule.y < PADDLE_Y + 6 && Math.abs(capsule.x - paddleX) < paddleWidth / 2 + 5) {
				it.remove();
				collect(capsule.kind);
			} else if (capsule.y > HEIGHT + 4) {
				it.remove();
			}
		}
	}

	private void collect(char kind) {
		emit(Cue.POWER_UP);
		score(20);
		String name = switch (kind) {
			case 'W' -> {
				wideFrames = 900;
				yield "WIDE";
			}
			case 'S' -> {
				slowFrames = 600;
				yield "SLOW";
			}
			case 'F' -> {
				fireFrames = 360;
				yield "FIREBALL";
			}
			case 'L' -> {
				gainLife();
				yield "EXTRA LIFE";
			}
			default -> {
				List<Ball> extra = new ArrayList<>();
				for (Ball ball : balls) {
					if (!ball.held && balls.size() + extra.size() + 2 <= MAX_BALLS) {
						extra.add(new Ball(ball.x, ball.y, ball.vx - 0.6F, -Math.abs(ball.vy)));
						extra.add(new Ball(ball.x, ball.y, ball.vx + 0.6F, -Math.abs(ball.vy)));
					}
				}
				balls.addAll(extra);
				yield "MULTIBALL";
			}
		};
		popup(paddleX, PADDLE_Y - 10, name, 0xFFFFFFFF);
	}

	@Override
	public int demoInput() {
		Ball lowest = null;
		for (Ball ball : balls) {
			if (ball.vy >= 0 && (lowest == null || ball.y > lowest.y)) {
				lowest = ball;
			}
		}
		int input = frame() % 30 == 0 ? SimInput.A : 0;
		float target = lowest != null ? lowest.x + (float) StrictMath.sin(frame() * 0.02) * 8 : paddleX;
		if (target < paddleX - 3) {
			input |= SimInput.LEFT;
		} else if (target > paddleX + 3) {
			input |= SimInput.RIGHT;
		}
		return input;
	}

	private static int brickColor(int type, int row) {
		return switch (type) {
			case STONE, CRACKED -> 0xFF8C929C;
			case GOLD -> 0xFFFFD83C;
			case TNT -> 0xFFE03828;
			case OBSIDIAN -> 0xFF2C1C48;
			default -> CLAY_COLORS[row % CLAY_COLORS.length];
		};
	}

	@Override
	protected void draw(PixelCanvas canvas) {
		canvas.gradient(0, HEIGHT, 0xFF0C1430, 0xFF281838);
		for (int y = HUD_HEIGHT; y < HEIGHT; y += 10) {
			for (int x = (y / 10 % 2) * 10; x < WIDTH; x += 20) {
				canvas.fill(x, y, 10, 10, PixelCanvas.mix(0xFF101A3C, 0xFF301E44, y / (float) HEIGHT));
			}
		}
		for (int row = 0; row < ROWS; row++) {
			for (int column = 0; column < COLUMNS; column++) {
				int type = bricks[row * COLUMNS + column];
				if (type != EMPTY) {
					drawBrick(canvas, column * BRICK_W, TOP + row * BRICK_H, type, row);
				}
			}
		}
		for (Capsule capsule : capsules) {
			int x = Math.round(capsule.x) - 5;
			int y = Math.round(capsule.y) - 4;
			int color = switch (capsule.kind) {
				case 'W' -> 0xFF2C78E0;
				case 'M' -> 0xFFB040D0;
				case 'S' -> 0xFF28A048;
				case 'F' -> 0xFFE05820;
				default -> 0xFFE03860;
			};
			canvas.fill(x, y + 1, 11, 7, color);
			canvas.fill(x + 1, y, 9, 9, color);
			canvas.text(String.valueOf(capsule.kind), x + 3, y + 1, 0xFFFFFFFF);
		}
		int left = Math.round(paddleX - paddleWidth / 2);
		int width = Math.round(paddleWidth);
		canvas.fill(left, PADDLE_Y, width, 5, 0xFFB8C0CC);
		canvas.fill(left, PADDLE_Y, width, 1, 0xFFFFFFFF);
		canvas.fill(left, PADDLE_Y + 4, width, 1, 0xFF6C7484);
		canvas.fill(left, PADDLE_Y, 4, 5, 0xFFFF7840);
		canvas.fill(left + width - 4, PADDLE_Y, 4, 5, 0xFFFF7840);
		for (Ball ball : balls) {
			int x = Math.round(ball.x);
			int y = Math.round(ball.y);
			if (!ball.held) {
				int trail = fireFrames > 0 ? 0xFFFF7020 : 0xFF405888;
				canvas.disc(Math.round(ball.x - ball.vx * 3), Math.round(ball.y - ball.vy * 3), 1, trail);
			}
			canvas.disc(x, y, 2, fireFrames > 0 ? 0xFFFFB030 : 0xFFE8F0FF);
			canvas.pixel(x - 1, y - 1, 0xFFFFFFFF);
		}
		if (!balls.isEmpty() && balls.getFirst().held && intermission == 0 && frame() / 25 % 2 == 0) {
			canvas.textCentered("PRESS SPACE", WIDTH / 2, 92, 0xFFFFFFFF, 1);
		}
	}

	private static void drawBrick(PixelCanvas canvas, int x, int y, int type, int row) {
		int color = brickColor(type, row);
		canvas.fill(x, y, BRICK_W - 1, BRICK_H - 1, color);
		canvas.fill(x, y, BRICK_W - 1, 1, PixelCanvas.mix(color, 0xFFFFFFFF, 0.45F));
		canvas.fill(x, y + BRICK_H - 2, BRICK_W - 1, 1, PixelCanvas.mix(color, 0xFF000000, 0.4F));
		switch (type) {
			case CRACKED -> {
				canvas.fill(x + 6, y + 1, 1, 2, 0xFF3A4050);
				canvas.fill(x + 7, y + 3, 1, 2, 0xFF3A4050);
				canvas.fill(x + 8, y + 2, 3, 1, 0xFF3A4050);
			}
			case GOLD -> canvas.fill(x + 3, y + 2, 3, 1, 0xFFFFFFFF);
			case TNT -> {
				canvas.fill(x, y + 2, BRICK_W - 1, 2, 0xFFF4F4F4);
				canvas.fill(x + 6, y + 2, 3, 2, 0xFF202020);
			}
			case OBSIDIAN -> {
				canvas.pixel(x + 4, y + 2, 0xFF7A50C0);
				canvas.pixel(x + 10, y + 3, 0xFF7A50C0);
			}
			default -> {
			}
		}
	}

	private static final class Ball {
		private float x;
		private float y;
		private float vx;
		private float vy;
		private boolean held;

		private Ball(float x, float y, float vx, float vy) {
			this.x = x;
			this.y = y;
			this.vx = vx;
			this.vy = vy;
		}
	}

	private static final class Capsule {
		private final float x;
		private float y;
		private final char kind;

		private Capsule(float x, float y, char kind) {
			this.x = x;
			this.y = y;
			this.kind = kind;
		}
	}
}
