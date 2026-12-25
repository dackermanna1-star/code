package dev.arcadecraft.sim.cabinet;

import dev.arcadecraft.sim.Cue;
import dev.arcadecraft.sim.Difficulty;
import dev.arcadecraft.sim.PixelCanvas;
import dev.arcadecraft.sim.SimInput;
import dev.arcadecraft.sim.Sprite;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;

/** Endless mine run: leap boulders and broken track, duck under stalactites, grab gems. */
final class MinecartDash extends MiniGame {
	private static final int GROUND = 100;
	private static final int CART_X = 30;
	private static final int CART_W = 14;
	private static final int STAND_H = 17;
	private static final int DUCK_H = 9;
	private static final float GRAVITY = 0.21F;
	private static final float JUMP = -3.7F;

	private static final Sprite CART = Sprite.of(
			"SssssssssssssS",
			"sSSSSSSSSSSSSs",
			"SsDDDDDDDDDDsS",
			".SssssssssssS.",
			"..SSSSSSSSSS..");
	private static final Sprite RIDER = Sprite.of(
			".yyyyyy.",
			"yyywwyyy",
			"YYYYYYYY",
			".tktktt.",
			".ttttnt.",
			".bbbbbb.",
			"tbbbbbbt",
			".bbbbbb.");
	private static final Sprite BOULDER = Sprite.of(
			"...SSSS...", "..SssssS..", ".SsssSssS.", ".SssssssS.", "SssSssssDS", "SssssssDDS", "SsssSsDDDS", ".SDDDDDDS.");
	private static final Sprite TNT = Sprite.of(
			"....k.....", "...k......", "RrrrrrrrrR", "rRrRrRrRrr", "wwwwwwwwww", "wkwkkwkwkw", "wwwwwwwwww", "rrRrRrRrRr", "RrrrrrrrrR", "RRRRRRRRRR",
			"RrrrrrrrrR", "rRrRrRrRrr", "wwwwwwwwww", "wkwkkwkwkw", "wwwwwwwwww", "rrRrRrRrRr", "RrrrrrrrrR");
	private static final Sprite EMERALD = Sprite.of(
			"..gg..", ".gwgG.", "gwggGG", "ggggGG", ".gGGG.", "..GG..");
	private static final Sprite DIAMOND = Sprite.of(
			".cccc.", "cwccCC", "cccCCC", ".cCCC.", "..CC..", "......");

	private enum Kind {
		BOULDER, TNT, STALACTITE, GAP
	}

	private final List<Obstacle> obstacles = new ArrayList<>();
	private final List<Gem> gems = new ArrayList<>();
	private float distance;
	private float speed;
	private float y;
	private float velocity;
	private boolean ducking;
	private boolean airJump = true;
	private int coyote;
	private int jumpBuffer;
	private int invulnerable = 60;
	private float nextSpawn = 150;
	private int gemStreak;
	private float nextMilestone = 1500;
	private int falling;

	MinecartDash(long seed, GameMode mode, Difficulty difficulty) {
		super(seed, mode, difficulty);
		speed = 1.6F * pace;
		showBanner("GO!", 50);
	}

	@Override
	protected void tick(int input, int pressed) {
		if (invulnerable > 0) {
			invulnerable--;
		}
		speed = Math.min(4.4F, (1.55F + 0.16F * (level - 1)) * (0.6F + 0.4F * pace) * (mode == GameMode.TURBO ? 1.15F : 1));
		distance += speed;
		if ((int) (distance / 10) > (int) ((distance - speed) / 10)) {
			score(1);
		}
		if (distance > nextMilestone) {
			nextMilestone += 1500 + 250 * level;
			level++;
			score(50);
			emit(Cue.LEVEL_UP);
			showBanner("SPEED UP!", 50);
		}
		moveCart(input, pressed);
		scrollWorld();
		spawn();
	}

	private boolean overGap() {
		for (Obstacle obstacle : obstacles) {
			if (obstacle.kind == Kind.GAP && obstacle.x < CART_X + 4 && obstacle.x + obstacle.width > CART_X + CART_W - 4) {
				return true;
			}
		}
		return false;
	}

