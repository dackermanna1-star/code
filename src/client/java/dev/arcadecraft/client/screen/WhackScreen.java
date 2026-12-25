package dev.arcadecraft.client.screen;

import dev.arcadecraft.block.entity.WhackBlockEntity;
import dev.arcadecraft.client.camera.Viewpoint;
import dev.arcadecraft.machine.SessionView;
import dev.arcadecraft.sim.WhackSim;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.network.chat.Component;
import net.minecraft.util.Mth;

public final class WhackScreen extends MachineScreen<WhackBlockEntity> {
	/** The cursor points at the mole's forehead rather than at the ground. */
	private static final float AIM_HEIGHT = 16.5F;

	private float aimX = 0.5F;
	private float aimZ = 0.5F;

	WhackScreen(WhackBlockEntity machine) {
		super(machine, 0xFFFFA02C);
	}

	/** Projects the mouse onto the mole field so the mallet is exactly under the cursor. */
	private void updateAim() {
		float aspect = (float) minecraft.getWindow().getWidth() / minecraft.getWindow().getHeight();
		float[] point = Viewpoint.of(machine, 0, 0).pickPlane(mouseX() * 2 - 1, 1 - mouseY() * 2, aspect, AIM_HEIGHT);
		if (point != null) {
			aimX = Mth.clamp((point[0] - WhackSim.FIELD_MIN_X) / (WhackSim.FIELD_MAX_X - WhackSim.FIELD_MIN_X), 0, 1);
			aimZ = Mth.clamp((point[1] - WhackSim.FIELD_MIN_Z) / (WhackSim.FIELD_MAX_Z - WhackSim.FIELD_MIN_Z), 0, 1);
		}
	}

	@Override
	protected float axisX() {
		updateAim();
		return aimX;
	}

	@Override
	protected float axisY() {
		return aimZ;
	}

	@Override
	protected void renderHud(GuiGraphics graphics, SessionView view) {
		WhackSim sim = (WhackSim) view.sim();
		int seconds = sim.secondsLeft();
		ArcadeGui.chip(graphics, font, width / 2 - 60, 6, Component.translatable("gui.arcadecraft.score"), Integer.toString(sim.score()), ArcadeGui.GOLD);
		ArcadeGui.chip(graphics, font, width / 2, 6, Component.translatable("gui.arcadecraft.time"), Integer.toString(seconds), seconds > 10 ? ArcadeGui.GREEN : ArcadeGui.RED);
		ArcadeGui.chip(graphics, font, width / 2 + 60, 6, Component.translatable("gui.arcadecraft.combo"), "x" + sim.multiplier(), 0xFF8CF0FF);
	}

	@Override
	protected String board() {
		return WhackBlockEntity.board(machine.difficulty());
	}

	@Override
	protected Component controls() {
		return Component.translatable("gui.arcadecraft.controls.whack_a_mole");
	}
}
