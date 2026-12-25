package dev.arcadecraft.sim.cabinet;

import dev.arcadecraft.sim.Cue;
import dev.arcadecraft.sim.Difficulty;
import dev.arcadecraft.sim.PixelCanvas;
import dev.arcadecraft.sim.SimInput;
import dev.arcadecraft.sim.Sprite;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Iterator;
import java.util.List;

/** Fixed shooter: marching raiders, dive bombers, crumbling obsidian bunkers and a boss every fourth wave. */
final class VoidRaiders extends MiniGame {
	private static final int COLUMNS = 8;
	private static final int ROWS = 4;
	private static final int SPACING_X = 15;
	private static final int SPACING_Y = 11;
	private static final int PLAYER_Y = 108;
	private static final int BUNKER_Y = 90;
	private static final int BUNKER_W = 20;
	private static final int BUNKER_H = 9;
	private static final int[] BUNKER_X = {20, 70, 120};

	private static final Sprite SHIP = Sprite.of(
			".....c.....",
			"....cwc....",
			"....sws....",
			".b.sswss.b.",
			".bsssbsssb.",
			"bbssbbbssbb",
			"o.b.ooo.b.o");
	private static final Sprite[][] RAIDERS = {
			{
					Sprite.of("..P.....P..", "...PPPPP...", "..PpPPPpP..", ".PPmPPPmPP.", "PPPPPPPPPPP", "P.PPPPPPP.P", "P.P.....P.P", "...PP.PP..."),
					Sprite.of("..P.....P..", "P..PPPPP..P", "P.PpPPPpP.P", "PPPmPPPmPPP", "PPPPPPPPPPP", ".PPPPPPPPP.", "..P.....P..", ".P.......P.")
			},
			{
					Sprite.of("....oyo....", "...oyyyo...", "..oywywyo..", "..oyyyyyo..", ".O.oyyyo.O.", ".O..ooo..O.", "O..O...O..O", "...O...O..."),
					Sprite.of("....oyo....", "...oyyyo...", "..oywywyo..", "..oyyyyyo..", "O..oyyyo..O", ".O..ooo..O.", ".O.O...O.O.", "..O.....O..")
			},
			{
					Sprite.of("...GGGGG...", "..GgggggG..", ".GgkgggkgG.", ".GgkgggkgG.", ".GggkkkggG.", "..GgkgkgG..", "...G...G...", "..G.....G.."),
					Sprite.of("...GGGGG...", "..GgggggG..", ".GgkgggkgG.", ".GgkgggkgG.", ".GggkkkggG.", "..GgkgkgG..", "..G.G.G.G..", ".....G.....")
			}
	};
	private static final int[] RAIDER_COLORS = {0xFFE070FF, 0xFFFFB040, 0xFF5BE05B};
	private static final int[] RAIDER_POINTS = {30, 20, 10};
	private static final Sprite SAUCER = Sprite.of(
			".....ccc.....",
			"....cwwcc....",
			"..rrrrrrrrr..",
			".ryryryryryr.",
			"..RRR.R.RRR..");
	private static final Sprite BOSS = Sprite.of(
			"k.........kkkkk.........k",
			"kk.......kkkkkkk.......kk",
			"kPk.....kkkkkkkkk.....kPk",
			"kPPk...kkppkkkppkk...kPPk",
			"kPPPk.kkkpwkkkwpkkk.kPPPk",
			"kPPPPkkkkkkkkkkkkkkkPPPPk",
			"kPPPPPkkkkSkkkSkkkkPPPPPk",
			".kPPPPPkkkkkkkkkkkPPPPPk.",
			"..kPPPPkkkrrrrrkkkPPPPk..",
			"...kkPPPkkrwrwrkkPPPkk...",
			".....kk.kkkrrrkkk.kk.....",
			".........kkkkkkk.........",
			"..........k.k.k..........");

	private final boolean[] alive = new boolean[COLUMNS * ROWS];
	private final boolean[][] bunkers = new boolean[BUNKER_X.length][BUNKER_W * BUNKER_H];
	private final List<Shot> shots = new ArrayList<>();
	private final List<Diver> divers = new ArrayList<>();
	private final List<Drop> drops = new ArrayList<>();
	private final int[] starX = new int[36];
	private final int[] starY = new int[36];

