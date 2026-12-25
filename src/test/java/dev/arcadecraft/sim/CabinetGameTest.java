package dev.arcadecraft.sim;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.arcadecraft.sim.cabinet.CabinetGame;
import dev.arcadecraft.sim.cabinet.GameMode;
import dev.arcadecraft.sim.cabinet.MiniGame;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

class CabinetGameTest {
	private static final int LIMIT = 10 * 60 * ArcadeSim.FRAMES_PER_SECOND;

	static List<Arguments> variants() {
		List<Arguments> variants = new ArrayList<>();
		for (int game = 0; game < CabinetGame.count(); game++) {
			for (GameMode mode : GameMode.values()) {
				variants.add(Arguments.of(CabinetGame.byIndex(game), mode));
			}
		}
		return variants;
	}

	/** Client and server run separate copies, so equal inputs must give equal pictures and scores. */
	@ParameterizedTest
	@MethodSource("variants")
	void twinsStayInSyncAndTheBotScores(CabinetGame game, GameMode mode) {
		int total = 0;
		for (long seed = 1; seed <= 4; seed++) {
			MiniGame first = game.create(seed, mode, Difficulty.NORMAL);
			MiniGame second = game.create(seed, mode, Difficulty.NORMAL);
			PixelCanvas firstScreen = new PixelCanvas(MiniGame.WIDTH, MiniGame.HEIGHT);
			PixelCanvas secondScreen = new PixelCanvas(MiniGame.WIDTH, MiniGame.HEIGHT);
			while (!first.isOver() && first.frame() < LIMIT) {
				int input = first.demoInput();
				first.step(input);
				second.step(input);
				first.drainEvents();
				if (first.frame() % 97 == 0) {
					first.render(firstScreen);
					second.render(secondScreen);
					assertArrayEquals(firstScreen.pixels(), secondScreen.pixels(), "picture at frame " + first.frame());
				}
			}
			assertEquals(first.score(), second.score());
			assertEquals(first.isOver(), second.isOver());
			total += first.score();
		}
		assertTrue(total > 0, "the demo bot never scored");
	}

	@ParameterizedTest
	@MethodSource("variants")
	void anIdlePlayerLosesOrFinishes(CabinetGame game, GameMode mode) {
		MiniGame sim = game.create(7, mode, Difficulty.EXPERT);
		while (!sim.isOver() && sim.frame() < LIMIT) {
			// Pressing the button now and then gets every game past its launch state.
			sim.step(sim.frame() % 240 == 0 ? SimInput.A : 0);
			sim.drainEvents();
		}
		assertTrue(sim.isOver(), "still running after ten minutes without input");
	}

	@Test
	void finishedGamesIgnoreFurtherInput() {
		MiniGame sim = CabinetGame.byIndex(0).create(3, GameMode.CLASSIC, Difficulty.EXPERT);
		while (!sim.isOver()) {
			sim.step(0);
		}
		int score = sim.score();
		int frame = sim.frame();
		sim.step(SimInput.A);
		assertEquals(score, sim.score());
		assertEquals(frame, sim.frame());
	}
}
