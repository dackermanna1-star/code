package dev.arcadecraft.sim;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.arcadecraft.sim.cabinet.CabinetGame;
import dev.arcadecraft.sim.cabinet.GameMode;
import org.junit.jupiter.api.Test;

class PixelCanvasTest {
	@Test
	void drawingOutsideTheCanvasIsClipped() {
		PixelCanvas canvas = new PixelCanvas(16, 16);
		assertDoesNotThrow(() -> {
			canvas.fill(-10, -10, 100, 100, 0xFFFFFFFF);
			canvas.text("CLIPPED", -20, 12, 0xFF000000, 3);
			canvas.disc(16, 16, 9, 0xFF00FF00);
			canvas.outline(-3, -3, 40, 40, 0xFFFF0000);
		});
	}

	@Test
	void menuTextFitsTheMonitor() {
		for (int i = 0; i < CabinetGame.count(); i++) {
			assertTrue(PixelCanvas.textWidth(CabinetGame.byIndex(i).controls(), 1) <= 158, CabinetGame.byIndex(i).controls());
		}
		for (GameMode mode : GameMode.values()) {
			assertTrue(PixelCanvas.textWidth(mode.blurb(), 1) <= 154, mode.blurb());
		}
	}

	@Test
	void inputPackingKeepsButtonsAndAxes() {
		int input = SimInput.pack(SimInput.LEFT | SimInput.B, 0.25F, 1);
		assertEquals(SimInput.LEFT | SimInput.B, SimInput.buttons(input));
		assertEquals(0.25F, SimInput.axisX(input), 0.001F);
		assertEquals(1, SimInput.axisY(input), 0.001F);
	}
}
