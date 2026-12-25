package dev.arcadecraft.sim.cabinet;

import dev.arcadecraft.sim.ArcadeRandom;
import dev.arcadecraft.sim.ArcadeSim;
import dev.arcadecraft.sim.Cue;
import dev.arcadecraft.sim.Difficulty;
import dev.arcadecraft.sim.PixelCanvas;
import dev.arcadecraft.sim.Sprite;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;

/** Shared rules, HUD and effects for the cabinet games. */
public abstract class MiniGame extends ArcadeSim {
	public static final int WIDTH = 160;
	public static final int HEIGHT = 120;
	protected static final int HUD_HEIGHT = 10;
	private static final int GAME_OVER_FRAMES = 100;
	private static final int MAX_LIVES = 5;

	protected final ArcadeRandom random;
	protected final GameMode mode;
	/** Combined pace multiplier of machine difficulty and game mode. */
	protected final float pace;
	protected int lives = 3;
	protected int level = 1;

	private final List<Particle> particles = new ArrayList<>();
	private final List<Popup> popups = new ArrayList<>();
	private int endingFrames;
	private int bannerFrames;
	private String banner = "";
	private int shake;

	protected MiniGame(long seed, GameMode mode, Difficulty difficulty) {
		this.random = new ArcadeRandom(seed);
		this.mode = mode;
		this.pace = difficulty.speed() * (mode == GameMode.TURBO ? 1.4F : 1.0F);
	}

	@Override
	protected final void update(int input, int pressed) {
		updateEffects();
		if (endingFrames > 0) {
			if (--endingFrames == 0) {
				finish();
			}
			return;
		}
		if (mode == GameMode.TIME_ATTACK && frame() >= GameMode.TIME_ATTACK_FRAMES) {
			emit(Cue.TIME_UP);
			showBanner("TIME UP!", GAME_OVER_FRAMES);
			endingFrames = GAME_OVER_FRAMES;
			return;
		}
		tick(input, pressed);
	}

	protected abstract void tick(int input, int pressed);

	protected abstract void draw(PixelCanvas canvas);

	/** Simple built-in player used by the attract screen and by automated tests. */
	public abstract int demoInput();

	/** Points before the mode multiplier. */
	protected final void score(int points) {
		addScore(mode == GameMode.TURBO ? points * 3 / 2 : points);
	}

	protected final void loseLife() {
		emit(Cue.PLAYER_HIT);
		shake = 14;
		if (mode == GameMode.TIME_ATTACK) {
			return;
		}
		if (--lives <= 0) {
			lives = 0;
			emit(Cue.GAME_OVER);
			showBanner("GAME OVER", GAME_OVER_FRAMES);
			endingFrames = GAME_OVER_FRAMES;
		}
	}

	protected final void gainLife() {
		lives = Math.min(MAX_LIVES, lives + 1);
	}

	protected final boolean isEnding() {
		return endingFrames > 0;
	}

	protected final void showBanner(String text, int frames) {
		banner = text;
		bannerFrames = frames;
	}

	protected final void burst(float x, float y, int color, int count, float speed) {
		for (int i = 0; i < count && particles.size() < 160; i++) {
			particles.add(new Particle(x, y, random.range(-speed, speed), random.range(-speed, speed),
					random.between(12, 30), color));
		}
	}

	protected final void popup(float x, float y, String text, int color) {
		if (popups.size() < 12) {
			popups.add(new Popup(x, y, text, color, 40));
		}
	}

	private void updateEffects() {
		for (Iterator<Particle> it = particles.iterator(); it.hasNext(); ) {
			Particle p = it.next();
			p.x += p.vx;
			p.y += p.vy;
			p.vy += 0.03F;
			if (--p.life <= 0) {
				it.remove();
			}
		}
		for (Iterator<Popup> it = popups.iterator(); it.hasNext(); ) {
			Popup p = it.next();
			p.y -= 0.3F;
			if (--p.life <= 0) {
				it.remove();
			}
		}
		if (bannerFrames > 0) {
			bannerFrames--;
		}
		if (shake > 0) {
			shake--;
		}
	}

	/** Draws the complete frame, including HUD and overlays. */
	public final void render(PixelCanvas canvas) {
		draw(canvas);
		for (Particle p : particles) {
			int size = p.life > 14 ? 2 : 1;
			canvas.fill(Math.round(p.x), Math.round(p.y), size, size, p.color);
		}
		for (Popup p : popups) {
			canvas.textCentered(p.text, Math.round(p.x), Math.round(p.y), p.color, 1);
		}
		drawHud(canvas);
		if (bannerFrames > 0) {
			canvas.title(banner, WIDTH / 2, HEIGHT / 2 - 7, 0xFFFFE04A, 0xFF802010, 2);
		}
		if (shake > 0 && (shake & 3) == 3) {
			canvas.outline(0, 0, WIDTH, HEIGHT, 0xFFFF4040);
			canvas.outline(1, 1, WIDTH - 2, HEIGHT - 2, 0xFFFF4040);
		}
	}

	private void drawHud(PixelCanvas canvas) {
		canvas.fill(0, 0, WIDTH, HUD_HEIGHT, 0xFF08080F);
		canvas.fill(0, HUD_HEIGHT - 1, WIDTH, 1, 0xFF30304C);
		canvas.text(String.format("%06d", score()), 2, 1, 0xFFFFFFFF);
		canvas.textCentered("LV " + level, WIDTH / 2, 1, 0xFF7FD8FF, 1);
		if (mode == GameMode.TIME_ATTACK) {
			int seconds = Math.max(0, (GameMode.TIME_ATTACK_FRAMES - frame() + 59) / 60);
			boolean urgent = seconds <= 10 && frame() / 15 % 2 == 0;
			canvas.textRight("T" + seconds, WIDTH - 2, 1, urgent ? 0xFFFF4A4A : 0xFFFFE04A);
		} else {
			for (int i = 0; i < lives; i++) {
				canvas.sprite(HEART, WIDTH - 9 - i * 8, 1);
			}
		}
	}

	private static final Sprite HEART = Sprite.of(
			".rr.rr.",
			"rmrrrrr",
			"rrrrrrr",
			".rrrrr.",
			"..rrr..",
			"...r...");

	private static final class Particle {
		private float x;
		private float y;
		private final float vx;
		private float vy;
		private int life;
		private final int color;

		private Particle(float x, float y, float vx, float vy, int life, int color) {
			this.x = x;
			this.y = y;
			this.vx = vx;
			this.vy = vy;
			this.life = life;
			this.color = color;
		}
	}

	private static final class Popup {
		private final float x;
		private float y;
		private final String text;
		private final int color;
		private int life;

		private Popup(float x, float y, String text, int color, int life) {
			this.x = x;
			this.y = y;
			this.text = text;
			this.color = color;
			this.life = life;
		}
	}
}
