package dev.arcadecraft.sim;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

class HoopsSimTest {
	private static HoopsSim play(Difficulty difficulty, float chargeError, float aim) {
		HoopsSim sim = new HoopsSim(difficulty);
		while (!sim.isOver()) {
			boolean press = sim.isHolding() ? sim.chargeLevel() < sim.idealCharge() + chargeError : sim.frame() % 4 == 0;
			sim.step(SimInput.pack(press ? SimInput.A : 0, aim, 0.5F));
			sim.drainEvents();
			for (HoopsSim.Ball ball : sim.balls()) {
				assertTrue(Float.isFinite(ball.x()) && ball.y() > 0 && ball.y() < 60, "ball escaped to " + ball.x() + ", " + ball.y() + ", " + ball.z());
			}
		}
		return sim;
	}

	@ParameterizedTest
	@EnumSource(Difficulty.class)
	void wellTimedStraightShotsGoIn(Difficulty difficulty) {
		HoopsSim sim = play(difficulty, 0, 0.5F);
		assertTrue(sim.shotsTaken() > 15);
		assertTrue(sim.baskets() > 5, "only " + sim.baskets() + " of " + sim.shotsTaken());
		assertTrue(sim.score() >= 2 * sim.baskets());
	}

	@Test
	void wildShotsMiss() {
		HoopsSim sim = play(Difficulty.HARD, 0.05F, 0);
		assertTrue(sim.baskets() * 4 < sim.shotsTaken(), sim.baskets() + " of " + sim.shotsTaken());
	}

	/** Even a player who never lets go of the button in between keeps getting balls. */
	@Test
	void holdingTheButtonPicksUpTheNextBall() {
		HoopsSim sim = new HoopsSim(Difficulty.NORMAL);
		while (!sim.isOver()) {
			sim.step(SimInput.pack(!sim.countingDown() && (!sim.isHolding() || sim.chargeLevel() < sim.idealCharge() - 0.08F) ? SimInput.A : 0, 0.5F, 0.5F));
			sim.drainEvents();
		}
		assertTrue(sim.shotsTaken() > 15, "only " + sim.shotsTaken() + " shots");
	}

	@Test
	void equalInputGivesEqualResults() {
		assertEquals(play(Difficulty.EXPERT, 0.03F, 0.52F).score(), play(Difficulty.EXPERT, 0.03F, 0.52F).score());
	}
}
