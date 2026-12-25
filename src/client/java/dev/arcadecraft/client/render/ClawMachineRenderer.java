package dev.arcadecraft.client.render;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import dev.arcadecraft.block.entity.ClawMachineBlockEntity;
import dev.arcadecraft.client.display.ClawDisplay;
import dev.arcadecraft.client.display.Displays;
import dev.arcadecraft.client.game.ClientSessions;
import dev.arcadecraft.machine.SessionView;
import dev.arcadecraft.sim.ClawSim;
import dev.arcadecraft.sim.PrizePit;
import dev.arcadecraft.sim.SimInput;
import net.minecraft.client.renderer.blockentity.BlockEntityRendererProvider;
import org.joml.Quaternionf;

public final class ClawMachineRenderer extends MachineRenderer<ClawMachineBlockEntity> {
	private static final float RAIL_Y = 28;
	private static final int FINGERS = 3;
	private static final float PRIZE_SIZE = 4.7F;

	public ClawMachineRenderer(BlockEntityRendererProvider.Context context) {
		super(context);
	}

	@Override
	protected void compose(ClawMachineBlockEntity machine, Scene scene, float partialTick, float time, boolean detail) {
		SessionView view = machine.view();
		ClawSim sim = view != null && view.result() == null ? (ClawSim) view.sim() : null;
		PrizePit pit = sim != null ? sim.pit() : machine.pit();
		if (sim == null) {
			// New stock tumbles in: the server already knows where it ends up, this only replays the fall.
			for (int i = 0; i < ClientSessions.dueFrames() && !pit.isAsleep(); i++) {
				pit.step(null);
			}
		}
		PoseStack pose = scene.pose();
		for (PrizePit.Prize prize : pit.prizes()) {
			pose.pushPose();
			pose.translate(prize.x(), prize.y(), prize.z());
			pose.mulPose(new Quaternionf().rotationYXZ(prize.yaw(), prize.pitch(), prize.roll()));
			scene.item(items, machine.getItem(prize.slot()), machine.getLevel(), PRIZE_SIZE, prize.slot());
			pose.popPose();
		}

		if (sim != null) {
			crane(scene, sim.gantryX(), sim.gantryZ(), sim.clawX(), sim.clawY(), sim.clawZ(), sim.grip());
		} else {
			crane(scene, ClawSim.HOME_X, ClawSim.HOME_Z, ClawSim.HOME_X, ClawSim.TOP_Y, ClawSim.HOME_Z, 0);
		}

		ClawDisplay display = Displays.get(machine, ClawDisplay.class, ClawDisplay::new);
		if (detail) {
			display.refresh(machine);
		}
		scene.screen(display.renderType(), 8.5F, 7.3F, 14.5F, 10.3F, 15.46F);
		if (!detail) {
			return;
		}
		int input = sim == null ? 0 : sim.heldButtons();
		CabinetRenderer.joystick(scene, 5, 12.4F, 16.8F, 0.85F, input);
		boolean pressed = SimInput.held(input, SimInput.A);
		boolean ready = sim == null || sim.phase() == ClawSim.Phase.AIM;
		scene.partAt(ready ? MachineModels.BUTTON_RED : MachineModels.BUTTON_YELLOW, 11.5F, pressed ? 11.95F : 12.4F, 16.8F);
		boolean winning = sim != null && !sim.wonSlots().isEmpty() || view != null && view.result() != null && view.result().score() > 0;
		float speed = winning ? 5 : 1.2F;
		scene.chaser(1.2F, 14.8F, 28.95F, 16.06F, 14, time * speed, 0xFFFFE08A);
		scene.chaser(1.2F, 14.8F, 31.55F, 16.06F, 14, -time * speed, 0xFFFFE08A);
		if (winning && (time * 6) % 1 < 0.5F) {
			// Prize door lights up when there is something to collect.
			scene.lamp(2.2F, 3.7F, 6.8F, 7.4F, 15.46F, 0xFFFFE86A);
		}
	}

	private static void crane(Scene scene, float gantryX, float gantryZ, float x, float y, float z, float grip) {
		scene.partAt(MachineModels.CLAW_CROSSBAR, 0, RAIL_Y, gantryZ);
		scene.partAt(MachineModels.CLAW_CARRIAGE, gantryX, RAIL_Y, gantryZ);
		PoseStack pose = scene.pose();
		float anchorY = RAIL_Y - 0.9F;
		float dx = x - gantryX;
		float dy = y + 0.7F - anchorY;
		float dz = z - gantryZ;
		float length = (float) Math.sqrt(dx * dx + dy * dy + dz * dz);
		Quaternionf hang = new Quaternionf().rotationTo(0, -1, 0, dx, Math.min(dy, -0.05F), dz);
		if (dy < -0.3F) {
			pose.pushPose();
			pose.translate(gantryX, anchorY, gantryZ);
			pose.mulPose(hang);
			pose.translate(0, -length, 0);
			pose.scale(1, length, 1);
			scene.part(MachineModels.CLAW_CABLE);
			pose.popPose();
		}
		pose.pushPose();
		pose.translate(x, y, z);
		pose.mulPose(hang);
		scene.part(MachineModels.CLAW_HUB);
		for (int finger = 0; finger < FINGERS; finger++) {
			pose.pushPose();
			pose.mulPose(Axis.YP.rotationDegrees(30 + finger * 360F / FINGERS));
			pose.translate(0.8F, -0.7F, 0);
			pose.mulPose(Axis.ZP.rotationDegrees((1 - grip) * 30 - 2));
			scene.part(MachineModels.CLAW_FINGER);
			pose.popPose();
		}
		pose.popPose();
	}
}
