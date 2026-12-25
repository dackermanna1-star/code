package dev.arcadecraft.sim;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

class WhackSimTest {
	/** Swings at the first raised mole, optionally only at creepers. */
	private static int play(WhackSim sim, boolean creepers) {
		boolean pressed = false;
		while (!sim.isOver()) {
			WhackSim.Mole target = null;
			for (WhackSim.Mole mole : sim.moles()) {
				if (mole.type() == WhackSim.MoleType.CREEPER == creepers && !mole.bonked() && mole.height() > 0.6F) {
					target = mole;
				}
			}
			pressed = !pressed && target != null && sim.frame() % 20 < 10;
			float x = target == null ? 16 : WhackSim.HOLE_X[target.hole()];
			float z = target == null ? 10 : WhackSim.HOLE_Z[target.hole()];
			sim.step(SimInput.pack(pressed ? SimInput.A : 0, (x - WhackSim.FIELD_MIN_X) / (WhackSim.FIELD_MAX_X - WhackSim.FIELD_MIN_X),
					(z - WhackSim.FIELD_MIN_Z) / (WhackSim.FIELD_MAX_Z - WhackSim.FIELD_MIN_Z)));
			sim.drainEvents();
		}
		return sim.score();
	}

	@ParameterizedTest
	@EnumSource(Difficulty.class)
	void accuratePlayScoresAndLastsOneMinute(Difficulty difficulty) {
		WhackSim sim = new WhackSim(11, difficulty);
		assertTrue(sim.countingDown());
		assertTrue(play(sim, false) > 200);
		assertTrue(sim.hits() > 15);
		// A short outro follows the last second so the final moles can duck.
		int outro = sim.frame() - WhackSim.COUNTDOWN_FRAMES - WhackSim.PLAY_FRAMES;
		assertTrue(outro > 0 && outro <= 2 * ArcadeSim.FRAMES_PER_SECOND, "outro of " + outro + " frames");
	}

	@Test
	void hittingCreepersNeverPays() {
		WhackSim sim = new WhackSim(5, Difficulty.HARD);
		assertEquals(0, play(sim, true));
	}

	@Test
	void missingEverythingScoresNothing() {
		WhackSim sim = new WhackSim(9, Difficulty.NORMAL);
		while (!sim.isOver()) {
			sim.step(SimInput.pack(sim.frame() % 40 == 0 ? SimInput.A : 0, 0, 0));
		}
		assertEquals(0, sim.score());
		assertFalse(sim.swings() == 0);
	}

	@Test
	void molesUseDifferentHolesForDifferentSeeds() {
		assertFalse(holes(1).equals(holes(2)));
		assertEquals(holes(3), holes(3));
	}

	private static String holes(long seed) {
		WhackSim sim = new WhackSim(seed, Difficulty.NORMAL);
		StringBuilder order = new StringBuilder();
		int last = -1;
		while (!sim.isOver()) {
			sim.step(0);
			if (!sim.moles().isEmpty() && sim.moles().getLast().hole() != last) {
				last = sim.moles().getLast().hole();
				order.append(last);
			}
		}
		return order.toString();
	}
}