	private float playerX = WIDTH / 2F;
	private float formationX;
	private float formationY;
	private int direction = 1;
	private int aliveCount;
	private int cooldown;
	private int respawn;
	private int invulnerable = 90;
	private int doubleShot;
	private boolean shield;
	private float saucerX = -100;
	private int saucerDirection = 1;
	private int nextSaucer = 700;
	private int intermission;
	private boolean bossWave;
	private int bossHealth;
	private int bossMaxHealth;
	private float bossX;
	private float bossY;
	private int bossFlash;

	VoidRaiders(long seed, GameMode mode, Difficulty difficulty) {
		super(seed, mode, difficulty);
		for (int i = 0; i < starX.length; i++) {
			starX[i] = random.nextInt(WIDTH);
			starY[i] = random.nextInt(HEIGHT);
		}
		startWave();
	}

	private void startWave() {
		shots.clear();
		divers.clear();
		bossWave = level % 4 == 0;
		if (bossWave) {
			aliveCount = 0;
			Arrays.fill(alive, false);
			bossMaxHealth = 24 + level * 3;
			bossHealth = bossMaxHealth;
			bossX = WIDTH / 2F;
			bossY = -10;
			showBanner("WARNING!", 90);
		} else {
			Arrays.fill(alive, true);
			aliveCount = alive.length;
			formationX = 12;
			formationY = 16 + Math.min(level - 1, 4) * 3;
			direction = 1;
			showBanner("WAVE " + level, 70);
		}
		for (boolean[] bunker : bunkers) {
			for (int i = 0; i < bunker.length; i++) {
				int x = i % BUNKER_W;
				int y = i / BUNKER_W;
				boolean corner = y + Math.min(x, BUNKER_W - 1 - x) < 3;
				boolean arch = y > 5 && x > 5 && x < BUNKER_W - 6;
				bunker[i] = !corner && !arch;
			}
		}
	}

	private static int typeOfRow(int row) {
		return row == 0 ? 0 : row == 1 ? 1 : 2;
	}

	@Override
	protected void tick(int input, int pressed) {
		updatePlayer(input);
		if (intermission > 0) {
			if (--intermission == 0) {
				level++;
				startWave();
			}
		} else if (bossWave) {
			updateBoss();
		} else {
			updateFormation();
			updateDivers();
			updateSaucer();
		}
		updateShots();
		updateDrops();
	}

	private void updatePlayer(int input) {
		if (cooldown > 0) {
			cooldown--;
		}
		if (invulnerable > 0) {
			invulnerable--;
		}
		if (doubleShot > 0) {
			doubleShot--;
		}
		if (respawn > 0) {
			respawn--;
			return;
		}
		float speed = 1.6F;
		if (SimInput.held(input, SimInput.LEFT)) {
			playerX -= speed;
		}
		if (SimInput.held(input, SimInput.RIGHT)) {
			playerX += speed;
		}
		playerX = Math.clamp(playerX, 7F, WIDTH - 7F);
		if (SimInput.held(input, SimInput.A) && cooldown == 0) {
			cooldown = doubleShot > 0 ? 11 : 17;
			if (doubleShot > 0) {
				shots.add(new Shot(playerX - 4, PLAYER_Y - 4, 0, -3.4F, true));
				shots.add(new Shot(playerX + 4, PLAYER_Y - 4, 0, -3.4F, true));
			} else {
				shots.add(new Shot(playerX, PLAYER_Y - 5, 0, -3.4F, true));
			}
			emit(Cue.SHOOT);
		}
	}