	private void moveCart(int input, int pressed) {
		if (falling > 0) {
			velocity += GRAVITY;
			y += velocity;
			if (--falling == 0) {
				y = -46;
				velocity = 0;
				invulnerable = 150;
			}
			return;
		}
		boolean grounded = y >= 0 && velocity >= 0;
		boolean gap = overGap() && invulnerable == 0;
		if (grounded && gap) {
			// Rolled into broken track.
			velocity = 1;
			falling = 34;
			crash();
			return;
		}
		coyote = grounded ? 6 : Math.max(0, coyote - 1);
		if ((pressed & (SimInput.A | SimInput.UP)) != 0) {
			jumpBuffer = 8;
		}
		boolean holdJump = (input & (SimInput.A | SimInput.UP)) != 0;
		if (jumpBuffer > 0) {
			jumpBuffer--;
			if (coyote > 0) {
				velocity = JUMP;
				coyote = 0;
				jumpBuffer = 0;
				airJump = true;
				emit(Cue.JUMP);
			} else if (airJump && !grounded && jumpBuffer == 7) {
				velocity = JUMP * 0.85F;
				airJump = false;
				jumpBuffer = 0;
				burst(CART_X + 7, GROUND + y, 0xFFFFFFFF, 8, 0.8F);
				emit(Cue.JUMP);
			}
		}
		ducking = SimInput.held(input, SimInput.DOWN);
		float gravity = velocity < 0 && !holdJump ? GRAVITY * 2 : GRAVITY;
		if (ducking && y < 0) {
			gravity = GRAVITY * 3;
		}
		velocity += gravity;
		y += velocity;
		if (y >= 0) {
			if (velocity > 2) {
				burst(CART_X + 7, GROUND, 0xFFFFC040, 5, 0.7F);
			}
			y = 0;
			velocity = 0;
			airJump = true;
		}
		if (y == 0 && frame() % 9 == 0) {
			burst(CART_X + 1, GROUND - 1, 0xFFFFA030, 1, 0.5F);
		}
	}

	private void scrollWorld() {
		int height = ducking ? DUCK_H : STAND_H;
		float top = GROUND + y - height;
		float bottom = GROUND + y;
		for (Iterator<Obstacle> it = obstacles.iterator(); it.hasNext(); ) {
			Obstacle obstacle = it.next();
			obstacle.x -= speed;
			if (obstacle.x + obstacle.width < -4) {
				it.remove();
				continue;
			}
			if (!obstacle.passed && obstacle.x + obstacle.width < CART_X) {
				obstacle.passed = true;
				if (!obstacle.hit) {
					score(5);
				}
			}
			if (obstacle.kind == Kind.GAP || invulnerable > 0 || falling > 0) {
				continue;
			}
			boolean overlapX = obstacle.x + 2 < CART_X + CART_W && obstacle.x + obstacle.width - 2 > CART_X;
			boolean overlapY = obstacle.kind == Kind.STALACTITE
					? top < GROUND - 12
					: bottom > GROUND - obstacle.height + 2;
			if (overlapX && overlapY) {
				obstacle.hit = true;
				invulnerable = 110;
				burst(CART_X + 7, GROUND + y - 6, 0xFFFF9030, 22, 1.6F);
				emit(Cue.EXPLODE);
				crash();
			}
		}
		for (Iterator<Gem> it = gems.iterator(); it.hasNext(); ) {
			Gem gem = it.next();
			gem.x -= speed;
			if (gem.x < -8) {
				it.remove();
				gemStreak = 0;
			} else if (falling == 0 && gem.x < CART_X + CART_W && gem.x + 6 > CART_X && gem.y < bottom && gem.y + 6 > top - 2) {
				it.remove();
				gemStreak++;
				int points = (gem.diamond ? 25 : 5) + Math.min(gemStreak, 10);
				score(points);
				popup(gem.x + 3, gem.y - 4, "+" + points, gem.diamond ? 0xFF50F0F0 : 0xFF5BE05B);
				emit(Cue.COIN, 0, 0, 0, Math.min(gemStreak, 12));
			}
		}
	}

	private void crash() {
		gemStreak = 0;
		loseLife();
	}

