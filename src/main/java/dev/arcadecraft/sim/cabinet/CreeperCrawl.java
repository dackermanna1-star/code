package dev.arcadecraft.sim.cabinet;

import dev.arcadecraft.sim.Cue;
import dev.arcadecraft.sim.Difficulty;
import dev.arcadecraft.sim.PixelCanvas;
import dev.arcadecraft.sim.SimInput;
import dev.arcadecraft.sim.Sprite;
import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.Deque;

/** Snake: a creeper conga line that grows with every sack of gunpowder. */
final class CreeperCrawl extends MiniGame {
	private static final int CELL = 8;
	private static final int COLUMNS = WIDTH / CELL;
	private static final int ROWS = 13;
	private static final int TOP = HEIGHT - ROWS * CELL;
	private static final int[] DX = {1, 0, -1, 0};
	private static final int[] DY = {0, 1, 0, -1};
	private static final int FOOD_PER_LEVEL = 6;

	private static final Sprite HEAD = Sprite.of(
			"GggggggG", "gggggggg", "gkkggkkg", "gkkggkkg", "gggkkggg", "ggkkkkgg", "ggkggkgg", "GggggggG");
	private static final Sprite BODY = Sprite.of(
			".GggggG.", "GggGgggG", "ggggggGg", "gGgggggg", "ggggGggg", "ggGggggg", "GgggggGG", ".GggggG.");
	private static final Sprite GUNPOWDER = Sprite.of(
			"...ss...", "..sSSs..", "...ss...", "..sSSs..", ".sSsSSs.", ".SsSSsS.", ".sSSsSs.", "..SSSS..");
	private static final Sprite GOLDEN_APPLE = Sprite.of(
			"....N...", "...N.g..", ".yyyyyy.", "ywyyyyyY", "ywyyyyyY", "yyyyyyyY", ".yyyyyY.", "..YYYY..");
	private static final Sprite CACTUS = Sprite.of(
			".GggggG.", "wgGggGgw", ".gGggGg.", ".gGggGgw", "wgGggGg.", ".gGggGg.", ".gGggGgw", ".GggggG.");

	private final Deque<Integer> body = new ArrayDeque<>();
	private final boolean[] occupied = new boolean[COLUMNS * ROWS];
	private final boolean[] walls = new boolean[COLUMNS * ROWS];
	private final int[] turns = new int[2];
	private int queuedTurns;
	private int heading;
	private int grow;
	private int food = -1;
	private int golden = -1;
	private int goldenFrames;
	private int eaten;
	private int stepTimer;
	private int ready;

	CreeperCrawl(long seed, GameMode mode, Difficulty difficulty) {
		super(seed, mode, difficulty);
		reset();
		placeFood();
		showBanner("READY!", 60);
	}

	private void reset() {
		body.clear();
		Arrays.fill(occupied, false);
		int row = ROWS / 2;
		for (int i = 0; i < 4; i++) {
			int cell = row * COLUMNS + 4 + i;
			walls[cell] = false;
			body.addFirst(cell);
			occupied[cell] = true;
		}
		for (int i = 8; i < 13; i++) {
			walls[row * COLUMNS + i] = false;
		}
		heading = 0;
		grow = 0;
		queuedTurns = 0;
		stepTimer = 0;
		ready = 60;
	}

	private int randomFreeCell() {
		for (int tries = 0; tries < 400; tries++) {
			int cell = random.nextInt(occupied.length);
			if (!occupied[cell] && !walls[cell] && cell != food && cell != golden) {
				return cell;
			}
		}
		for (int cell = 0; cell < occupied.length; cell++) {
			if (!occupied[cell] && !walls[cell] && cell != food && cell != golden) {
				return cell;
			}
		}
		return -1;
	}

	private void placeFood() {
		food = -1;
		food = randomFreeCell();
	}

	private int stepInterval() {
		float cellsPerSecond = Math.min(17F, (5.5F + 0.7F * (level - 1)) * pace);
		return Math.max(3, Math.round(60 / cellsPerSecond));
	}

	@Override
	protected void tick(int input, int pressed) {
		if ((pressed & SimInput.RIGHT) != 0) {
			queueTurn(0);
		} else if ((pressed & SimInput.DOWN) != 0) {
			queueTurn(1);
		} else if ((pressed & SimInput.LEFT) != 0) {
			queueTurn(2);
		} else if ((pressed & SimInput.UP) != 0) {
			queueTurn(3);
		}
		if (golden >= 0 && --goldenFrames <= 0) {
			golden = -1;
		}
		if (ready > 0) {
			ready--;
			return;
		}
		if (++stepTimer >= stepInterval()) {
			stepTimer = 0;
			crawl();
		}
	}

	private void queueTurn(int turn) {
		int last = queuedTurns > 0 ? turns[queuedTurns - 1] : heading;
		if (queuedTurns < turns.length && turn != last && (turn + 2) % 4 != last) {
			turns[queuedTurns++] = turn;
		}
	}

