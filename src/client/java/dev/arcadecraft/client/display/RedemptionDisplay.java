package dev.arcadecraft.client.display;

import dev.arcadecraft.block.entity.RedemptionBlockEntity;
import dev.arcadecraft.sim.PixelCanvas;

/** Kiosk screen of the prize counter. */
public final class RedemptionDisplay extends MachineDisplay<RedemptionBlockEntity> {
	private static final String[] TIPS = {"PLAY GAMES", "WIN TICKETS", "PICK A PRIZE"};

	public RedemptionDisplay() {
		super(80, 72);
	}

	@Override
	protected void paint(RedemptionBlockEntity machine) {
		int width = canvas.width();
		canvas.gradient(0, canvas.height(), 0xFF0E4C58, 0xFF08182C);
		for (int i = 0; i < 6; i++) {
			// Drifting confetti.
			int x = Math.floorMod(i * 31 + clock / (6 + i), width);
			int y = Math.floorMod(i * 23 + clock / (3 + i % 3), canvas.height());
			canvas.fill(x, y, 2, 2, PixelCanvas.mix(0xFF08182C, PixelCanvas.rainbow(i / 6F), 0.6F));
		}
		if (machine.prizeTimer() > 0) {
			canvas.title("ENJOY", width / 2, 16, PixelCanvas.rainbow(clock / 30F), 0xFF000000, 2);
			canvas.textCentered("YOUR PRIZE!", width / 2, 42, 0xFFFFFFFF, 1);
			return;
		}
		if (machine.feedTimer() > 0) {
			int shown = Math.round(machine.fedTickets() * (1 - machine.feedTimer() / 30F));
			canvas.textCentered("COUNTING", width / 2, 10, 0xFF9CF0F0, 1);
			canvas.title("+" + shown, width / 2, 26, 0xFFFFD84A, 0xFF000000, 2);
			canvas.textCentered("TICKETS", width / 2, 50, 0xFFFFFFFF, 1);
			return;
		}
		canvas.title("PRIZES", width / 2, 6, 0xFFFFD84A, 0xFF000000, 2);
		canvas.fill(8, 25, width - 16, 1, 0xFF36C4C8);
		int step = clock / 150 % TIPS.length;
		for (int i = 0; i < TIPS.length; i++) {
			canvas.textCentered(TIPS[i], width / 2, 31 + i * 10, i == step ? 0xFFFFFFFF : 0xFF5C9CA8, 1);
		}
		if (blink(30)) {
			canvas.textCentered("INSERT", width / 2, 63, 0xFFFFB938, 1);
		}
	}
}
