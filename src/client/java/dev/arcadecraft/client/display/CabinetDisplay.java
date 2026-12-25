package dev.arcadecraft.client.display;

import dev.arcadecraft.block.entity.CabinetBlockEntity;
import dev.arcadecraft.client.game.HighScores;
import dev.arcadecraft.client.screen.CabinetScreen;
import dev.arcadecraft.data.ScoreEntry;
import dev.arcadecraft.machine.SessionView;
import dev.arcadecraft.sim.Difficulty;
import dev.arcadecraft.sim.PixelCanvas;
import dev.arcadecraft.sim.cabinet.CabinetGame;
import dev.arcadecraft.sim.cabinet.GameMode;
import dev.arcadecraft.sim.cabinet.MiniGame;
import java.util.List;
import net.minecraft.client.Minecraft;
import org.jspecify.annotations.Nullable;

/** The cabinet's monitor: the running game, the game menu, or attract mode with a self-playing demo. */
public final class CabinetDisplay extends MachineDisplay<CabinetBlockEntity> {
	private static final int CENTER = MiniGame.WIDTH / 2;
	private static final int WHITE = 0xFFFFFFFF;
	private static final int GOLD = 0xFFFFE04A;
	private static final int GREY = 0xFFA8A8C8;
	private static final int TITLE_FRAMES = 4 * 60;
	private static final int DEMO_FRAMES = 14 * 60;
	private static final int SCORE_FRAMES = 5 * 60;
	private static final int CYCLE_FRAMES = TITLE_FRAMES + DEMO_FRAMES + SCORE_FRAMES;

	private @Nullable MiniGame demo;
	private @Nullable CabinetGame demoGame;
	private int demoClock;

	public CabinetDisplay() {
		super(MiniGame.WIDTH, MiniGame.HEIGHT);
	}

	/** Buttons the cabinet's joystick and lamps should show. */
	public int controls(CabinetBlockEntity machine) {
		SessionView view = machine.view();
		if (view != null && view.result() == null) {
			return view.sim().heldButtons();
		}
		CabinetScreen menu = menu(machine);
		return menu != null ? menu.heldButtons() : 0;
	}

	private static @Nullable CabinetScreen menu(CabinetBlockEntity machine) {
		return Minecraft.getInstance().screen instanceof CabinetScreen screen && screen.machine() == machine ? screen : null;
	}

	@Override
	protected void paint(CabinetBlockEntity machine) {
		SessionView view = machine.view();
		if (view != null) {
			((MiniGame) view.sim()).render(canvas);
			if (view.result() != null) {
				paintResult(view);
			}
			return;
		}
		CabinetScreen menu = menu(machine);
		if (menu != null) {
			paintMenu(machine, menu);
		} else {
			paintAttract(machine);
		}
	}

	private void paintResult(SessionView view) {
		SessionView.Result result = view.result();
		CabinetGame game = CabinetBlockEntity.game(view.option());
		canvas.dim(0.3F);
		canvas.title("GAME OVER", CENTER, 14, GOLD, 0xFF802010, 2);
		canvas.textCentered(game.title() + " - " + CabinetBlockEntity.mode(view.option()).title(), CENTER, 34, GREY, 1);
		canvas.textCentered(Integer.toString(result.score()), CENTER, 46, WHITE, 2);
		if (result.rank() == 1) {
			canvas.textCentered("NEW RECORD!", CENTER, 66, PixelCanvas.rainbow(clock / 40F), 1);
		} else if (result.rank() > 1) {
			canvas.textCentered("PERSONAL BEST - RANK " + result.rank(), CENTER, 66, 0xFF7FD8FF, 1);
		}
		if (result.tickets() > 0) {
			canvas.textCentered("+" + result.tickets() + " TICKETS", CENTER, 80, 0xFFFFB938, 1);
		}
		if (view.local() && blink(30)) {
			canvas.textCentered("PRESS SPACE", CENTER, 102, WHITE, 1);
		}
	}

	private void paintMenu(CabinetBlockEntity machine, CabinetScreen menu) {
		CabinetGame game = menu.game();
		GameMode mode = menu.mode();
		runDemo(game, machine.difficulty());
		canvas.dim(0.22F);
		canvas.fill(0, 0, MiniGame.WIDTH, 26, PixelCanvas.mix(0xFF000000, game.color(), 0.25F));
		canvas.title(game.title(), CENTER, 6, game.color(), 0xFF000000, scaleFor(game.title()));
		int nudge = blink(20) ? 1 : 0;
		canvas.text("<", 2 - nudge + 1, 9, WHITE);
		canvas.text(">", MiniGame.WIDTH - 8 + nudge, 9, WHITE);

		for (GameMode option : GameMode.values()) {
			int y = 32 + option.ordinal() * 10;
			boolean selected = option == mode;
			if (selected) {
				canvas.fill(4, y - 2, 74, 10, PixelCanvas.mix(0xFF000000, game.color(), 0.55F));
			}
			canvas.text(option.title(), 8, y, selected ? WHITE : GREY);
		}
		canvas.text(mode.blurb(), 6, 65, GREY);

		String board = CabinetBlockEntity.board(game, mode);
		canvas.text("BEST", 90, 32, GOLD);
		List<ScoreEntry> scores = HighScores.board(board);
		for (int i = 0; i < 3; i++) {
			String line = i < scores.size() ? (i + 1) + " " + scores.get(i).score() : (i + 1) + " ------";
			canvas.text(line, 90, 42 + i * 8, i < scores.size() ? WHITE : 0xFF606078);
		}
		canvas.textCentered(game.controls(), CENTER, 79, 0xFF7FD8FF, 1);
		canvas.textCentered("LEVEL " + machine.difficulty().id() + "   " + price(machine.price()), CENTER, 90, GREY, 1);
		String blocker = menu.blockerText();
		if (blocker != null) {
			canvas.textCentered(blocker, CENTER, 105, 0xFFFF6A5A, 1);
		} else if (menu.isStarting()) {
			canvas.textCentered("LOADING...", CENTER, 105, GOLD, 1);
		} else if (blink(30)) {
			canvas.textCentered("PRESS SPACE TO START", CENTER, 105, GOLD, 1);
		}
	}

