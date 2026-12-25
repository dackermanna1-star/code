package dev.arcadecraft.client.display;

import dev.arcadecraft.block.entity.WhackBlockEntity;
import dev.arcadecraft.client.game.HighScores;
import dev.arcadecraft.machine.SessionView;
import dev.arcadecraft.sim.PixelCanvas;
import dev.arcadecraft.sim.WhackSim;

/** Score panel above the mole field. */
public final class WhackDisplay extends MachineDisplay<WhackBlockEntity> {
	public WhackDisplay() {
		super(96, 32);
	}

	@Override
	protected void paint(WhackBlockEntity machine) {
		ledBackground();
		SessionView view = machine.view();
		if (view == null) {
			int best = HighScores.best(WhackBlockEntity.board(machine.difficulty()));
			switch (clock / 200 % 3) {
				case 0 -> ledMessage("WHACK!", 9, blink(20) ? LED_AMBER : LED_RED, 2);
				case 1 -> {
					ledMessage("HIGH SCORE", 5, LED_BLUE, 1);
					ledMessage(Integer.toString(best), 16, LED_AMBER, 2);
				}
				default -> {
					ledMessage(price(machine.price()), 5, LED_GREEN, 1);
					ledMessage(machine.difficulty().id(), 19, LED_AMBER, 1);
				}
			}
			return;
		}
		WhackSim sim = (WhackSim) view.sim();
		if (view.result() != null) {
			SessionView.Result result = view.result();
			ledMessage(result.rank() == 1 ? "NEW RECORD!" : "GAME OVER", 4, result.rank() == 1 ? PixelCanvas.rainbow(clock / 40F) : LED_RED, 1);
			ledMessage(Integer.toString(result.score()), 14, LED_AMBER, 2);
			return;
		}
		if (sim.countingDown()) {
			ledMessage("READY", 3, LED_GREEN, 1);
			ledMessage(Integer.toString(3 - sim.frame() / 60), 13, LED_AMBER, 2);
			return;
		}
		canvas.text("SCORE", 3, 2, LED_BLUE);
		canvas.text(Integer.toString(sim.score()), 3, 12, LED_AMBER, 2);
		int seconds = sim.secondsLeft();
		if (seconds > 10 || blink(12)) {
			canvas.textRight(Integer.toString(seconds), 93, 2, seconds > 10 ? LED_GREEN : LED_RED);
		}
		if (sim.multiplier() > 1) {
			String multiplier = "X" + sim.multiplier();
			canvas.text(multiplier, 93 - PixelCanvas.textWidth(multiplier, 2), 12, PixelCanvas.rainbow(clock / 50F), 2);
		}
		// Time bar along the bottom edge.
		canvas.fill(0, 30, Math.round(96 * seconds / 60F), 2, seconds > 10 ? LED_GREEN : LED_RED);
	}
}