	private void spawn() {
		nextSpawn -= speed;
		if (nextSpawn > 0) {
			return;
		}
		float x = WIDTH + 8;
		int roll = random.nextInt(100);
		Kind kind = roll < 34 ? Kind.BOULDER : roll < 52 ? Kind.TNT : roll < 77 ? Kind.STALACTITE : Kind.GAP;
		if (level == 1 && kind == Kind.TNT) {
			kind = Kind.BOULDER;
		}
		Obstacle obstacle = switch (kind) {
			case BOULDER -> new Obstacle(kind, x, 10, 8);
			case TNT -> new Obstacle(kind, x, 10, 17);
			case STALACTITE -> new Obstacle(kind, x, 14 + random.nextInt(14), 0);
			case GAP -> new Obstacle(kind, x, Math.min(56, 24 + Math.round(speed * 5) + random.nextInt(8)), 0);
		};
		obstacles.add(obstacle);
		if (random.chance(0.75F)) {
			float center = x + obstacle.width / 2F;
			boolean low = kind == Kind.STALACTITE;
			int count = 5;
			for (int i = 0; i < count; i++) {
				float offset = (i - (count - 1) / 2F);
				float arc = low ? 0 : 26 - offset * offset * 4;
				gems.add(new Gem(center + offset * 11 - 3, GROUND - 9 - arc, i == 2 && random.chance(0.4F)));
			}
		}
		nextSpawn = obstacle.width + 62 + speed * random.between(18, 44);
	}

	@Override
	public int demoInput() {
		for (Obstacle obstacle : obstacles) {
			float ahead = obstacle.x - (CART_X + CART_W);
			if (obstacle.x + obstacle.width < CART_X - 2) {
				continue;
			}
			if (obstacle.kind == Kind.STALACTITE) {
				if (ahead < speed * 6) {
					return SimInput.DOWN;
				}
			} else if (ahead < speed * (obstacle.kind == Kind.TNT ? 14 : 8)) {
				return y == 0 && frame() % 2 == 0 && ahead < 0 ? 0 : SimInput.A;
			}
			break;
		}
		return 0;
	}

	@Override
	protected void draw(PixelCanvas canvas) {
		canvas.gradient(0, HEIGHT, 0xFF1A1420, 0xFF2C1E24);
		drawHills(canvas, 0.18F, 58, 0xFF261C30, 23);
		drawHills(canvas, 0.42F, 74, 0xFF342438, 11);
		drawSupports(canvas);
		for (int x = 0; x < WIDTH; x++) {
			int world = Math.floorMod(x + (int) distance, 4096);
			int depth = 3 + hash(world / 6) % 5;
			canvas.fill(x, HUD_HEIGHT, 1, depth + 2, 0xFF4A3A3C);
			canvas.pixel(x, HUD_HEIGHT + depth + 2, 0xFF5E4A48);
		}
		for (int x = 0; x < WIDTH; x++) {
			boolean broken = false;
			for (Obstacle obstacle : obstacles) {
				broken |= obstacle.kind == Kind.GAP && x >= obstacle.x && x < obstacle.x + obstacle.width;
			}
			int world = Math.floorMod(x + (int) distance, 4096);
			if (broken) {
				canvas.fill(x, GROUND + 2, 1, HEIGHT - GROUND - 2, 0xFF08060A);
				if (hash(world / 3) % 4 == 0) {
					canvas.pixel(x, HEIGHT - 2, 0xFFE05820);
				}
				canvas.fill(x, HEIGHT - 1, 1, 1, 0xFFFF9030);
				continue;
			}
			canvas.fill(x, GROUND + 3, 1, HEIGHT - GROUND - 3, hash(world / 4) % 3 == 0 ? 0xFF50403C : 0xFF463834);
			if (world % 10 < 5) {
				canvas.fill(x, GROUND + 2, 1, 3, 0xFF7A5230);
			}
			canvas.pixel(x, GROUND, 0xFFD0D8E0);
			canvas.pixel(x, GROUND + 1, 0xFF808890);
		}
		for (Obstacle obstacle : obstacles) {
			int x = Math.round(obstacle.x);
			switch (obstacle.kind) {
				case BOULDER -> canvas.sprite(BOULDER, x, GROUND - 8);
				case TNT -> {
					canvas.sprite(TNT, x, GROUND - 17);
					if (frame() / 5 % 2 == 0) {
						canvas.fill(x + 4, GROUND - 18, 2, 2, 0xFFFFE04A);
					}
				}
				case STALACTITE -> {
					for (int i = 0; i < obstacle.width; i++) {
						int tip = GROUND - 13 - Math.abs(i % 7 - 3) * 5;
						canvas.fill(x + i, HUD_HEIGHT + 3, 1, tip - HUD_HEIGHT - 3, i % 7 < 3 ? 0xFF8A7468 : 0xFF6A564E);
						canvas.pixel(x + i, tip, 0xFFB89C88);
					}
				}
				case GAP -> {
				}
			}
		}
		for (Gem gem : gems) {
			int bob = (frame() + (int) gem.x) / 12 % 2;
			canvas.sprite(gem.diamond ? DIAMOND : EMERALD, Math.round(gem.x), Math.round(gem.y) - bob);
		}
		if (invulnerable == 0 || frame() / 4 % 2 == 0) {
			int cartY = GROUND + Math.round(y);
			if (!ducking) {
				canvas.sprite(RIDER, CART_X + 3, cartY - 15);
			} else {
				canvas.fill(CART_X + 3, cartY - 10, 8, 2, 0xFFFFE04A);
			}
			canvas.sprite(CART, CART_X, cartY - 8);
			boolean spin = (int) (distance / 4) % 2 == 0;
			for (int wheel : new int[] {2, 9}) {
				canvas.fill(CART_X + wheel, cartY - 3, 3, 3, 0xFF2A2C34);
				canvas.pixel(CART_X + wheel + (spin ? 0 : 2), cartY - 2, 0xFFB8C0CC);
			}
		}
	}