	private void updateFormation() {
		float thinning = 1 + 2.4F * (1 - aliveCount / (float) alive.length);
		float speed = 0.17F * pace * thinning * (1 + 0.12F * Math.min(level - 1, 10));
		formationX += speed * direction;
		int left = Integer.MAX_VALUE;
		int right = Integer.MIN_VALUE;
		int bottom = 0;
		for (int i = 0; i < alive.length; i++) {
			if (alive[i]) {
				left = Math.min(left, i % COLUMNS);
				right = Math.max(right, i % COLUMNS);
				bottom = Math.max(bottom, i / COLUMNS);
			}
		}
		if (aliveCount > 0) {
			if (formationX + left * SPACING_X < 3 && direction < 0
					|| formationX + right * SPACING_X + 11 > WIDTH - 3 && direction > 0) {
				direction = -direction;
				formationY += 3.5F;
			}
			if (formationY + bottom * SPACING_Y + 8 > PLAYER_Y - 4) {
				formationY = 16;
				hitPlayer(true);
				return;
			}
			float fireChance = 0.009F * pace * (1 + 0.15F * Math.min(level, 10));
			if (random.chance(fireChance)) {
				fireFromFormation();
			}
			if (level >= 2 && divers.size() < 1 + level / 3 && random.chance(0.004F * pace)) {
				launchDiver();
			}
		}
		if (aliveCount == 0 && divers.isEmpty()) {
			waveCleared();
		}
	}

	private void waveCleared() {
		score(100 * level);
		emit(Cue.LEVEL_UP);
		showBanner("WAVE CLEAR", 80);
		intermission = 90;
	}

	private void fireFromFormation() {
		int column = random.nextInt(COLUMNS);
		for (int tries = 0; tries < COLUMNS; tries++, column = (column + 1) % COLUMNS) {
			for (int row = ROWS - 1; row >= 0; row--) {
				if (alive[row * COLUMNS + column]) {
					shots.add(new Shot(formationX + column * SPACING_X + 5, formationY + row * SPACING_Y + 8, 0,
							1.1F * Math.min(1.8F, pace), false));
					return;
				}
			}
		}
	}

	private void launchDiver() {
		int index = random.nextInt(alive.length);
		for (int i = 0; i < alive.length; i++, index = (index + 1) % alive.length) {
			if (alive[index]) {
				alive[index] = false;
				aliveCount--;
				int row = index / COLUMNS;
				divers.add(new Diver(formationX + index % COLUMNS * SPACING_X + 5, formationY + row * SPACING_Y + 4,
						typeOfRow(row), random.range(0, 6.28F)));
				return;
			}
		}
	}

	private void updateDivers() {
		for (Iterator<Diver> it = divers.iterator(); it.hasNext(); ) {
			Diver diver = it.next();
			diver.age++;
			diver.y += 0.75F * Math.min(1.7F, pace);
			diver.x += (float) StrictMath.sin(diver.phase + diver.age * 0.07F) * 1.1F
					+ Math.clamp((playerX - diver.x) * 0.012F, -0.5F, 0.5F);
			diver.x = Math.clamp(diver.x, 6F, WIDTH - 6F);
			if (diver.age % 50 == 25 && diver.y < 80) {
				shots.add(new Shot(diver.x, diver.y + 5, Math.clamp((playerX - diver.x) * 0.01F, -0.6F, 0.6F), 1.3F, false));
			}
			if (Math.abs(diver.x - playerX) < 9 && Math.abs(diver.y - PLAYER_Y - 3) < 7 && respawn == 0) {
				it.remove();
				burst(diver.x, diver.y, RAIDER_COLORS[diver.type], 14, 1.2F);
				hitPlayer(false);
			} else if (diver.y > HEIGHT + 6) {
				diver.y = HUD_HEIGHT;
				diver.x = random.between(12, WIDTH - 12);
			}
		}
	}

	private void updateSaucer() {
		if (saucerX > -50) {
			saucerX += 0.8F * saucerDirection * pace;
			if (saucerX < -16 || saucerX > WIDTH + 16) {
				saucerX = -100;
				nextSaucer = random.between(700, 1300);
			}
		} else if (--nextSaucer <= 0) {
			saucerDirection = random.chance(0.5F) ? 1 : -1;
			saucerX = saucerDirection > 0 ? -14 : WIDTH + 14;
			emit(Cue.BONUS);
		}
	}

