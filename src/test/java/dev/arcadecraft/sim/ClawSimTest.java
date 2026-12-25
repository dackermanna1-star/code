package dev.arcadecraft.sim;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class ClawSimTest {
	private static PrizePit stockedPit(long seed) {
		PrizePit pit = new PrizePit();
		ArcadeRandom random = new ArcadeRandom(seed);
		for (int slot = 0; slot < PrizePit.CAPACITY; slot++) {
			pit.drop(slot, random);
		}
		pit.settle();
		return pit;
	}

	private static PrizePit.Prize highest(PrizePit pit) {
		PrizePit.Prize best = pit.prizes().getFirst();
		for (PrizePit.Prize prize : pit.prizes()) {
			if (prize.y() > best.y() && Math.abs(prize.x() - 8) < 4.4F && Math.abs(prize.z() - 8) < 4.4F) {
				best = prize;
			}
		}
		return best;
	}

	/** Steers over the highest prize, drops the claw and returns the inputs used. */
	private static List<Integer> play(ClawSim sim, int slipFrame) {
		PrizePit.Prize target = highest(sim.pit());
		List<Integer> inputs = new ArrayList<>();
		int still = 0;
		while (!sim.isOver()) {
			int input = 0;
			if (sim.phase() == ClawSim.Phase.AIM) {
				float dx = target.x() - sim.gantryX();
				float dz = target.z() - sim.gantryZ();
				input = (dx > 0.3F ? SimInput.RIGHT : dx < -0.3F ? SimInput.LEFT : 0) | (dz > 0.3F ? SimInput.DOWN : dz < -0.3F ? SimInput.UP : 0);
				if (input == 0 && ++still > 90) {
					input = SimInput.A;
				}
			}
			inputs.add(input);
			sim.step(input);
			if (sim.stalled()) {
				assertNotNull(sim.held());
				sim.resolveGrip(slipFrame);
			}
			sim.drainEvents();
		}
		return inputs;
	}

	@Test
	void firmGripDeliversThePrize() {
		int won = 0;
		for (long seed = 0; seed < 20; seed++) {
			PrizePit pit = stockedPit(seed);
			int stocked = pit.prizes().size();
			ClawSim sim = new ClawSim(pit, Difficulty.NORMAL);
			play(sim, ClawSim.NO_SLIP);
			won += sim.score();
			assertEquals(stocked - sim.wonSlots().size(), sim.pit().prizes().size(), "prizes appeared or vanished");
		}
		assertTrue(won >= 18, "won only " + won + " of 20");
	}

	@Test
	void slippingGripLosesThePrizeOnTheWay() {
		ClawSim sim = new ClawSim(stockedPit(4), Difficulty.NORMAL);
		play(sim, 5);
		assertEquals(0, sim.score());
		assertTrue(sim.wonSlots().isEmpty());
	}

	@Test
	void replayReproducesEveryPrizePosition() {
		PrizePit pit = stockedPit(8);
		PrizePit copy = pit.copy();
		ClawSim first = new ClawSim(pit, Difficulty.HARD);
		List<Integer> inputs = play(first, 60);
		ClawSim second = new ClawSim(copy, Difficulty.HARD);
		for (int input : inputs) {
			second.step(input);
			if (second.stalled()) {
				second.resolveGrip(60);
			}
		}
		assertTrue(second.isOver());
		assertEquals(first.pit().prizes().size(), second.pit().prizes().size());
		for (int i = 0; i < first.pit().prizes().size(); i++) {
			assertEquals(first.pit().prizes().get(i).x(), second.pit().prizes().get(i).x());
			assertEquals(first.pit().prizes().get(i).y(), second.pit().prizes().get(i).y());
			assertEquals(first.pit().prizes().get(i).z(), second.pit().prizes().get(i).z());
		}
	}

	@Test
	void runningOutOfTimeDropsTheClaw() {
		ClawSim sim = new ClawSim(stockedPit(2), Difficulty.EASY);
		int seconds = sim.secondsLeft();
		while (sim.phase() == ClawSim.Phase.AIM) {
			sim.step(0);
		}
		assertEquals(seconds * ArcadeSim.FRAMES_PER_SECOND, sim.frame(), 60);
		assertSame(ClawSim.Phase.LOWER, sim.phase());
	}

	@Test
	void prizesRestInsideTheGlass() {
		for (long seed = 100; seed < 140; seed++) {
			PrizePit pit = stockedPit(seed);
			assertFalse(pit.prizes().isEmpty());
			for (PrizePit.Prize prize : pit.prizes()) {
				assertTrue(prize.x() > PrizePit.MIN && prize.x() < PrizePit.MAX && prize.z() > PrizePit.MIN && prize.z() < PrizePit.MAX);
				assertTrue(prize.y() >= PrizePit.FLOOR + PrizePit.RADIUS - 0.1F && prize.y() < 25);
			}
		}
	}
}