	private void drawHills(PixelCanvas canvas, float parallax, int base, int color, int salt) {
		int offset = (int) (distance * parallax);
		for (int x = 0; x < WIDTH; x++) {
			int world = x + offset;
			int cell = Math.floorDiv(world, 14);
			float t = Math.floorMod(world, 14) / 14F;
			float height = hash(cell + salt) % 22 * (1 - t) + hash(cell + 1 + salt) % 22 * t;
			canvas.fill(x, base - Math.round(height), 1, HEIGHT, color);
		}
	}

	private void drawSupports(PixelCanvas canvas) {
		int offset = Math.floorMod((int) (distance * 0.7F), 90);
		for (int x = -offset; x < WIDTH + 10; x += 90) {
			canvas.fill(x, 24, 5, GROUND - 24, 0xFF5C4028);
			canvas.fill(x, 24, 1, GROUND - 24, 0xFF7A5838);
			canvas.fill(x + 44, 24, 5, GROUND - 24, 0xFF5C4028);
			canvas.fill(x + 44, 24, 1, GROUND - 24, 0xFF7A5838);
			canvas.fill(x - 3, 20, 55, 5, 0xFF6A4A2E);
			canvas.fill(x - 3, 20, 55, 1, 0xFF8A6440);
			canvas.fill(x + 23, 25, 2, 4, 0xFF303038);
			canvas.disc(x + 24, 31, 2, frame() / 7 % 5 == 0 ? 0xFFFFC040 : 0xFFFFE080);
		}
	}

	private static int hash(int value) {
		int h = value * 0x9E3779B1;
		h ^= h >>> 15;
		h *= 0x85EBCA77;
		return (h ^ h >>> 13) & 0x7FFFFFFF;
	}

	private static final class Obstacle {
		private final Kind kind;
		private float x;
		private final int width;
		private final int height;
		private boolean passed;
		private boolean hit;

		private Obstacle(Kind kind, float x, int width, int height) {
			this.kind = kind;
			this.x = x;
			this.width = width;
			this.height = height;
		}
	}

	private static final class Gem {
		private float x;
		private final float y;
		private final boolean diamond;

		private Gem(float x, float y, boolean diamond) {
			this.x = x;
			this.y = y;
			this.diamond = diamond;
		}
	}
}