	private void updateBoss() {
		if (bossFlash > 0) {
			bossFlash--;
		}
		if (bossY < 28) {
			bossY += 0.4F;
			return;
		}
		bossX = WIDTH / 2F + (float) StrictMath.sin(frame() * 0.013F * pace) * 58;
		float rage = 1 + (1 - bossHealth / (float) bossMaxHealth);
		int period = Math.max(26, Math.round(74 / (pace * rage)));
		if (frame() % period == 0) {
			int spread = bossHealth < bossMaxHealth / 2 ? 2 : 1;
			for (int i = -spread; i <= spread; i++) {
				shots.add(new Shot(bossX, bossY + 8, i * 0.38F, 1.25F, false));
			}
		}
	}

	private void updateShots() {
		List<Shot> survivors = new ArrayList<>(shots.size());
		for (Shot shot : shots) {
			shot.x += shot.vx;
			shot.y += shot.vy;
			if (shot.y < HUD_HEIGHT || shot.y > HEIGHT || shot.x < 0 || shot.x > WIDTH) {
				continue;
			}
			if (!hitBunker(shot) && !(shot.friendly ? hitEnemies(shot) : hitByEnemy(shot))) {
				survivors.add(shot);
			}
		}
		shots.clear();
		shots.addAll(survivors);
	}

	private boolean hitBunker(Shot shot) {
		for (int b = 0; b < BUNKER_X.length; b++) {
			int lx = Math.round(shot.x) - BUNKER_X[b];
			int ly = Math.round(shot.y) - BUNKER_Y;
			if (lx >= 0 && ly >= 0 && lx < BUNKER_W && ly < BUNKER_H && bunkers[b][ly * BUNKER_W + lx]) {
				for (int dy = -2; dy <= 2; dy++) {
					for (int dx = -2; dx <= 2; dx++) {
						int x = lx + dx;
						int y = ly + dy;
						if (x >= 0 && y >= 0 && x < BUNKER_W && y < BUNKER_H && dx * dx + dy * dy <= 5) {
							bunkers[b][y * BUNKER_W + x] = false;
						}
					}
				}
				burst(shot.x, shot.y, 0xFF5A3C8C, 3, 0.6F);
				return true;
			}
		}
		return false;
	}

	private boolean hitEnemies(Shot shot) {
		if (bossWave && bossHealth > 0 && bossY >= 28
				&& Math.abs(shot.x - bossX) < 11 && Math.abs(shot.y - bossY) < 7) {
			bossHealth--;
			bossFlash = 4;
			score(5);
			emit(Cue.ENEMY_HIT);
			if (bossHealth == 0) {
				burst(bossX, bossY, 0xFFE070FF, 60, 2.2F);
				burst(bossX, bossY, 0xFFFFE04A, 30, 1.6F);
				score(500 + 50 * level);
				popup(bossX, bossY, "+" + (500 + 50 * level), 0xFFFFE04A);
				gainLife();
				emit(Cue.EXPLODE);
				waveCleared();
			}
			return true;
		}
		if (saucerX > -50 && Math.abs(shot.x - saucerX) < 8 && Math.abs(shot.y - 15) < 5) {
			int bonus = random.between(1, 4) * 50 + 50;
			score(bonus);
			popup(saucerX, 16, "+" + bonus, 0xFF50F0F0);
			burst(saucerX, 15, 0xFFFF4A4A, 24, 1.5F);
			emit(Cue.EXPLODE);
			saucerX = -100;
			nextSaucer = random.between(700, 1300);
			return true;
		}
		for (Iterator<Diver> it = divers.iterator(); it.hasNext(); ) {
			Diver diver = it.next();
			if (Math.abs(shot.x - diver.x) < 7 && Math.abs(shot.y - diver.y) < 6) {
				it.remove();
				destroyRaider(diver.x, diver.y, diver.type, 2);
				return true;
			}
		}
		int column = Math.floorDiv(Math.round(shot.x - formationX), SPACING_X);
		int row = Math.floorDiv(Math.round(shot.y - formationY), SPACING_Y);
		if (column >= 0 && row >= 0 && column < COLUMNS && row < ROWS && alive[row * COLUMNS + column]) {
			float lx = shot.x - formationX - column * SPACING_X;
			float ly = shot.y - formationY - row * SPACING_Y;
			if (lx <= 11 && ly <= 9) {
				alive[row * COLUMNS + column] = false;
				aliveCount--;
				destroyRaider(formationX + column * SPACING_X + 5, formationY + row * SPACING_Y + 4, typeOfRow(row), 1);
				return true;
			}
		}
		return false;
	}

