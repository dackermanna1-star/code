package dev.arcadecraft.client.screen;

import dev.arcadecraft.block.entity.ClawMachineBlockEntity;
import dev.arcadecraft.client.camera.FocusCamera;
import dev.arcadecraft.machine.SessionView;
import dev.arcadecraft.sim.ClawSim;
import java.util.List;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.network.chat.Component;
import org.jspecify.annotations.Nullable;

public final class ClawScreen extends MachineScreen<ClawMachineBlockEntity> {
	ClawScreen(ClawMachineBlockEntity machine) {
		super(machine, 0xFFFF5CA0);
	}

	@Override
	protected @Nullable Component blocker() {
		return machine.pit().prizes().isEmpty() ? Component.translatable("gui.arcadecraft.sold_out") : super.blocker();
	}

	@Override
	protected void renderHud(GuiGraphics graphics, SessionView view) {
		// Leaning around the glass is how players judge depth.
		FocusCamera.look(mouseX() * 2 - 1, mouseY() * 2 - 1);
		ClawSim sim = (ClawSim) view.sim();
		if (sim.phase() == ClawSim.Phase.AIM) {
			int seconds = sim.secondsLeft();
			ArcadeGui.chip(graphics, font, width / 2, 6, Component.translatable("gui.arcadecraft.time"), Integer.toString(seconds), seconds > 5 ? ArcadeGui.GREEN : ArcadeGui.RED);
		}
	}

	@Override
	protected List<Component> resultLines(SessionView.Result finished) {
		return List.of(Component.translatable(finished.score() > 0 ? "gui.arcadecraft.claw.won" : "gui.arcadecraft.claw.lost"));
	}

	@Override
	protected Component controls() {
		return Component.translatable("gui.arcadecraft.controls.claw_machine");
	}
}
