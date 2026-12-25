package dev.arcadecraft.client.display;

import dev.arcadecraft.block.entity.BasketballBlockEntity;
import dev.arcadecraft.client.game.HighScores;
import dev.arcadecraft.machine.SessionView;
import dev.arcadecraft.sim.HoopsSim;
import dev.arcadecraft.sim.PixelCanvas;

/** Scoreboard above the hoop. */
public final class HoopsDisplay extends MachineDisplay<BasketballBlockEntity> {
	public HoopsDisplay() {
		super(96, 32);
	}

	@Override
	protected void paint(BasketballBlockEntity machine) {
		ledBackground();
		SessionView view = machine.view();
		if (view == null) {
			int best = HighScores.best(BasketballBlockEntity.board(machine.difficulty()));
			switch (clock / 200 % 3) {
				case 0 -> ledMessage("HOOPS", 9, blink(20) ? LED_AMBER : LED_RED, 2);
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
		HoopsSim sim = (HoopsSim) view.sim();
		if (view.result() != null) {
			SessionView.Result result = view.result();
			ledMessage(result.rank() == 1 ? "NEW RECORD!" : "FINAL SCORE", 4, result.rank() == 1 ? PixelCanvas.rainbow(clock / 40F) : LED_RED, 1);
			ledMessage(Integer.toString(result.score()), 14, LED_AMBER, 2);
			return;
		}
		if (sim.countingDown()) {
			ledMessage("GET READY", 3, LED_GREEN, 1);
			ledMessage(Integer.toString(3 - sim.frame() / 60), 13, LED_AMBER, 2);
			return;
		}
		int seconds = sim.secondsLeft();
		canvas.text("SCORE", 3, 2, LED_BLUE);
		canvas.text(Integer.toString(sim.score()), 3, 12, LED_AMBER, 2);
		canvas.text("TIME", 70, 2, LED_BLUE);
		if (seconds > 10 || blink(12)) {
			String time = Integer.toString(seconds);
			canvas.text(time, 93 - PixelCanvas.textWidth(time, 2), 12, seconds > 10 ? LED_GREEN : LED_RED, 2);
		}
		if (sim.onFire()) {
			canvas.textCentered("FIRE X" + sim.streak(), 48, 24, blink(8) ? LED_RED : LED_AMBER, 1);
		} else if (sim.bonusTime()) {
			canvas.textCentered("BONUS TIME", 48, 24, blink(8) ? LED_GREEN : LED_BLUE, 1);
		}
	}
}