	private void destroyRaider(float x, float y, int type, int factor) {
		score(RAIDER_POINTS[type] * factor);
		burst(x, y, RAIDER_COLORS[type], 10, 1.1F);
		emit(Cue.EXPLODE);
		if (factor > 1) {
			popup(x, y, "X2", 0xFFFFE04A);
		}
		if (random.chance(0.07F)) {
			drops.add(new Drop(x, y, random.chance(0.55F)));
		}
	}

	private boolean hitByEnemy(Shot shot) {
		if (respawn == 0 && Math.abs(shot.x - playerX) < 6 && Math.abs(shot.y - PLAYER_Y - 3) < 4) {
			hitPlayer(false);
			return true;
		}
		return false;
	}

	private void hitPlayer(boolean unavoidable) {
		if (isEnding() || respawn > 0 || !unavoidable && invulnerable > 0) {
			return;
		}
		if (shield && !unavoidable) {
			shield = false;
			invulnerable = 60;
			burst(playerX, PLAYER_Y, 0xFF50F0F0, 16, 1.4F);
			emit(Cue.ENEMY_HIT);
			return;
		}
		burst(playerX, PLAYER_Y + 2, 0xFFFF9030, 30, 1.8F);
		doubleShot = 0;
		respawn = 50;
		invulnerable = 170;
		loseLife();
	}

	private void updateDrops() {
		for (Iterator<Drop> it = drops.iterator(); it.hasNext(); ) {
			Drop drop = it.next();
			drop.y += 0.7F;
			if (respawn == 0 && Math.abs(drop.x - playerX) < 9 && Math.abs(drop.y - PLAYER_Y - 3) < 7) {
				it.remove();
				emit(Cue.POWER_UP);
				if (drop.twin) {
					doubleShot = 600;
					popup(playerX, PLAYER_Y - 8, "TWIN SHOT", 0xFFFF9030);
				} else {
					shield = true;
					popup(playerX, PLAYER_Y - 8, "SHIELD", 0xFF50F0F0);
				}
			} else if (drop.y > HEIGHT) {
				it.remove();
			}
		}
	}

	@Override
	public int demoInput() {
		float target = playerX;
		float threat = 999;
		for (Shot shot : shots) {
			if (!shot.friendly && shot.y > 70 && Math.abs(shot.x - playerX) < 9 && PLAYER_Y - shot.y < threat) {
				threat = PLAYER_Y - shot.y;
				target = shot.x > playerX ? playerX - 20 : playerX + 20;
			}
		}
		if (threat == 999) {
			if (!drops.isEmpty()) {
				target = drops.getFirst().x;
			} else if (bossWave) {
				target = bossX;
			} else if (!divers.isEmpty()) {
				target = divers.getFirst().x;
			} else {
				float best = 999;
				for (int i = 0; i < alive.length; i++) {
					if (alive[i]) {
						float x = formationX + i % COLUMNS * SPACING_X + 5 + direction * 8;
						if (Math.abs(x - playerX) < best) {
							best = Math.abs(x - playerX);
							target = x;
						}
					}
				}
			}
		}
		int input = SimInput.A;
		if (target < playerX - 2) {
			input |= SimInput.LEFT;
		} else if (target > playerX + 2) {
			input |= SimInput.RIGHT;
		}
		return input;
	}

