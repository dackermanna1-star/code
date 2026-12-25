package dev.arcadecraft.client.display;

import dev.arcadecraft.block.entity.ClawMachineBlockEntity;
import dev.arcadecraft.machine.SessionView;
import dev.arcadecraft.sim.ClawSim;

/** LED panel next to the prize door. */
public final class ClawDisplay extends MachineDisplay<ClawMachineBlockEntity> {
	public ClawDisplay() {
		super(64, 32);
	}

	@Override
	protected void paint(ClawMachineBlockEntity machine) {
		ledBackground();
		SessionView view = machine.view();
		if (view != null && view.result() != null) {
			if (view.result().score() > 0) {
				if (blink(12)) {
					ledMessage("WINNER!", 5, LED_GREEN, 1);
				}
				ledMessage("TAKE YOUR PRIZE", 19, LED_AMBER, 1);
			} else {
				ledMessage("SO CLOSE", 5, LED_RED, 1);
				ledMessage("TRY AGAIN", 19, LED_AMBER, 1);
			}
			return;
		}
		if (view != null) {
			ClawSim sim = (ClawSim) view.sim();
			if (sim.phase() == ClawSim.Phase.AIM) {
				int seconds = sim.secondsLeft();
				canvas.text("TIME", 3, 13, LED_AMBER);
				String text = Integer.toString(seconds);
				if (seconds > 5 || blink(15)) {
					canvas.text(text, 34, 9, seconds > 5 ? LED_GREEN : LED_RED, 2);
				}
			} else {
				String text = switch (sim.phase()) {
					case LOWER -> "GRAB: SPACE";
					case CLOSE -> "...";
					case LIFT, CARRY -> sim.held() != null ? "GOT IT!" : "UH-OH";
					default -> "...";
				};
				ledMessage(text, 12, LED_AMBER, 1);
			}
			return;
		}
		if (machine.pit().prizes().isEmpty()) {
			ledMessage("SOLD OUT", 5, LED_RED, 1);
			ledMessage(machine.autoRestock() ? "REFILLING..." : "COME BACK SOON", 19, LED_AMBER, 1);
			return;
		}
		ledMessage(clock / 240 % 2 == 0 ? "PLAY ME!" : price(machine.price()), 5, blink(30) ? LED_AMBER : LED_GREEN, 1);
		ledMessage(machine.pit().prizes().size() + " PRIZES INSIDE - GRAB ONE!", 19, LED_BLUE, 1);
	}
}