	private void crawl() {
		if (queuedTurns > 0) {
			heading = turns[0];
			turns[0] = turns[1];
			queuedTurns--;
		}
		int head = body.getFirst();
		int x = head % COLUMNS + DX[heading];
		int y = head / COLUMNS + DY[heading];
		int next = y * COLUMNS + x;
		if (grow > 0) {
			grow--;
		} else {
			occupied[body.removeLast()] = false;
		}
		if (x < 0 || y < 0 || x >= COLUMNS || y >= ROWS || occupied[next] || walls[next]) {
			crash(head);
			return;
		}
		body.addFirst(next);
		occupied[next] = true;
		float px = x * CELL + CELL / 2F;
		float py = TOP + y * CELL + CELL / 2F;
		if (next == food) {
			int points = 10 + 2 * level;
			score(points);
			grow += 2;
			eaten++;
			emit(Cue.EAT);
			burst(px, py, 0xFFB8C0CC, 8, 0.9F);
			popup(px, py - 4, "+" + points, 0xFFFFFFFF);
			placeFood();
			if (eaten % 4 == 0 && golden < 0) {
				golden = randomFreeCell();
				goldenFrames = 420;
			}
			if (eaten % FOOD_PER_LEVEL == 0) {
				levelUp();
			}
		} else if (next == golden) {
			int points = 50 + goldenFrames / 8;
			score(points);
			golden = -1;
			emit(Cue.BONUS);
			burst(px, py, 0xFFFFE04A, 18, 1.3F);
			popup(px, py - 4, "+" + points, 0xFFFFE04A);
		}
	}

	private void levelUp() {
		level++;
		emit(Cue.LEVEL_UP);
		showBanner("LEVEL " + level, 45);
		int head = body.getFirst();
		for (int i = 0; i < 2; i++) {
			int cell = randomFreeCell();
			// Never drop a cactus right in front of the player.
			if (cell >= 0 && Math.abs(cell % COLUMNS - head % COLUMNS) + Math.abs(cell / COLUMNS - head / COLUMNS) > 5) {
				walls[cell] = true;
			}
		}
	}

	private void crash(int head) {
		for (int cell : body) {
			burst(cell % COLUMNS * CELL + 4, TOP + cell / COLUMNS * CELL + 4, 0xFF5BE05B, 3, 1.2F);
		}
		burst(head % COLUMNS * CELL + 4, TOP + head / COLUMNS * CELL + 4, 0xFFFF9030, 20, 1.8F);
		emit(Cue.EXPLODE);
		loseLife();
		if (!isEnding()) {
			reset();
			if (food >= 0 && occupied[food]) {
				placeFood();
			}
			if (golden >= 0 && occupied[golden]) {
				golden = -1;
			}
		}
	}

	@Override
	public int demoInput() {
		// Held for a few frames, so that a caller looking only once per tick cannot miss a turn.
		if (stepTimer < stepInterval() - 5 || body.isEmpty()) {
			return 0;
		}
		int head = body.getFirst();
		int hx = head % COLUMNS;
		int hy = head / COLUMNS;
		int target = golden >= 0 ? golden : food;
		int best = heading;
		int bestScore = Integer.MIN_VALUE;
		for (int turn = 0; turn < 4; turn++) {
			if ((turn + 2) % 4 == heading) {
				continue;
			}
			int x = hx + DX[turn];
			int y = hy + DY[turn];
			int value = -4 * (Math.abs(x - target % COLUMNS) + Math.abs(y - target / COLUMNS));
			int open = 0;
			for (int reach = 1; reach <= 5 && isOpen(hx + DX[turn] * reach, hy + DY[turn] * reach); reach++) {
				open++;
			}
			value += open == 0 ? -1000 : open;
			if (value > bestScore) {
				bestScore = value;
				best = turn;
			}
		}
		return best == heading ? 0 : switch (best) {
			case 0 -> SimInput.RIGHT;
			case 1 -> SimInput.DOWN;
			case 2 -> SimInput.LEFT;
			default -> SimInput.UP;
		};
	}

	private boolean isOpen(int x, int y) {
		return x >= 0 && y >= 0 && x < COLUMNS && y < ROWS && !occupied[y * COLUMNS + x] && !walls[y * COLUMNS + x];
	}

	@Override
	protected void draw(PixelCanvas canvas) {
		canvas.clear(0xFF08080F);
		for (int y = 0; y < ROWS; y++) {
			for (int x = 0; x < COLUMNS; x++) {
				canvas.fill(x * CELL, TOP + y * CELL, CELL, CELL, (x + y) % 2 == 0 ? 0xFF14281C : 0xFF182E20);
				if ((x * 31 + y * 17) % 13 == 0) {
					canvas.pixel(x * CELL + 3, TOP + y * CELL + 5, 0xFF2A4C34);
					canvas.pixel(x * CELL + 4, TOP + y * CELL + 4, 0xFF2A4C34);
				}
				if (walls[y * COLUMNS + x]) {
					canvas.sprite(CACTUS, x * CELL, TOP + y * CELL);
				}
			}
		}
		canvas.outline(0, TOP - 1, WIDTH, ROWS * CELL + 1, 0xFF3C7048);
		canvas.fill(0, HUD_HEIGHT, WIDTH, TOP - HUD_HEIGHT - 1, 0xFF08080F);
		int progress = eaten % FOOD_PER_LEVEL;
		canvas.fill(0, HUD_HEIGHT + 1, WIDTH * progress / FOOD_PER_LEVEL, 2, 0xFF5BE05B);
		if (food >= 0) {
			int bob = frame() / 16 % 2;
			canvas.sprite(GUNPOWDER, food % COLUMNS * CELL, TOP + food / COLUMNS * CELL - bob);
		}
		if (golden >= 0 && (goldenFrames > 120 || goldenFrames / 6 % 2 == 0)) {
			canvas.sprite(GOLDEN_APPLE, golden % COLUMNS * CELL, TOP + golden / COLUMNS * CELL);
		}
		if (isEnding() && lives == 0) {
			return;
		}
		boolean first = true;
		boolean blink = ready > 0 && ready / 6 % 2 == 0;
		for (int cell : body) {
			if (!blink) {
				canvas.sprite(first ? HEAD : BODY, cell % COLUMNS * CELL, TOP + cell / COLUMNS * CELL);
			}
			first = false;
		}
	}
}