	@Override
	protected void draw(PixelCanvas canvas) {
		canvas.gradient(0, HEIGHT, 0xFF05030F, 0xFF1A0C34);
		for (int i = 0; i < starX.length; i++) {
			int speed = 1 + i % 3;
			int y = (starY[i] + frame() * speed / 6) % HEIGHT;
			canvas.pixel(starX[i], y, speed == 3 ? 0xFFFFFFFF : speed == 2 ? 0xFF9090C0 : 0xFF505080);
		}
		for (int b = 0; b < BUNKER_X.length; b++) {
			for (int i = 0; i < bunkers[b].length; i++) {
				if (bunkers[b][i]) {
					int x = i % BUNKER_W;
					int y = i / BUNKER_W;
					canvas.pixel(BUNKER_X[b] + x, BUNKER_Y + y, (x * 7 + y * 5) % 11 == 0 ? 0xFF9A6AE0 : (x + y) % 3 == 0 ? 0xFF4A3078 : 0xFF38245C);
				}
			}
		}
		int animation = frame() / 24 % 2;
		for (int i = 0; i < alive.length; i++) {
			if (alive[i]) {
				canvas.sprite(RAIDERS[typeOfRow(i / COLUMNS)][animation], Math.round(formationX + i % COLUMNS * SPACING_X),
						Math.round(formationY + i / COLUMNS * SPACING_Y));
			}
		}
		for (Diver diver : divers) {
			canvas.sprite(RAIDERS[diver.type][diver.age / 8 % 2], Math.round(diver.x) - 5, Math.round(diver.y) - 4);
		}
		if (saucerX > -50) {
			canvas.sprite(SAUCER, Math.round(saucerX) - 6, 13);
		}
		if (bossWave && bossHealth > 0) {
			int x = Math.round(bossX) - 12;
			int y = Math.round(bossY) - 6;
			// Glowing outline keeps the dark dragon readable on the night sky.
			canvas.sprite(BOSS, x - 1, y, 0xFF9A50E0, 1);
			canvas.sprite(BOSS, x + 1, y, 0xFF9A50E0, 1);
			canvas.sprite(BOSS, x, y - 1, 0xFF9A50E0, 1);
			canvas.sprite(BOSS, x, y + 1, 0xFF9A50E0, 1);
			canvas.sprite(BOSS, x, y, bossFlash > 0 ? 0xFFFFFFFF : 0, 1);
			canvas.fill(30, 13, 100, 3, 0xFF301838);
			canvas.fill(30, 13, 100 * bossHealth / bossMaxHealth, 3, 0xFFE040E0);
		}
		for (Shot shot : shots) {
			int x = Math.round(shot.x);
			int y = Math.round(shot.y);
			if (shot.friendly) {
				canvas.fill(x, y, 1, 4, 0xFF50F0F0);
				canvas.pixel(x, y, 0xFFFFFFFF);
			} else {
				canvas.fill(x - 1, y, 2, 3, frame() / 4 % 2 == 0 ? 0xFFFF4A4A : 0xFFFFE04A);
			}
		}
		for (Drop drop : drops) {
			int x = Math.round(drop.x) - 3;
			int y = Math.round(drop.y) - 3;
			canvas.fill(x, y, 7, 7, drop.twin ? 0xFFB85018 : 0xFF1C8C98);
			canvas.outline(x, y, 7, 7, 0xFFFFFFFF);
			canvas.fill(x + 2, y + 2, 3, 3, drop.twin ? 0xFFFFE04A : 0xFF50F0F0);
		}
		if (respawn == 0 && !(isEnding() && lives == 0) && (invulnerable == 0 || frame() / 4 % 2 == 0)) {
			canvas.sprite(SHIP, Math.round(playerX) - 5, PLAYER_Y);
			if (shield) {
				int x = Math.round(playerX);
				canvas.fill(x - 6, PLAYER_Y - 3, 13, 1, 0xFF50F0F0);
				canvas.pixel(x - 7, PLAYER_Y - 2, 0xFF50F0F0);
				canvas.pixel(x + 7, PLAYER_Y - 2, 0xFF50F0F0);
			}
		}
	}

	private static final class Shot {
		private float x;
		private float y;
		private final float vx;
		private final float vy;
		private final boolean friendly;

		private Shot(float x, float y, float vx, float vy, boolean friendly) {
			this.x = x;
			this.y = y;
			this.vx = vx;
			this.vy = vy;
			this.friendly = friendly;
		}
	}

	private static final class Diver {
		private float x;
		private float y;
		private final int type;
		private final float phase;
		private int age;

		private Diver(float x, float y, int type, float phase) {
			this.x = x;
			this.y = y;
			this.type = type;
			this.phase = phase;
		}
	}

	private static final class Drop {
		private final float x;
		private float y;
		private final boolean twin;

		private Drop(float x, float y, boolean twin) {
			this.x = x;
			this.y = y;
			this.twin = twin;
		}
	}
}