	private static int scaleFor(String title) {
		return PixelCanvas.textWidth(title, 2) <= MiniGame.WIDTH - 20 ? 2 : 1;
	}

	private void paintAttract(CabinetBlockEntity machine) {
		int offset = clock + machine.getBlockPos().hashCode() % CabinetGame.count() * CYCLE_FRAMES;
		CabinetGame game = CabinetGame.byIndex(Math.floorDiv(offset, CYCLE_FRAMES));
		int time = Math.floorMod(offset, CYCLE_FRAMES);
		if (time < TITLE_FRAMES) {
			paintTitle(machine, game, time);
		} else if (time < TITLE_FRAMES + DEMO_FRAMES) {
			runDemo(game, machine.difficulty());
			if (blink(40)) {
				canvas.textCentered("INSERT COIN", CENTER, 108, WHITE, 1);
			}
		} else {
			paintScores(game, GameMode.byIndex(offset / CYCLE_FRAMES / CabinetGame.count()));
		}
	}

	private void paintTitle(CabinetBlockEntity machine, CabinetGame game, int time) {
		int color = game.color();
		canvas.gradient(0, MiniGame.HEIGHT, PixelCanvas.mix(0xFF000000, color, 0.35F), 0xFF05040C);
		for (int i = 0; i < 40; i++) {
			// Stars streaming out of the centre.
			float angle = i * 2.399F;
			float distance = (i * 17 + time * (1 + i % 3 * 0.5F)) % 100;
			canvas.pixel(CENTER + (int) (Math.cos(angle) * distance), 60 + (int) (Math.sin(angle) * distance), distance > 50 ? WHITE : GREY);
		}
		String[] words = game.title().split(" ");
		float slide = Math.max(0, 1 - time / 30F);
		canvas.title(words[0], CENTER - (int) (slide * 160), 28, color, 0xFF000000, 3);
		canvas.title(words[1], CENTER + (int) (slide * 160), 54, WHITE, 0xFF000000, 3);
		if (time > 40 && blink(30)) {
			canvas.textCentered(machine.price() == 0 ? "FREE PLAY - PRESS START" : "INSERT " + price(machine.price()), CENTER, 96, GOLD, 1);
		}
	}

	private void paintScores(CabinetGame game, GameMode mode) {
		canvas.gradient(0, MiniGame.HEIGHT, 0xFF100A28, 0xFF05040C);
		canvas.title("HIGH SCORES", CENTER, 6, GOLD, 0xFF802010, 2);
		canvas.textCentered(game.title() + " - " + mode.title(), CENTER, 26, game.color(), 1);
		List<ScoreEntry> scores = HighScores.board(CabinetBlockEntity.board(game, mode));
		if (scores.isEmpty()) {
			canvas.textCentered("NO SCORES YET", CENTER, 60, GREY, 1);
			canvas.textCentered("BE THE FIRST!", CENTER, 72, WHITE, 1);
			return;
		}
		for (int i = 0; i < Math.min(8, scores.size()); i++) {
			ScoreEntry entry = scores.get(i);
			int color = i == 0 ? PixelCanvas.rainbow(clock / 60F) : WHITE;
			String name = entry.name().length() > 14 ? entry.name().substring(0, 14) : entry.name();
			canvas.text((i + 1) + " " + name, 8, 39 + i * 10, color);
			canvas.textRight(Integer.toString(entry.score()), MiniGame.WIDTH - 8, 39 + i * 10, color);
		}
	}

	/** Lets the built-in bot play and draws the result. */
	private void runDemo(CabinetGame game, Difficulty difficulty) {
		if (demo == null || demoGame != game || demo.isOver()) {
			demo = game.create(clock * 31L, GameMode.CLASSIC, difficulty);
			demoGame = game;
			demoClock = clock - 1;
		}
		for (int i = Math.min(12, clock - demoClock); i > 0; i--) {
			demo.step(demo.demoInput());
		}
		demoClock = clock;
		demo.drainEvents();
		demo.render(canvas);
	}
}
